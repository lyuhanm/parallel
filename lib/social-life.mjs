import {rankMoments} from './highlights.mjs';
export {rankMoments};
import {randomUUID} from 'node:crypto';
import {database,user,transaction} from './db.mjs';
import {current,Life} from './life.mjs';
import {consentAllowed} from './safety.mjs';
import Game from './board-game.cjs';
const denied=()=>Object.assign(new Error('This shared space is unavailable.'),{status:403});
const bad=()=>Object.assign(new Error('Please check your entry.'),{status:400});
const trim=(s,n)=>String(s||'').trim().slice(0,n);
export function validProjectMembers(ids){return Array.isArray(ids)&&ids.length>=2&&ids.length<=5&&new Set(ids).size===ids.length&&ids.every(x=>typeof x==='string'&&x.length<=80);}
export async function seedProject(c,event,plan){
 if(plan.chatting||!validProjectMembers(event.participants))return;
 const recent=(await c.query('SELECT count(*)::int AS count FROM parallel_projects WHERE members @> $1::text[] AND members <@ $1::text[] AND created_at>$2',[event.participants,Date.now()-86400000])).rows[0]?.count||0;if(recent>=3&&event.setting!=='boardgame')return;
 // Only the accepted activity is saved; no invented next step or claimed completion.
 await c.query(`INSERT INTO parallel_projects(id,members,source_id,source_kind,title,place,record,created_at,updated_at)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8) ON CONFLICT(source_id) DO NOTHING`,
 ['project-'+randomUUID(),event.participants,event.id,event.groupId?'group':'pair',event.label,event.place,{conversationId:event.conversationId,groupId:event.groupId,originalTitle:event.label,activityKey:event.key,setting:event.setting,startsAt:event.startAt,endsAt:event.endAt,evidence:plan.evidence||[],decor:[],...(event.setting==='boardgame'?{game:Game.create(event.participants,event.id)}:{})},Date.now()]);
}
async function people(ids,c=database()){
 return (await c.query("SELECT uid,profile->>'name' AS name,profile->>'discoverable' AS discoverable,profile->>'deleting' AS deleting,profile->'moderation'->>'suspended' AS suspended FROM parallel_users WHERE uid=ANY($1::text[])",[ids])).rows;
}
async function allowed(uid,p,c=database()){
 if(!p||!p.members.includes(uid))throw denied();
 if((await c.query('SELECT 1 FROM parallel_blocks WHERE uid=ANY($1::text[]) AND target=ANY($1::text[]) LIMIT 1',[p.members])).rowCount)throw denied();
 if((p.record.evidence||[]).length&&(await c.query('SELECT 1 FROM parallel_messages WHERE id=ANY($1::text[]) AND hidden=true UNION ALL SELECT 1 FROM parallel_group_messages WHERE id=ANY($1::text[]) AND hidden=true LIMIT 1',[p.record.evidence])).rowCount)throw denied();
 const rows=await people(p.members,c);if(rows.length!==p.members.length||rows.some(x=>x.deleting==='true'||x.suspended==='true'))throw denied();return rows;
}
export async function sharedProjects(uid,c=database()){
 const rows=(await c.query('SELECT * FROM parallel_projects WHERE $1=ANY(members) ORDER BY updated_at DESC LIMIT 12',[uid])).rows,out=[];
 for(const p of rows){let members;try{members=await allowed(uid,p,c);}catch(e){if(e.status===403)continue;throw e;}
 const entries=(await c.query('SELECT id,author,kind,text,record,created_at FROM parallel_project_entries WHERE project=$1 AND hidden=false ORDER BY created_at DESC LIMIT 30',[p.id])).rows.reverse();
 out.push({id:p.id,title:p.title,place:p.place,record:p.record,createdAt:Number(p.created_at),members:members.map(x=>({id:x.uid,name:x.name})),entries});}
 return out;
}
export async function projectAction(uid,id,body){return transaction(async c=>{
 const p=(await c.query('SELECT * FROM parallel_projects WHERE id=$1 FOR UPDATE',[id])).rows[0];await allowed(uid,p,c);
 const u=await user(uid);if(u.profile.deleting||u.profile.moderation?.suspended)throw denied();
 const text=trim(body.text,500),kind=body.action,request=trim(body.requestId,80);
 if(!/^[a-zA-Z0-9-]{16,80}$/.test(request))throw bad();
 if(kind==='note'||kind==='vote'){
  if(!text)throw bad();
  if((await c.query("SELECT count(*)::int AS count FROM parallel_project_entries WHERE author=$1 AND created_at>$2",[uid,Date.now()-60000])).rows[0].count>=12)throw Object.assign(new Error('Please wait a moment.'),{status:429});
  await c.query('INSERT INTO parallel_project_entries(id,project,author,kind,text,created_at) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',[uid+'-'+request,id,uid,kind,text,Date.now()]);
 }else if(kind==='rename'){
  if(!text||text.length>80)throw bad();await c.query('UPDATE parallel_projects SET title=$2 WHERE id=$1',[id,text]);
 }else if(kind==='decor'){
  if(!['plant','books','poster','mug'].includes(body.object))throw bad();
  const decor=[...(p.record.decor||[]).filter(x=>x.owner!==uid),{owner:uid,object:body.object,label:text.slice(0,80)}].slice(-5);
  await c.query("UPDATE parallel_projects SET record=jsonb_set(record,'{decor}',$2::jsonb) WHERE id=$1",[id,JSON.stringify(decor)]);
 }else throw bad();
 if(['rename','decor'].includes(kind)&&text)await c.query('INSERT INTO parallel_project_entries(id,project,author,kind,text,created_at) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',[uid+'-'+request,id,uid,kind,text,Date.now()]);
 await c.query('UPDATE parallel_projects SET updated_at=$2 WHERE id=$1',[id,Date.now()]);return {ok:true};
});}
export async function relayState(uid,id,c=database()){
 const con=(await c.query('SELECT * FROM parallel_conversations WHERE id=$1 AND (a=$2 OR b=$2)',[id,uid])).rows[0];if(!con)throw denied();
 if((await c.query('SELECT 1 FROM parallel_blocks WHERE (uid=$1 AND target=$2) OR (uid=$2 AND target=$1)',[con.a,con.b])).rowCount)throw denied();
 const live=(await c.query('SELECT uid,ready_until FROM parallel_relay WHERE conversation=$1 AND ready_until>$2',[id,Date.now()])).rows;
 const mine=live.some(x=>x.uid===uid),other=live.some(x=>x.uid!==uid);return {mine,other,mutual:mine&&other,expiresAt:mine?Number(live.find(x=>x.uid===uid).ready_until):null};
}
export async function setRelay(uid,id,ready){
 return transaction(async c=>{await relayState(uid,id,c);
 const con=(await c.query('SELECT * FROM parallel_conversations WHERE id=$1 AND (a=$2 OR b=$2) FOR UPDATE',[id,uid])).rows[0];
 const peers=await people([con.a,con.b],c);if(peers.length!==2||peers.some(x=>x.deleting==='true'||x.suspended==='true'))throw denied();
 if(ready){const sources=(await c.query('SELECT DISTINCT sender FROM parallel_messages WHERE conversation=$1 AND hidden=false',[id])).rows;if(![con.a,con.b].every(x=>sources.some(m=>m.sender===x)))throw Object.assign(new Error('Meet and exchange messages first.'),{status:409});}
 await c.query('INSERT INTO parallel_relay(conversation,uid,ready_until) VALUES($1,$2,$3) ON CONFLICT(conversation,uid) DO UPDATE SET ready_until=EXCLUDED.ready_until',[id,uid,ready?Date.now()+15*60000:0]);
 return relayState(uid,id,c);});
}
export async function dashboard(uid){
 const projects=await sharedProjects(uid),day=Life.clock().date,start=Life.instant(Life.addDate(day,-1),0);
 let events=(await database().query('SELECT record FROM parallel_events WHERE uid=$1 AND end_at>$2 ORDER BY end_at DESC LIMIT 160',[uid,start])).rows.map(x=>x.record);
 const blockedIds=new Set((await database().query('SELECT CASE WHEN uid=$1 THEN target ELSE uid END AS id FROM parallel_blocks WHERE uid=$1 OR target=$1',[uid])).rows.map(r=>r.id));events=events.filter(e=>!(e.participants||[]).some(id=>blockedIds.has(id)));
 const rows=(await database().query(`SELECT c.id,c.a,c.b,c.memory,max(m.created) AS last_at,count(m.id)::int AS message_count FROM parallel_conversations c JOIN parallel_messages m ON m.conversation=c.id AND m.hidden=false WHERE (c.a=$1 OR c.b=$1) GROUP BY c.id ORDER BY max(m.created) DESC LIMIT 20`,[uid])).rows,encounters=[];
 if(rows.length){
 const ids=rows.map(c=>c.id),peers=await people([...new Set(rows.map(c=>c.a===uid?c.b:c.a))]),byPeer=new Map(peers.map(p=>[p.uid,p])),now=Date.now();
 const live=(await database().query('SELECT conversation,uid,ready_until FROM parallel_relay WHERE conversation=ANY($1::text[]) AND ready_until>$2',[ids,now])).rows;
 const quotes=(await database().query(`SELECT id,conversation,sender,text,kind,created FROM (SELECT id,conversation,sender,text,kind,created,row_number() OVER(PARTITION BY conversation ORDER BY created DESC,id DESC) AS position FROM parallel_messages WHERE conversation=ANY($1::text[]) AND hidden=false) recent WHERE position<=3 ORDER BY created,id`,[ids])).rows;
 for(const c of rows){const peer=c.a===uid?c.b:c.a,p=byPeer.get(peer);if(blockedIds.has(peer)||!p||p.deleting==='true'||p.suspended==='true')continue;
 const ready=live.filter(r=>r.conversation===c.id),mine=ready.find(r=>r.uid===uid),other=ready.some(r=>r.uid===peer),relay={mine:!!mine,other,mutual:!!mine&&other,expiresAt:mine?Number(mine.ready_until):null};
 encounters.push({id:c.id,other:{id:peer,name:p.name},relay,quotes:quotes.filter(q=>q.conversation===c.id),messageCount:c.message_count,lastAt:c.last_at});}
 }
 const u=await user(uid);
 return {projects,connections:encounters,moments:rankMoments(events,encounters,[],projects),coaching:(u.profile.coaching||[]).slice(-8)};
}
export async function coach(uid,body){
 const con=trim(body.conversationId,150),id=trim(body.messageId,220),note=trim(body.note,200);if(!['like','unlike'].includes(body.kind))throw bad();
 return transaction(async c=>{const m=(await c.query(`SELECT m.id,m.text FROM parallel_messages m JOIN parallel_conversations c ON c.id=m.conversation WHERE m.id=$1 AND m.conversation=$2 AND m.sender=$3 AND m.kind='agent' AND m.hidden=false AND (c.a=$3 OR c.b=$3)`,[id,con,uid])).rows[0];
 let source=m;if(!source&&body.groupId)source=(await c.query("SELECT m.id,m.text FROM parallel_group_messages m JOIN parallel_groups g ON g.id=m.group_id WHERE m.id=$1 AND m.group_id=$2 AND m.sender=$3 AND m.hidden=false AND $3=ANY(g.members)",[id,trim(body.groupId,150),uid])).rows[0];
 if(!source)throw denied();
 const u=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0];
 const feedback={id,kind:body.kind,note,quote:source.text.slice(0,320),conversationId:con||null,groupId:trim(body.groupId,150)||null,createdAt:Date.now()};
 const coaching=[...(u.profile.coaching||[]).filter(x=>x.id!==id),feedback].slice(-8);
 await c.query("UPDATE parallel_users SET profile=jsonb_set(profile,'{coaching}',$2::jsonb) WHERE uid=$1",[uid,JSON.stringify(coaching)]);return {ok:true};
 });
}
export async function clearCoaching(uid){await database().query("UPDATE parallel_users SET profile=profile-'coaching' WHERE uid=$1",[uid]);return {ok:true};}
export async function memoryActions(uid,other){
 const [a,b]=[uid,other].sort(),con=(await database().query('SELECT id FROM parallel_conversations WHERE a=$1 AND b=$2',[a,b])).rows[0];if(!con)return [];
 const quotes=(await database().query('SELECT id,sender,text FROM parallel_messages WHERE conversation=$1 AND hidden=false ORDER BY created DESC LIMIT 8',[con.id])).rows.reverse();
 return quotes.map(m=>({source:m.id,sender:m.sender,quote:m.text.slice(0,180)}));
}
