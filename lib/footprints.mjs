import {database,user} from './db.mjs';
import Life from './life-core.cjs';
import Random from './random-life.cjs';
import {cleanNarrative,eventForOwner} from './narrative.mjs';
import {growthTimeline} from './growth-evidence.mjs';
import catalog from './catalog.json' with {type:'json'};
const point=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
const meters=(a,b)=>Math.hypot((a.lat-b.lat)*111000,(a.lng-b.lng)*88000);
const coordinates=p=>[p.lng,p.lat];
const placeFor=id=>id==='home'?{id:'evgr',...Random.EVGR}:catalog.places.find(p=>p.id===id);
// A day's immutable evidence: reached places, movement samples and activities, without profile snapshots.
export function buildFootprints(events,state={},control={},profile={},now=Date.now(),{day=Life.clock(now).date,uid}={}){
 const start=Life.instant(day,0),end=Math.min(now,Life.instant(Life.addDate(day,1),0)),seen=new Map();
 for(const e of [...events,state.event].filter(Boolean))if(e.id&&(!seen.has(e.id)||e===state.event))seen.set(e.id,e);
 const ordered=[...seen.values()].filter(e=>Number.isFinite(e.startAt)&&Number.isFinite(e.endAt)&&e.startAt<end&&e.endAt>start&&e.endAt>e.startAt).sort((a,b)=>a.startAt-b.startAt||String(a.id).localeCompare(String(b.id)));
 const visits=[],segments=[];
 function visit(id,at,key,e,until=at){const p=placeFor(id);if(!point(p)||at>=end)return;let v=visits.at(-1);if(v?.place!==p.id){v={id:'stop-'+visits.length,place:p.id,at,lastAt:at,key:key||'walk',position:{lat:p.lat,lng:p.lng},activities:[]};visits.push(v);}v.lastAt=Math.max(v.lastAt,Math.min(end,until));
  const existing=e&&v.activities.find(a=>a.id===e.id);if(existing)existing.endAt=Math.max(existing.endAt,Math.min(end,until));
  if(e&&until>at&&!existing)v.activities.push({id:String(e.id).slice(0,220),key:e.key||'walk',label:cleanNarrative(e.label||e.reason).slice(0,500),en:cleanNarrative(e.en).slice(0,500),reason:cleanNarrative(e.reason).slice(0,700),chatting:e.chatting===true,shared:!!(e.source==='shared-activity'||e.conversationId||e.groupId),at,endAt:Math.min(end,until),participantIds:[...new Set(e.participants||[])].filter(id=>typeof id==='string'&&id!==uid).slice(0,20),companionshipRecorded:Array.isArray(e.participants)});
 }
 for(const e of ordered){if(e.source==='human'){
   const raw=(e.trail||[]).filter(p=>point(p)&&Number.isFinite(p.at)&&p.at<=Math.min(end,e.endAt)).sort((a,b)=>a.at-b.at),trail=raw.filter(p=>p.at>=start);
   // Preserve the observed segment straddling midnight by clipping the actual two recorded samples.
   const before=raw.filter(p=>p.at<start).at(-1),after=trail[0];if(before&&after&&after.at>start){const ratio=(start-before.at)/(after.at-before.at);trail.unshift({lat:before.lat+(after.lat-before.lat)*ratio,lng:before.lng+(after.lng-before.lng)*ratio,at:start,place:null});}
   for(let i=0;i<trail.length;i++){const p=trail[i];if(p.place)visit(p.place,p.at,e.key,e,trail[i+1]?.at||Math.min(end,e.endAt));}
   if(trail.length>1)segments.push({type:'Feature',properties:{times:trail.map(p=>p.at)},geometry:{type:'LineString',coordinates:trail.map(coordinates)}});continue;
  }
  const from=e.origin,to=e.destination||placeFor(e.place),stop=Math.min(end,e.endAt);if(!point(to)||!point(from))continue;
  const begin=Math.max(start,e.startAt),moving=meters(from,to)>12,travel=moving?Math.max(60000,meters(from,to)/1.3*1000):0,arrival=e.startAt+travel;
  if(moving){const travelEnd=Math.min(stop,arrival),a=Random.coordinates({...e,destination:to},begin),b=Random.coordinates({...e,destination:to},travelEnd);if(point(a)&&point(b)&&meters(a,b)>2)segments.push({type:'Feature',properties:{times:[begin,travelEnd]},geometry:{type:'LineString',coordinates:[coordinates(a),coordinates(b)]}});}
  const originPlace=catalog.places.concat({id:'evgr',...Random.EVGR}).filter(point).sort((a,b)=>meters(a,from)-meters(b,from))[0];if(e.startAt>=start&&originPlace&&meters(originPlace,from)<35)visit(originPlace.id,e.startAt,'walk');
  if(arrival<=stop)visit(e.place,Math.max(begin,arrival),e.key,e,stop);
 }
 let position=null;const lease=Math.min(Number(control.leaseUntil||0),Number(control.heartbeatUntil??control.leaseUntil??0));
 if(day===Life.clock(now).date){if(control.mode==='human'&&lease>now&&point(control.position))position=control.position;
 else if((profile.paused||profile.deleting||profile.moderation?.suspended)&&point(state.position))position=state.position;
 else if(state.event?.startAt<=now&&state.event?.endAt>now&&point(state.event.origin)&&point(state.event.destination))position=Random.coordinates(state.event,now);
 else if(point(state.position))position=state.position;}
 return {version:2,day,asOf:end,visits,route:{type:'FeatureCollection',features:segments},position};
}
export async function dayFootprintSnapshot(uid,day,now=Date.now(),{reader=database(),owner,fallbackEvents=[]}={}){
 const start=Life.instant(day,0),end=Math.min(now,Life.instant(Life.addDate(day,1),0)),[u,r]=await Promise.all([owner||user(uid),reader.query('SELECT record FROM parallel_events WHERE uid=$1 AND end_at>=$2 AND start_at<=$3 ORDER BY start_at,id LIMIT 600',[uid,start,end])]);
 const inactive=u.profile.paused||u.profile.deleting||u.profile.moderation?.suspended||!u.life_enabled||!!u.dormancy?.since,state=inactive?{...u.life_state,event:null}:u.life_state;
 const human=u.control?.mode==='human'&&Math.min(Number(u.control.leaseUntil||0),Number(u.control.heartbeatUntil??u.control.leaseUntil??0))>now;
 const humanEvent=human?{id:'human-'+u.control.startedAt,source:'human',key:u.control.activityKey,startAt:u.control.startedAt,endAt:now,trail:u.control.trail||[]}:null;
 // Prefer raw ledger timing to diary events clipped at midnight, which would restart travel.
 return buildFootprints([...r.rows.map(x=>x.record),...fallbackEvents,...(humanEvent?[humanEvent]:[])],human?{...state,event:null}:state,u.control,{...u.profile,paused:!!inactive},now,{day,uid});
}
export async function presentFootprints(uid,snapshot,reader=database()){
 const start=Life.instant(snapshot.day,0),end=Number(snapshot.asOf),[prior,completed]=await Promise.all([
  reader.query("SELECT record->>'scene' AS scene,sum(LEAST(240,minutes))::int AS minutes FROM parallel_life_receipts WHERE uid=$1 AND minutes>=10 AND (record->>'completedAt')::bigint<$2 AND (record->>'scene'<>'meal' OR jsonb_array_length(COALESCE(record->'participants','[]'::jsonb))>=2) GROUP BY record->>'scene'",[uid,start]),
  reader.query("SELECT record FROM parallel_life_receipts WHERE uid=$1 AND (record->>'completedAt')::bigint>=$2 AND (record->>'completedAt')::bigint<=$3 ORDER BY (record->>'completedAt')::bigint,id",[uid,start,end])]);
 const growth=growthTimeline(completed.rows.map(r=>r.record),prior.rows);
 const ids=[...new Set(snapshot.visits.flatMap(v=>(v.activities||[]).flatMap(a=>a.participantIds||[])).filter(id=>id!==uid))];
 const rows=ids.length?(await reader.query("SELECT uid,profile->>'name' AS name FROM parallel_users u WHERE uid=ANY($1::text[]) AND COALESCE((profile->>'deleting')::boolean,false)=false AND COALESCE((profile->'moderation'->>'suspended')::boolean,false)=false AND NOT EXISTS(SELECT 1 FROM parallel_blocks b WHERE (b.uid=$2 AND b.target=u.uid) OR (b.target=$2 AND b.uid=u.uid))",[ids,uid])).rows:[],names=new Map(rows.map(r=>[r.uid,r.name]));
 return {...snapshot,visits:snapshot.visits.map(v=>({...v,activities:(v.activities||[]).map(a=>{const {participantIds=[],growth:oldGrowth,...stored}=a,activity=eventForOwner({...stored,participants:[uid,...participantIds.filter(id=>id!==uid)],source:stored.shared?'shared-activity':undefined},{uid,names,language:'zh'}),peers=participantIds.filter(id=>id!==uid),redacted=peers.some(id=>!names.has(id));delete activity.participants;return {...activity,growth:growth.get(a.id)||null,...(redacted?{label:'',en:'',reason:''}:{}),companionStatus:redacted?'unavailable':a.companionshipRecorded?(peers.length?'together':'solo'):'unknown',companions:peers.filter(id=>names.has(id)).map(id=>({id,name:names.get(id)||'Avatar'}))};})}))};
}
export async function todayFootprints(uid,now=Date.now()){
 return presentFootprints(uid,await dayFootprintSnapshot(uid,Life.clock(now).date,now));
}
