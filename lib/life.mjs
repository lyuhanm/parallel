import {sampleTrail} from './movement-trail.mjs';
import {birthdayValue,recordProgress} from './life-hub.mjs';
import Life from './life-core.cjs';
import Random from './random-life.cjs';
import Needs from './needs.cjs';
import * as Meals from './meals.mjs';
import {eventForOwner} from './narrative.mjs';
import {holdUntil,stamp,finishChat,encounterOverlay} from './activity-hold.mjs';
import {consentAllowed} from './safety.mjs';
import {randomUUID} from 'node:crypto';
export {Random};
import catalog from './catalog.json' with {type:'json'};
import entries from './walk-entries.json' with {type:'json'};
import questionnaire from './questionnaire.json' with {type:'json'};
import {cleanChatStyle} from './conversation-style.mjs';
import {autonomyPreferences} from './autonomy-preferences.mjs';
import {isDormant,inactivityAt} from './inactivity.mjs';
import {freezeUser} from './presence.mjs';
import { user, database, transaction, addStory } from './db.mjs';
export { Life, catalog };
if(!catalog.places.some(p=>p.id==='home'))catalog.places.push({id:'home',name:'My EVGR room',cn:'EVGR 虚拟私人房间',...Random.EVGR,kind:'home'});
export function cleanProfile(value={}) {
  const result={};
  for(const key of ['name','bio','goal','interests','extro','curiosity','humor','outfit','questionnaire','lifePreferences','paused','strangers','excluded','friends','position','socialStyle','habits','description','memory','importSummary','language','gender','pronouns','wardrobe','onboardingVersion','discoverable','autoSocial','autoReply','demoPartners','chatStyle','shareFriendProfile','birthday','birthdayParty'])if(value[key]!==undefined)result[key]=value[key];
  if(Buffer.byteLength(JSON.stringify(result))>24000)throw Object.assign(new Error('分身资料过长。'),{status:400});
  result.birthday=birthdayValue(value.birthday);result.birthdayParty=value.birthdayParty===true;result.goal=String(value.goal||'').trim().slice(0,500);
  result.name=String(result.name||'我').slice(0,40);result.paused=Boolean(result.paused);result.interests=(Array.isArray(result.interests)?result.interests:[]).slice(0,16).map(x=>String(x).slice(0,60));
  result.excluded=(Array.isArray(result.excluded)?result.excluded:[]).filter(id=>catalog.people.some(p=>p.id===id));
  for(const key of ['extro','curiosity','humor'])if(result[key]!==undefined){const number=Number(result[key]);if(!Number.isFinite(number))throw Object.assign(new Error('性格偏好无效。'),{status:400});result[key]=Math.min(100,Math.max(0,number));}
  if(result.lifePreferences){const p=result.lifePreferences;if(!Number.isInteger(p.wakeMinute)||p.wakeMinute<0||p.wakeMinute>=1440||!Number.isInteger(p.sleepMinute)||p.sleepMinute<0||p.sleepMinute>=1440||p.wakeMinute===p.sleepMinute)throw Object.assign(new Error('请选择有效的起床和入睡时间，两者不能相同。'),{status:400});result.lifePreferences={wakeMinute:p.wakeMinute,sleepMinute:p.sleepMinute,weekendTravel:p.weekendTravel!==false};}
  if(result.questionnaire){
    const answers=result.questionnaire.answers;
    if(!Array.isArray(answers)||answers.length!==10||answers.some((v,i)=>!Number.isInteger(v)||!questionnaire.questions[i].answers[v]))throw Object.assign(new Error('请完成有效的 10 道问卷。'),{status:400});
    const preferences={},groups={'性格':[],'交流方式':[],'生活习惯':[]};
    questionnaire.questions.forEach((q,i)=>{const a=q.answers[answers[i]];preferences[q.id]={choice:answers[i],label:a.summary,score:a.score};groups[q.group].push(a.summary);});
    result.personality={version:questionnaire.version,preferences,groups,summary:Object.values(groups).flat().join('；')};
    result.questionnaire={version:questionnaire.version,answers};
  }
  result.language=value.language==='zh'?'zh':'en';
  result.gender=['female','male','nonbinary','undisclosed'].includes(value.gender)?value.gender:'undisclosed';
  result.pronouns=['she','he','they','name'].includes(value.pronouns)?value.pronouns:'name';
  result.shareFriendProfile=value.shareFriendProfile===true;result.discoverable=value.discoverable===true;Object.assign(result,autonomyPreferences(value));result.demoPartners=value.demoPartners===true;
  result.onboardingVersion=value.onboardingVersion===9?9:0;
  const w=value.wardrobe||{};result.wardrobe={top:['sweater','hoodie','shirt','jacket'].includes(w.top)?w.top:'sweater',color:/^#[0-9a-f]{6}$/i.test(w.color||'')?w.color:'#8c9c76',bottom:['trousers','skirt','shorts'].includes(w.bottom)?w.bottom:'trousers',bottomColor:/^#[0-9a-f]{6}$/i.test(w.bottomColor||'')?w.bottomColor:'#4b5361',shoes:/^#[0-9a-f]{6}$/i.test(w.shoes||'')?w.shoes:'#f4efdf',shoeStyle:['sneakers','flats','boots'].includes(w.shoeStyle)?w.shoeStyle:'sneakers',proportion:['balanced','petite','tall'].includes(w.proportion)?w.proportion:'balanced'};
  result.chatStyle=cleanChatStyle(result.chatStyle);
  return result;
}

export function humanEnd(control){return Math.min(Number(control?.leaseUntil||0),Number(control?.heartbeatUntil??control?.leaseUntil??0));}
export function activeHuman(u,now=Date.now()){return u.control?.mode==='human'&&humanEnd(u.control)>now;}
export function validPosition(p){return p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&p.lat>=37.35&&p.lat<=37.51&&p.lng>=-122.24&&p.lng<=-122.04;}
// Walking entrances derived from the local campus and z14 street data
// (OpenFreeMap / © OpenMapTiles / © OpenStreetMap contributors, ODbL 1.0).
// Landmark pins may lie inside a tower or lake. Offset only the exact pin,
// never a person already walking nearby, or the public/private room marker.
function walkEntry(place,position){
 const marker=catalog.places.find(p=>p.id===place);
 if(marker&&Object.hasOwn(entries,place)&&marker.lat===position?.lat&&marker.lng===position?.lng)return {...entries[place]};
 return position;
}
const meters=(a,b)=>Math.hypot((a.lat-b.lat)*111000,(a.lng-b.lng)*88000);
function publicPlace(position){
 let closest='evgr',best=Infinity;
 for(const p of catalog.places){
  if(p.id==='home')continue;
  const d=meters(position,p);
  if(d<best){closest=p.id;best=d;}
 }
 return closest;
}
function humanPosition(u){
 const c=u.control;
 if(c.place==='home')return {...Random.EVGR};
 const p=validPosition(c.position)?c.position:catalog.places.find(x=>x.id===c.place)||Random.EVGR;
 return {lat:p.lat,lng:p.lng};
}
function requireDoor(position){
 if(!validPosition(position)||meters(position,Random.EVGR)>35+1e-8)
  throw Object.assign(new Error('请先走到 EVGR 宿舍门口附近。'),{status:400});
}
export function current(u,now=Date.now()){
 if(isDormant(u,now)){const at=u.dormancy?.position||u.life_state?.position||Random.coordinates(u.life_state?.event||{},inactivityAt(u));return {id:'dormant',key:'idle',activityKey:'idle',place:u.life_state?.event?.place||'evgr',position:at,origin:at,destination:at,startAt:u.dormancy?.since||inactivityAt(u),endAt:Number.MAX_SAFE_INTEGER,label:u.profile.language==='en'?'Hibernating · returns when you sign in':'休眠中 · 上线后恢复',en:'Hibernating',reason:'30 days without a visit',source:'dormant',controller:'dormant',dormant:true};}
 if((u.profile.paused===true||u.profile.deleting||u.profile.moderation?.suspended||u.life_enabled===false)&&!activeHuman(u,now)){const at=u.life_state?.position||u.life_state?.event?.origin||Random.EVGR,paused=u.profile.paused===true,label=paused?'已暂停':'尚未开启自主生活',en=paused?'Paused by owner':'Autonomy not started';return {id:paused?'paused':'not-started',key:'idle',activityKey:'idle',place:u.life_state?.event?.place||'evgr',position:at,origin:at,destination:at,startAt:Number(u.life_cursor)||now,endAt:Number.MAX_SAFE_INTEGER,label:u.profile.language==='en'?en:label,en,reason:u.profile.language==='en'?en:label,source:paused?'paused':'not-started',controller:'inactive'};}
 if(activeHuman(u,now)){
  // A scheduled event may still be sleeping, chatting or travelling. None of
  // its participants, path or residence state applies to manual control.
  const c=u.control,t=Life.TYPES[c.activityKey]||Life.TYPES.idle;
  return {...t,id:'human-'+c.startedAt,key:c.activityKey,activityKey:c.activityKey,place:c.place,startAt:c.startedAt,endAt:c.leaseUntil,
   source:'human',controller:'human',reason:u.profile.language==='en'?'You are in control — '+t.en:'本人接管 · '+t.label,position:humanPosition(u)};
 }
 const stored=u.life_state?.event,e=(stored?.endAt>now||u.life_state?.pendingTogether?.startAt<=now)?stored:nextEvent(u,now,u.life_state||{},u.uid+'-'+Math.floor(now/60000)),type=Life.TYPES[e.key]||Life.TYPES.idle;
 const position=Random.coordinates(e,now),remaining=e.destination?Math.hypot((position.lat-e.destination.lat)*111000,(position.lng-e.destination.lng)*88000):0;
 const traveling=remaining>12&&!(e.chatting&&e.encounterPosition),waiting=e.seekPeerId&&!traveling,key=traveling?'walk':e.key,label=waiting?(u.profile.language==='en'?'Looking around nearby':'在附近看看'):e.residence?(u.profile.language==='en'?e.en:e.label):traveling?(u.profile.language==='en'?'Walking to ':'前往 ')+(catalog.places.find(p=>p.id===e.place)?.name||e.place):e.label||type.label;
 return {...type,...e,place:e.place==='home'&&traveling?'evgr':e.place,key,activityKey:key,label,en:traveling||waiting?label:e.en,reason:waiting?(u.profile.language==='en'?'Arrived here; looking for nearby company.':'已经到达这里，看看附近有没有同行的人。'):e.reason,title:e.reason,transit:traveling,source:e.source,controller:'autonomous',position};
}
export function decisionEnd(u,now,delayMs,destination,{meal=false}={}){const at=current(u,now).position;return Math.min(Random.activityEnd(now,u.profile,delayMs,catalog.places,at,destination),Meals.deadline(u.uid,u.profile,u.life_state||{},now,catalog.places,destination||at,{mealAt:meal?now+Random.travelMs(at,destination||at):undefined}));}
export function nextEvent(u,now,state={},seed=randomUUID()){
 const meal=Meals.due(u.uid,u.profile,state,now,catalog.places);if(meal)return meal;
 const origin=state.position||Random.coordinates(state.event||{},now),e=Random.choose(now,u.profile,state,seed,catalog.places,{allowVenue:(destination,key)=>{const arrival=now+Random.travelMs(origin,destination),minimum=arrival+(key==='meal'?20:10)*60000;return Meals.deadline(u.uid,u.profile,state,now,catalog.places,destination,{mealAt:key==='meal'?arrival:undefined})>=minimum;}});if(e.residence){
  if(Random.shouldReturn(now,u.profile,origin,catalog.places))return e;
  // No outing fits before the next meal: wait nearby instead of beginning an early
  // bedtime routine that would skip a mandatory meal during an offline catch-up.
  const deadline=Math.min(Meals.deadline(u.uid,u.profile,state,now,catalog.places,origin),Random.returnBy(now,u.profile,origin,catalog.places));
  if(state.event&&!state.event.residence&&state.event.key!=='meal')return {...state.event,source:'activity-continuation',endAt:Math.max(now+1000,holdUntil(state.event),deadline)};
  const here=catalog.places.filter(p=>p.id!=='home').sort((a,b)=>Random.travelMs(origin,a)-Random.travelMs(origin,b))[0];
  return {id:'moment-'+seed,key:'walk',activityKey:'walk',place:here?.id||'evgr',label:'在附近慢慢走走',en:'A little walk nearby',reason:u.profile.language==='en'?'A little walk nearby':'在附近慢慢走走',startAt:now,endAt:now+10*60000,lockedUntil:now+10*60000,origin,destination:origin,source:'responsive-life',needs:state.needs};
 }
 const cutoff=Meals.deadline(u.uid,u.profile,state,now,catalog.places,e.destination,{mealAt:e.key==='meal'?e.startAt+Random.travelMs(e.origin,e.destination):undefined}),minimum=holdUntil(e);
 if(cutoff>=minimum)return {...e,endAt:Math.min(e.endAt,cutoff)};
 // Keep an already-running activity rather than inventing a tiny filler before a meal.
 if(state.event&&!state.event.residence&&state.event.key!=='meal')return {...state.event,source:'activity-continuation',endAt:Math.max(now+1000,holdUntil(state.event),Meals.deadline(u.uid,u.profile,state,now,catalog.places,Random.coordinates(state.event,now)))};
 return {...e,endAt:minimum};
}
export async function canAct(uid,generation){const u=await user(uid);if(isDormant(u)||u.profile.paused||u.profile.deleting||u.profile.moderation?.suspended||activeHuman(u))throw Object.assign(new Error('分身已休眠、暂停或由本人接管，不再发起自主请求。'),{status:409});if(generation&&(u.profile.autoSocial===false||!u.autopilot.enabled||u.autopilot.generation!==generation))throw Object.assign(new Error('自主活动已停止。'),{status:409});return u;}
async function eventRecord(c,uid,e,end=e.endAt){if(!e||end<=e.startAt)return;const start=Math.round(Number(e.startAt)),stop=Math.round(Number(end));if(!Number.isSafeInteger(start)||!Number.isSafeInteger(stop))throw Object.assign(new Error('活动时间无效。'),{status:409});const record={...e,startAt:start,endAt:stop};await c.query('INSERT INTO parallel_events(uid,id,record,start_at,end_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(uid,id) DO UPDATE SET record=EXCLUDED.record,end_at=EXCLUDED.end_at',[uid,e.id,record,start,stop]);if(stop>=e.endAt)await recordProgress(c,uid,e,stop);}
export async function collectLife(uid,now=Date.now()){
 return transaction(async c=>{
  const u=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0];if(!u)return u;if(isDormant(u,now))return freezeUser(c,u,now);if(!u.life_enabled||u.profile.paused||u.profile.deleting||u.profile.moderation?.suspended)return u;
  if(activeHuman(u,now)){const a=current(u,now),s=Needs.advance(u.life_state,a,now,u.profile,0);await c.query('UPDATE parallel_users SET life_state=$2,control=$3 WHERE uid=$1',[uid,s,u.control]);return {...u,life_state:s};}
  let s=u.life_state||{},control=u.control;
  if(control.mode==='human'&&humanEnd(control)<=now){const end=humanEnd(control);await eventRecord(c,uid,{id:'human-'+control.startedAt,key:control.activityKey,place:control.place,startAt:control.startedAt,endAt:end,source:'human',trail:control.trail||[],reason:Life.TYPES[control.activityKey]?.label},end);s={...s,event:nextEvent(u,end,{...s,event:undefined,position:control.position}),position:control.position};control=Life.resumeControl(control);}
  if(!s.event)s.event=nextEvent(u,now,s);
  s=Meals.track(s,s.event,now);
  s=Needs.advance(s,s.event,now,u.profile,s.event.origin&&s.event.destination?Random.travelMs(s.event.origin,s.event.destination):0);
  if(s.event.endAt>now&&s.event.residence&&s.event.key==='sleep'&&!Random.night(now,u.profile)){await eventRecord(c,uid,s.event,now);s={...s,position:Random.home(catalog.places),event:Random.choose(now,u.profile,{...s,position:Random.home(catalog.places)},randomUUID(),catalog.places)};}
  // Upgrade old private-room coordinates without identifying anyone's actual room.
  if(s.event.place==='home'&&s.event.key==='sleep'&&!s.event.residence){const at=Random.home(catalog.places);s={...s,position:at,event:{...s.event,origin:at,destination:at,source:'routine-sleep',residence:true,label:'在 EVGR 宿舍睡觉',en:'Sleeping in my EVGR room'}};}
  // Interrupt a still-running outing/chat when it is time to walk back. Keep its real position.
  if(s.event.endAt>now&&!s.event.residence&&s.event.source!=='friend-visit'&&Random.shouldReturn(now,u.profile,Random.coordinates(s.event,now),catalog.places)){
   await eventRecord(c,uid,s.event,now);const at=Random.coordinates(s.event,now);s={...s,position:at,event:Random.choose(now,u.profile,{...s,position:at},randomUUID(),catalog.places)};
   await c.query("UPDATE parallel_dialogues d SET status='interrupted',ended_at=$2,claim_until=0 FROM parallel_conversations v WHERE v.id=d.conversation AND d.status='active' AND (v.a=$1 OR v.b=$1)",[uid,now]);
  }
  const meal=s.event.endAt>now&&Meals.due(uid,u.profile,s,now,catalog.places);
  if(meal){await eventRecord(c,uid,s.event,now);s={...s,position:Random.coordinates(s.event,now),event:meal};delete s.pendingTogether;
   await c.query("UPDATE parallel_dialogues d SET status='interrupted',ended_at=$2,claim_until=0 FROM parallel_conversations v WHERE v.id=d.conversation AND d.status='active' AND (v.a=$1 OR v.b=$1)",[uid,now]);
   await c.query("UPDATE parallel_groups SET status='completed',claim_until=0,ended_at=$2 WHERE $1=ANY(members) AND status='active'",[uid,now]);
  }
  // Backfill only actions of the running virtual simulator, never conversations or model decisions.
  let count=0;
  const nextMeeting=s.event.endAt<=now?(await c.query("SELECT place,at FROM parallel_meetings WHERE (a=$1 OR b=$1) AND status IN ('agreed','traveling','waiting','in_progress') AND at>$2 ORDER BY at LIMIT 1",[uid,now-15*60000])).rows[0]:null;
  while(s.event.endAt<=now&&!(s.pendingTogether&&s.pendingTogether.startAt<=now)&&count++<220){const previous=s.event;
   if(s.pendingTogether){s.event={...previous,endAt:Math.max(now+1000,Number(s.pendingTogether.startAt))};break;}
   // Do not start a one-minute filler task immediately before an already agreed departure.
   const meetingPlace=nextMeeting&&catalog.places.find(p=>p.id===nextMeeting.place),departAt=meetingPlace?Number(nextMeeting.at)-Random.travelMs(Random.coordinates(previous,previous.endAt),meetingPlace)-2*60000:Infinity;
   if(departAt<=previous.endAt+10*60000&&departAt>=previous.endAt-15*60000){s.event={...previous,endAt:Math.max(now+1000,departAt)};break;}
   s=Meals.track(Needs.advance(s,previous,previous.endAt,u.profile,previous.origin&&previous.destination?Random.travelMs(previous.origin,previous.destination):0),previous,previous.endAt);await eventRecord(c,uid,previous);s={...s,recent:[...(s.recent||[]),previous.key].slice(-8),position:Random.coordinates(previous,previous.endAt)};s.event=nextEvent(u,previous.endAt,s);}
  if(count>=220)s.event=nextEvent(u,now,s);
  s=Needs.advance(s,s.event,now,u.profile,s.event.origin&&s.event.destination?Random.travelMs(s.event.origin,s.event.destination):0);
  s=Meals.track(s,s.event,now);await c.query('UPDATE parallel_users SET life_state=$2,control=$3 WHERE uid=$1',[uid,s,control]);return {...u,life_state:s,control};
 });
}
export async function setControl(uid,body){await collectLife(uid);return transaction(async c=>{
 const u=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0],now=Date.now(),input=body.control||{},version=Number(input.version);
 if(body.requestId&&u.control.requestId===body.requestId)return {control:u.control,enabled:u.life_enabled,autopilot:u.autopilot,activity:current(u,now)};
 if(!Number.isSafeInteger(version)||version<=Number(u.control.version||0))throw Object.assign(new Error('控制状态已更新，请同步后重试。'),{status:409,code:'CONTROL_CONFLICT',control:u.control});
 const old=current(u,now);if(activeHuman(u,now))await eventRecord(c,uid,{...old,id:'human-'+u.control.startedAt,origin:null,destination:null,trail:u.control.trail||[],reason:old.label},now);else if(u.life_state?.event)await eventRecord(c,uid,u.life_state.event,now);
 let control={mode:'schedule',version};
 if(input.mode==='human'){
  if(!Life.TYPES[input.activityKey])throw Object.assign(new Error('活动无效。'),{status:400});
  // The map's "Go here" action sends an exact public landmark during an
  // existing takeover. A normal takeover keeps the server's current position.
  const target=catalog.places.find(p=>p.id===input.place);
  const goHere=activeHuman(u,now)&&validPosition(target)&&target.id!=='home'
   &&input.position?.lat===target.lat&&input.position?.lng===target.lng;
  const place=goHere||input.place==='home'?input.place:old.place;
  if(place==='home'&&old.place!=='home')requireDoor(old.position);
  const start=goHere?{lat:target.lat,lng:target.lng}:old.position;
  const position=place==='home'?{...Random.EVGR}:walkEntry(place,start);
  control={mode:'human',version,activityKey:input.activityKey,place,position,startedAt:now,heartbeatUntil:now+90000,leaseUntil:Math.min(now+120*60000,Math.max(now+5*60000,Number(input.leaseUntil)||now+60*60000))};
 }
 if(typeof body.requestId==='string'&&/^[a-zA-Z0-9-]{16,80}$/.test(body.requestId))control.requestId=body.requestId;
 if(control.mode==='human')control.trail=sampleTrail([],control.position,now);
 const enabled=body.enabled===true,auto={...u.autopilot};delete auto.decision;if(!enabled){auto.enabled=false;auto.generation='';}
 const prior=Meals.track(u.life_state||{},u.life_state?.event,now),s={...prior,position:old.position,event:nextEvent(u,now,{...prior,event:undefined,position:old.position})};
 await c.query('UPDATE parallel_users SET control=$2,life_enabled=$3,life_since=COALESCE(life_since,$4),life_cursor=$4,autopilot=$5,life_state=$6,updated=now() WHERE uid=$1',[uid,control,enabled,now,auto,s]);return {control,enabled,autopilot:auto,activity:current({...u,control,life_state:s},now)};
 });}
