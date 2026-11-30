import {missedReason} from './meeting-outcome.mjs';
import {holdUntil} from './activity-hold.mjs';
import {database as defaultDatabase,transaction as defaultTransaction} from './db.mjs';
import {current,activeHuman,Random,catalog,collectLife as defaultCollectLife,decisionEnd} from './life.mjs';
import {consentAllowed} from './safety.mjs';
import {isDormant} from './inactivity.mjs';
const MINUTE=60000;
export const MEETING_GRACE=15*MINUTE;
export const OPEN_MEETINGS=['agreed','traveling','waiting','in_progress'];
const meters=(a,b)=>Math.hypot((a.lat-b.lat)*111000,(a.lng-b.lng)*88000);
export function futureMeeting(plan,history,participants,places,now=Date.now()){
 if(plan?.agreed!==true||!places.some(p=>p.id===plan.place&&p.id!=='home'&&p.id!=='evgr'))return null;
 const evidence=(plan.meetingEvidenceIds||[]).map(id=>history.find(m=>m.id===id)).filter(Boolean);
 if(!participants.every(id=>evidence.some(m=>m.sender===id)))return null;
 // Require an actual agreed clock time, including an offset. Never invent tomorrow from “sometime”.
 if(typeof plan.meetingAt!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(plan.meetingAt))return null;
 const at=Date.parse(plan.meetingAt);if(!Number.isFinite(at)||at<now+3*MINUTE||at>now+48*60*MINUTE)return null;
 return {at,place:plan.place,note:String(plan.note||'').slice(0,200),evidence:evidence.map(m=>m.id)};
}
export function appointmentFits(m,users,now=Date.now()){const destination=catalog.places.find(p=>p.id===m.place);return !!destination&&users.every(u=>Math.max(now,holdUntil(u.life_state?.event))+Random.travelMs(current(u,now).position,destination)+2*MINUTE<=m.at&&!Random.shouldReturn(m.at+20*MINUTE,u.profile,destination,catalog.places));}
export function attendanceBlock(u,destination,at,now){
 if(!u||!u.avatar||isDormant(u,now))return 'hibernating';
 if(u.profile.paused||!u.life_enabled||!u.autopilot.enabled)return 'paused';
 if(!consentAllowed(u.profile)||!u.profile.discoverable||!u.profile.autoSocial)return 'consent';
 if(activeHuman(u,now))return 'human';
 if(u.life_state?.event?.key==='meal'&&u.life_state.event.endAt>now&&holdUntil(u.life_state.event)>now)return 'meal';
 if(Random.shouldReturn(now,u.profile,current(u,now).position,catalog.places)||Random.shouldReturn(Math.max(now,at)+20*MINUTE,u.profile,destination,catalog.places))return 'rest';
 return null;
}
export function appointmentEvent(m,u,peer,now){
 const destination=catalog.places.find(p=>p.id===m.place),a=current(u,now),name=peer.profile.name||'Avatar';
 return {id:'appointment-'+m.id,key:'social',activityKey:'social',meetingId:m.id,place:m.place,startAt:now,endAt:Math.min(Number(m.at)+45*MINUTE,decisionEnd(u,now,Number(m.at)+45*MINUTE-now,destination)),origin:a.position,destination:{lat:destination.lat,lng:destination.lng},source:'scheduled-meeting',label:'赴约：与'+name+'见面',en:'Meeting '+name,reason:u.profile.language==='en'?'Waiting at the agreed place for '+name:'在约定地点等'+name,participants:[m.a,m.b],chatting:false};
}
export async function expireMeetings(db=defaultDatabase(),now=Date.now()){
 // Also resolves appointments when BOTH workers are asleep/paused. No inference of a successful encounter.
 await db.query("UPDATE parallel_meetings SET status='missed',execution=execution||jsonb_build_object('reason',CASE WHEN execution->>'reason'=ANY(ARRAY['paused','human','consent','hibernating','meal','rest','budget','conflict','unavailable']) THEN execution->>'reason' WHEN (SELECT count(*) FROM jsonb_object_keys(COALESCE(execution->'arrivals','{}'::jsonb)))=1 THEN 'late' WHEN (SELECT count(*) FROM jsonb_object_keys(COALESCE(execution->'arrivals','{}'::jsonb)))>=2 THEN 'no_exchange' ELSE 'expired' END,'resolvedAt',$1::bigint) WHERE (status=ANY($2::text[]) AND at<$3) OR (status='in_progress' AND at<$4)",[now,['agreed','traveling','waiting'],now-MEETING_GRACE,now-45*MINUTE]);
}
export function createMeetingRunner({database=defaultDatabase,transaction=defaultTransaction,collectLife=defaultCollectLife,exchange}){
 return async function tick(uid,generation,{canRequest=true,now=Date.now()}={}){
  const candidate=(await database().query("SELECT * FROM parallel_meetings WHERE (a=$1 OR b=$1) AND status=ANY($2::text[]) AND at<=$3 ORDER BY at,id LIMIT 1",[uid,OPEN_MEETINGS,now+2*60*MINUTE])).rows[0];
  if(!candidate)return {handled:false};
  // Bring both offline simulations to the same wall clock before locking their positions.
  for(const who of [candidate.a,candidate.b].sort())await collectLife(who,now);
  const result=await transaction(async c=>{
   for(const who of [candidate.a,candidate.b].sort())await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['dialogue-'+who]);
   const m=(await c.query('SELECT * FROM parallel_meetings WHERE id=$1 FOR UPDATE',[candidate.id])).rows[0];
   if(!m||!OPEN_MEETINGS.includes(m.status))return {handled:false};
   const rows=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=ANY($1::text[]) ORDER BY uid FOR UPDATE',[[m.a,m.b].sort()])).rows,owner=rows.find(u=>u.uid===uid),destination=catalog.places.find(p=>p.id===m.place&&p.id!=='home'&&p.id!=='evgr');
   if(!owner||owner.autopilot.generation!==generation)return {handled:false};
   const save=async(status,patch)=>{await c.query('UPDATE parallel_meetings SET status=$2,execution=execution||$3::jsonb WHERE id=$1',[m.id,status,JSON.stringify(patch)]);};
   const deadline=Number(m.at)+(m.status==='in_progress'?45*MINUTE:MEETING_GRACE);
   if(now>deadline){await save('missed',{reason:missedReason(m.execution),resolvedAt:now});return {handled:false};}
   if(!destination||rows.length!==2){await save('missed',{reason:'unavailable',resolvedAt:now});return {handled:false};}
   if((await c.query('SELECT 1 FROM parallel_blocks WHERE (uid=$1 AND target=$2) OR (uid=$2 AND target=$1)',[m.a,m.b])).rowCount){await save('cancelled',{reason:'blocked',resolvedAt:now});return {handled:false};}
   const blockers=rows.map(u=>({id:u.uid,reason:attendanceBlock(u,destination,Number(m.at),now)})).filter(x=>x.reason),reason=blockers[0]?.reason,positions=rows.map(u=>current(u,now).position),departAt=Math.min(...positions.map(p=>Number(m.at)-Random.travelMs(p,destination)-2*MINUTE));
   if(now<departAt&&m.status==='agreed')return {handled:false};
   if(reason){await save('waiting',{reason,blocker:blockers[0].id,observedAt:now});return {handled:owner.life_state?.event?.meetingId===m.id};}
   const conflict=rows.some(u=>u.life_state?.event?.meetingId&&u.life_state.event.meetingId!==m.id&&u.life_state.event.endAt>now);
   if(conflict){await save('waiting',{reason:'conflict',blocker:null,observedAt:now});return {handled:false};}
   const arrivals={...(m.execution?.arrivals||{})};
   for(const u of rows){const position=current(u,now).position,arrival=meters(position,destination)<=15;
    if(arrival)arrivals[u.uid]??=now;
    if(now<Number(m.at)-Random.travelMs(position,destination)-2*MINUTE)continue;
    if(u.life_state?.event?.meetingId===m.id||m.status==='in_progress')continue;
    const old=u.life_state?.event,event=appointmentEvent(m,u,rows.find(x=>x.uid!==u.uid),now);
    if(old?.startAt<now)await c.query('INSERT INTO parallel_events(uid,id,record,start_at,end_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(uid,id) DO UPDATE SET record=EXCLUDED.record,end_at=EXCLUDED.end_at',[u.uid,old.id,{...old,endAt:now},Math.round(old.startAt),now]);
    await c.query("UPDATE parallel_dialogues d SET status='interrupted',ended_at=$2,claim_until=0 FROM parallel_conversations v WHERE v.id=d.conversation AND d.status='active' AND (v.a=$1 OR v.b=$1) AND NOT ((v.a=$3 AND v.b=$4) OR (v.a=$4 AND v.b=$3))",[u.uid,now,m.a,m.b]);
    await c.query('UPDATE parallel_users SET life_state=life_state||$2::jsonb WHERE uid=$1',[u.uid,JSON.stringify({event,position})]);
   }
   const together=positions.every(p=>meters(p,destination)<=15),budgetReady=canRequest&&rows.every(u=>!u.autopilot.aiSuspended);
   const status=now>=Number(m.at)&&together&&budgetReady?'in_progress':together?'waiting':'traveling';
   await save(status,{arrivals,blocker:null,observedAt:now,reason:!budgetReady?'budget':now<Number(m.at)?'early':together?'meeting':'travel',...(status==='in_progress'?{startedAt:m.execution?.startedAt||now}:{})});
   return {handled:owner.life_state?.event?.meetingId===m.id||now>=Number(m.at)-Random.travelMs(current(owner,now).position,destination)-2*MINUTE,meeting:status==='in_progress'?m:null,peerId:rows.find(u=>u.uid!==uid).uid};
  });
  if(!result.meeting)return result;
  // The dialogue service rechecks cancellation, consent, co-presence and takeover before every paid turn.
  const r=await exchange(uid,'appointment-'+result.meeting.id,{peerId:result.peerId,meetingId:result.meeting.id,topic:result.meeting.note},generation);
  if(r.turns>=2){await database().query("UPDATE parallel_meetings SET status='met',execution=execution||$2::jsonb WHERE id=$1 AND status='in_progress'",[result.meeting.id,JSON.stringify({metAt:Date.now(),conversation:r.conversation,reason:'met'})]);console.info('parallel-meeting-met');}
  return {...result,handled:true};
 };
}
