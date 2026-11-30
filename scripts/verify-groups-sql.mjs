// Isolated PostgreSQL and fictional avatars. Live model calls are opt-in and capped at 12.
// PGLITE_MODULE_PATH=/.../pglite/dist/index.js node --experimental-test-module-mocks scripts/verify-groups-sql.mjs
import {mock} from 'node:test';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url),{PGlite}=await import(process.env.PGLITE_MODULE_PATH||'@electric-sql/pglite'),pg=new PGlite();
let occupied=false;const waiting=[];
const query=async(sql,args=[])=>{if(!args.length&&sql.split(';').filter(x=>x.trim()).length>1){const r=(await pg.exec(sql)).at(-1);return {...r,rowCount:Math.max(r.affectedRows||0,r.rows.length)};}const r=await pg.query(sql,args);return {...r,rowCount:Math.max(r.affectedRows||0,r.rows.length)};};
class Pool{async connect(){if(occupied)await new Promise(r=>waiting.push(r));occupied=true;return {query,release(){const next=waiting.shift();if(next)next();else occupied=false;}};}async query(...a){const c=await this.connect();try{return await c.query(...a);}finally{c.release();}}on(){}}
mock.module(new URL('node_modules/pg/lib/index.js',root).pathname,{exports:{default:{Pool}}});
mock.module('@vercel/functions',{exports:{attachDatabasePool(){}}});
const live=process.env.PARALLEL_GROUP_LIVE==='1',client=live?new (await import('openai')).default({apiKey:process.env.OPENAI_API_KEY,maxRetries:0,timeout:25000}):null;
let calls=0,modelCalls=0,onGenerate=null,empty=false;
const lines=['这里的音乐你平时也会听吗？','我平时更常听电影配乐，钢琴那种。','我也喜欢钢琴，不过最近在听爵士。','爵士我听得少，你通常从哪首开始听？','我会先找节奏轻一点的，你写东西时也听歌吗？','写东西时我反而喜欢没有人声的，不容易分心。','那钢琴应该很合适，我整理笔记时也会放。','我试过听着歌写代码，最后全在跟着唱。','哈哈，那适合留给休息的时候。'];
async function ask(uid,key,instructions,input){calls++;assert(calls<=(live?12:40),'bounded fictional verification');if(onGenerate){const hook=onGenerate;onGenerate=null;await hook();}if(key.endsWith('-activity'))return JSON.stringify({pause:false,jointActivity:null});if(empty)return '{"say":null,"mode":"pause"}';if(client){modelCalls++;const r=await client.responses.create({model:'gpt-6-luna',instructions,input:JSON.stringify(input),max_output_tokens:180,reasoning:{effort:'none'},store:false});return r.output_text;}return JSON.stringify({say:lines[(calls-1)%lines.length],mode:'reply'});}
mock.module(new URL('lib/engine.mjs',root).pathname,{exports:{ask,jsonOutput:JSON.parse}});
mock.timers.enable({apis:['Date'],now:Date.UTC(2026,9,19,21)});
process.env.DATABASE_URL='postgres://fictional.invalid/group-verification';
const D=await import(new URL('lib/db.mjs',root));await D.initialize();
const L=await import(new URL('lib/life.mjs',root)),G=await import(new URL('lib/groups.mjs',root)),R=await import(new URL('lib/community-read.mjs',root));
const ids=['fixture-gathering-alex','fixture-gathering-sam','fixture-gathering-jo'],venue=L.catalog.places.find(p=>p.id==='bing')||L.catalog.places.find(p=>p.id==='white'),now=Date.now();
for(let i=0;i<ids.length;i++)await D.database().query('INSERT INTO parallel_users(uid,profile,control,life_enabled,autopilot,avatar,life_state) VALUES($1,$2,$3,true,$4,$5,$6)',[ids[i],{name:['Alex','Sam','Jo'][i],language:'zh',discoverable:true,autoSocial:true,paused:false,interests:['音乐','电影','桌游'],bio:'喜欢和朋友分享音乐和生活中的小事。',aiConsent:{version:'2026-10-14.1',profile:true},lifePreferences:{wakeMinute:0,sleepMinute:1439}},{mode:'schedule',version:1},{enabled:true,generation:'fixture-generation-'+i},{avatarId:'fixture-avatar-'+i},{needs:{energy:75,hunger:20,social:75},meals:{'2026-10-19-lunch':{done:true},'2026-10-19-dinner':{done:true}},event:{id:'fixture-activity-'+i,key:'hobby',place:venue.id,label:'听音乐',startAt:now-20*60000,endAt:now+50*60000,origin:venue,destination:venue}}]);
try{
 const id=await G.startGroup(ids[0],ids.slice(1),'fixture-generation-0');assert(id);
 await G.groupTick(ids[0],id,'fixture-generation-0');mock.timers.setTime(Date.now()+61000);await G.groupTick(ids[1],id,'fixture-generation-1');
 let saved=await G.groupMessages(ids[0],id);assert(saved.length>=5,'an opening has at least five actual saved lines');assert(new Set(saved.map(m=>m.sender)).size===3);assert(saved.every(m=>m.text&&!m.text.includes('"say"')));
 const read=(await R.readGroups(ids[0])).find(g=>g.id===id);assert(read?.last?.text);assert.equal(read.messageCount,saved.length);
 const before=saved.map(m=>m.id);await G.groupTick(ids[2],id,'fixture-generation-2');assert.deepEqual((await G.groupMessages(ids[0],id)).map(m=>m.id),before,'polling before next turn does not replay generation');
 if(!live){
  mock.timers.setTime(Date.now()+61000);onGenerate=async()=>{await D.database().query("UPDATE parallel_users SET autopilot=jsonb_set(autopilot,'{generation}','\"fixture-replaced\"') WHERE uid=$1",[ids[2]]);};
  assert((await G.groupTick(ids[0],id,'fixture-generation-0')).active);assert.equal((await D.database().query('SELECT status FROM parallel_groups WHERE id=$1',[id])).rows[0].status,'active');
  mock.timers.setTime(Date.now()+2000);await G.groupTick(ids[2],id,'fixture-replaced');assert((await G.groupMessages(ids[0],id)).length>before.length);
  const count=(await G.groupMessages(ids[0],id)).length;
  mock.timers.setTime(Date.now()+61000);onGenerate=async()=>{await D.database().query("UPDATE parallel_users SET profile=jsonb_set(profile,'{aiConsent,profile}','false') WHERE uid=$1",[ids[1]]);};
  await G.groupTick(ids[0],id,'fixture-generation-0');assert.equal((await G.groupMessages(ids[0],id)).length,count,'withdrawal prevents storing an in-flight response');
 }
 await D.database().query("UPDATE parallel_groups SET status='completed' WHERE id=$1",[id]);
 for(let i=0;i<22;i++)await D.database().query("INSERT INTO parallel_groups(id,members,driver,place,status,created_at) VALUES($1,$2,$3,$4,'completed',$5)",['fixture-empty-history-'+i,ids,ids[0],venue.id,Date.now()+i]);
 assert((await R.readGroups(ids[0])).some(g=>g.id===id),'empty recent attempts do not crowd saved conversations out of history');
 assert((await G.groupHistory(ids[0])).every(g=>!g.id.startsWith('fixture-empty-history-')));
 saved=await G.groupMessages(ids[0],id);assert(saved.length>=5);
 console.log(JSON.stringify({ok:true,fictionalUsers:3,realSql:true,liveProvider:live,turnRequests:calls,paidProviderCalls:modelCalls,savedMessages:saved.length,distinctSpeakers:new Set(saved.map(m=>m.sender)).size,historyReadableAfterEnd:true,emptyHistoryDoesNotHideSavedConversations:true,...(live?{fictionalTranscript:saved.map(m=>m.text)}:{workerHandoffRecovers:true,withdrawalRespected:true})},null,2));
}finally{await pg.close();}