export async function moveAvatar(uid,body){return transaction(async c=>{
 const u=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0],now=Date.now();
 if(!u||!activeHuman(u,now))throw Object.assign(new Error('请先接管分身。'),{status:409});
 if(Number(body.version)!==Number(u.control.version))throw Object.assign(new Error('接管状态已更新，请同步。'),{status:409});
 const p=humanPosition(u),transition=body.transition;
 let position,place,activityKey='walk';
 if(transition!==undefined){
  if(!['exit','home'].includes(transition)||body.dx!==undefined||body.dz!==undefined)
   throw Object.assign(new Error('进出房间时不能同时移动。'),{status:400});
  if(transition==='home'){
   requireDoor(p);
   position={...Random.EVGR};place='home';activityKey='rest';
  }else{
   position=u.control.place==='home'?{...entries.evgr}:walkEntry(u.control.place,p);
   place=publicPlace(position);
  }
 }else{
  const dx=Number(body.dx),dz=Number(body.dz);
  if(!Number.isFinite(dx)||!Number.isFinite(dz)||Math.hypot(dx,dz)>12)
   throw Object.assign(new Error('移动步长无效。'),{status:400});
  if(u.control.place==='home')throw Object.assign(new Error('请先走出房间。'),{status:409});
  position={lat:p.lat-dz/111000,lng:p.lng+dx/88000};
  if(!validPosition(position))throw Object.assign(new Error('已到当前虚拟世界边界。'),{status:400});
  place=publicPlace(position);
 }
 if(now-Number(u.control.movedAt||0)<200)throw Object.assign(new Error('移动太快。'),{status:429});
 const control={...u.control,position,place,activityKey,movedAt:now,trail:sampleTrail(u.control.trail||[],position,now)};
 await c.query('UPDATE parallel_users SET control=$2 WHERE uid=$1',[uid,control]);
 return {position,version:control.version,place,activityKey,movedAt:now};
});}

