import {dayFootprintSnapshot} from './footprints.mjs';
import {database,user} from './db.mjs';
import {Life,current,activeHuman} from './life.mjs';
import {ask,jsonOutput} from './engine.mjs';
import {storyCover} from './covers.mjs';
import {isDormant} from './inactivity.mjs';
import {narrativeContext,eventForOwner,cleanOwnerSummary} from './narrative.mjs';
import {DIARY_VERSION,diaryDraft,diaryEvidence,diaryInstructions} from './diary-writing.mjs';
export async function dayEvents(uid,day){const start=Life.instant(day,0),end=Math.min(Date.now(),Life.instant(Life.addDate(day,1),0));const rows=(await database().query('SELECT record FROM parallel_events WHERE uid=$1 AND end_at>$2 AND start_at<$3 ORDER BY start_at LIMIT 100',[uid,start,end])).rows.map(r=>({...r.record,startAt:Math.max(start,r.record.startAt),endAt:Math.min(end,r.record.endAt)}));const u=await user(uid),e=current(u);if(u.life_enabled&&!u.profile.paused&&e.startAt<end&&e.endAt>start)rows.push({...e,id:e.id||'current',startAt:Math.max(start,e.startAt),endAt:Math.min(end,e.endAt),reason:e.reason||e.title});const valid=rows.filter(e=>e.endAt>e.startAt),context=await narrativeContext(uid,valid,database(),u.profile);return valid.map(e=>eventForOwner(e,context));}
export async function closeDay(uid,{model=false,generation}={}){
 const u=await user(uid),today=Life.clock().date,day=Life.addDate(today,-1),id='diary-'+day;if(isDormant(u))return;
 if(!u.life_since||Number(u.life_since)>=Life.instant(today,0)||(await database().query('SELECT 1 FROM parallel_stories WHERE uid=$1 AND id=$2',[uid,id])).rowCount)return;
 const events=await dayEvents(uid,day);if(!events.length)return;const narrative=await narrativeContext(uid,events,database(),u.profile);
 const chats=(await database().query("SELECT count(*)::int AS count FROM (SELECT m.id FROM parallel_messages m JOIN parallel_conversations c ON c.id=m.conversation WHERE (c.a=$1 OR c.b=$1) AND m.created>=$2 AND m.created<$3 AND m.hidden=false UNION ALL SELECT m.id FROM parallel_group_messages m JOIN parallel_groups g ON g.id=m.group_id WHERE $1=ANY(g.members) AND m.created>=$2 AND m.created<$3 AND m.hidden=false) saved_messages",[uid,new Date(Life.instant(day,0)).toISOString(),new Date(Life.instant(today,0)).toISOString()])).rows[0].count;
 let summary=diaryDraft(events,narrative),diaryWriter='grounded-template';
 if(model&&!activeHuman(u)&&!u.profile.paused)try{
  const generated=jsonOutput(await ask(uid,uid+'-'+id+'-summary',diaryInstructions(u.profile.language,u.profile.pronouns),{events:diaryEvidence(events,narrative),messageCount:chats,name:u.profile.name,voice:{interests:(u.profile.interests||[]).slice(0,8),extro:u.profile.extro,curiosity:u.profile.curiosity,humor:u.profile.humor}},{generation}));
  if(typeof generated?.title==='string'&&generated.title.trim()&&typeof generated.note==='string'&&generated.note.trim().length>=(u.profile.language==='en'?300:140)){summary=generated;diaryWriter='ai';}
 }catch{}
 const dominant=events.filter(e=>e.key!=='sleep').sort((a,b)=>(b.endAt-b.startAt)-(a.endAt-a.startAt))[0]||events[0],record={footprints:await dayFootprintSnapshot(uid,day,Date.now(),{owner:u}),id,type:'diary',diaryVersion:DIARY_VERSION,diaryWriter,date:day.replaceAll('-','.'),title:cleanOwnerSummary(summary.title,{...narrative,events}).slice(0,100),note:cleanOwnerSummary(summary.note,{...narrative,events}).slice(0,1600),events,activityKey:dominant.key,place:dominant.place,startAt:Life.instant(day,0),endAt:Life.instant(today,0),messageCount:chats,created:new Date().toISOString(),source:'completed-virtual-day',language:u.profile.language,pronouns:u.profile.pronouns,gender:u.profile.gender};
 await database().query('INSERT INTO parallel_stories(uid,id,record) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[uid,id,record]);if(model)try{await storyCover(uid,id);}catch{}return record;
}