export async function writeTogether(c,rows,plan,context,now=Date.now()){
 if(rows.length<2||new Set(rows.map(x=>x.uid)).size!==rows.length)return false;
 const place=catalog.places.find(p=>p.id===plan.place&&p.id!=='home'),destination=place||current(rows[0],now).position;
 const id=context.eventId||'together-'+randomUUID(),ids=rows.map(x=>x.uid).sort();
 const startAt=plan.chatting?now:Math.max(now,...rows.map(x=>holdUntil(x.life_state?.event)));
 const minimum=plan.scene==='meal'?20:10,travel=Math.max(...rows.map(x=>Random.travelMs(current(x,startAt).position,destination))),duration=Math.min(plan.scene==='meal'?120:90,Math.max(minimum,Number(plan.minutes)||30))*60000;
 const endAt=Math.min(...rows.map(x=>decisionEnd(x,startAt,travel+duration,destination,{meal:plan.scene==='meal'})),...(plan.scene==='meal'?rows.map(x=>startAt+Random.travelMs(current(x,startAt).position,destination)+120*60000):[Infinity]));
 if(endAt<startAt+travel+minimum*60000)return false;
 const common=stamp({id,key:plan.scene||'social',activityKey:plan.scene||'social',place:place?.id||current(rows[0],now).place,startAt,endAt,origin:destination,destination:{lat:destination.lat,lng:destination.lng},label:String(plan.label||'').slice(0,120),en:String(plan.label||'').slice(0,120),reason:String(plan.label||'').slice(0,200),source:'shared-activity',participants:ids,conversationId:context.conversationId||null,groupId:context.groupId||null,chatting:plan.chatting===true,setting:plan.setting||null,occasionId:plan.occasionId||null,evidence:plan.evidence||[]});
 if(!plan.chatting)await (await import('./social-life.mjs')).seedProject(c,common,plan);
 if(startAt>now){for(const x of rows)await c.query('UPDATE parallel_users SET life_state=life_state||$2::jsonb WHERE uid=$1',[x.uid,JSON.stringify({pendingTogether:{event:common,startAt,createdAt:now,generations:Object.fromEntries(rows.map(y=>[y.uid,y.autopilot.generation]))}})]);return {queued:true,eventId:id};}
 for(const x of rows){const old=x.life_state?.event,own=stamp({...eventForOwner(common,{uid:x.uid,language:x.profile.language,names:new Map(rows.map(p=>[p.uid,p.profile.name])),tense:'live'}),origin:current(x,now).position});
  const event=plan.chatting?encounterOverlay(old,own,now):own;
  if(old?.startAt<now&&event.startAt===now)await eventRecord(c,x.uid,old,now);
  const next=Meals.track(Needs.advance(x.life_state||{},old,now,x.profile,travelTimeFor(old)),old,now);
  await c.query('UPDATE parallel_users SET life_state=$2 WHERE uid=$1',[x.uid,{...next,event,position:current(x,now).position}]);
 }
 return {queued:false,eventId:id};
}
function travelTimeFor(e){return e?.origin&&e?.destination?Random.travelMs(e.origin,e.destination):0;}
export async function activateTogether(uid,generation,now=Date.now()){
 const owner=await user(uid),pending=owner.life_state?.pendingTogether;if(!pending||pending.startAt>now)return false;
 return transaction(async c=>{
 const ids=pending.event.participants.slice().sort();
 for(const id of ids)await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['dialogue-'+id]);
 const rows=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=ANY($1::text[]) ORDER BY uid FOR UPDATE',[ids])).rows;
 const clear=async()=>{for(const x of rows)if(x.life_state?.pendingTogether?.event.id===pending.event.id)await c.query("UPDATE parallel_users SET life_state=life_state-'pendingTogether' WHERE uid=$1",[x.uid]);};
 if(rows.length!==ids.length||rows.some(x=>x.life_state?.pendingTogether?.event.id!==pending.event.id||!x.autopilot.enabled||x.autopilot.generation!==pending.generations[x.uid]||x.profile.paused||x.profile.deleting||x.profile.moderation?.suspended||!x.profile.autoSocial||!x.profile.discoverable||!consentAllowed(x.profile)||isDormant(x,now)||activeHuman(x,now)||Random.shouldReturn(now,x.profile,current(x,now).position,catalog.places))||generation&&owner.autopilot.generation!==generation||(await c.query('SELECT 1 FROM parallel_blocks WHERE uid=ANY($1::text[]) AND target=ANY($1::text[]) LIMIT 1',[ids])).rowCount){await clear();return false;}
 if((pending.event.evidence||[]).length&&(await c.query('SELECT 1 FROM parallel_messages WHERE id=ANY($1::text[]) AND hidden=true UNION ALL SELECT 1 FROM parallel_group_messages WHERE id=ANY($1::text[]) AND hidden=true LIMIT 1',[pending.event.evidence])).rowCount){await clear();return false;}
 const later=Math.max(...rows.map(x=>holdUntil(x.life_state?.event)));
 // Never roll forward a new filler event when the accepted plan becomes due.
 if(later>now&&rows.some(x=>x.life_state?.event?.source!=='responsive-life'&&holdUntil(x.life_state.event)>now)){await clear();return false;}
 const plan=pending.event;const travel=Math.max(...rows.map(x=>Random.travelMs(current(x,now).position,plan.destination)));
 const minimum=plan.key==='meal'?20:10;
 if(rows.some(x=>decisionEnd(x,now,travel+minimum*60000,plan.destination,{meal:plan.key==='meal'})<now+travel+minimum*60000)){await clear();return false;}
 for(const x of rows){const old=x.life_state?.event;await eventRecord(c,x.uid,old,now);const event=stamp({...plan,startAt:now,origin:current(x,now).position,endAt:Math.min(...rows.map(y=>decisionEnd(y,now,travel+Math.max(minimum*60000,plan.endAt-plan.startAt-travel),plan.destination,{meal:plan.key==='meal'})),...(plan.key==='meal'?rows.map(y=>now+Random.travelMs(current(y,now).position,plan.destination)+120*60000):[Infinity])),lockedUntil:0});const s=Meals.track(Needs.advance(x.life_state||{},old,now,x.profile,travelTimeFor(old)),old,now);delete s.pendingTogether;await c.query('UPDATE parallel_users SET life_state=$2 WHERE uid=$1',[x.uid,{...s,event}]);}return true;
 });
}
export async function releaseChat(uid,match,now=Date.now()){
 await transaction(async c=>{const rows=(await c.query("SELECT * FROM parallel_runtime_users WHERE uid=ANY($1::text[]) ORDER BY uid FOR UPDATE",[uid])).rows;for(const x of rows){const e=x.life_state?.event;if(e?.source!=='shared-activity'||!e.chatting||match&&e.conversationId!==match&&e.groupId!==match)continue;await c.query('UPDATE parallel_users SET life_state=$2 WHERE uid=$1',[x.uid,{...x.life_state,event:finishChat(e,now)}]);}});
}
