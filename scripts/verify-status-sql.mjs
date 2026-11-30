// Optional integration check: PGLITE_MODULE_PATH=/absolute/path/to/pglite/dist/index.js
// node --experimental-test-module-mocks scripts/verify-status-sql.mjs
// Uses an ephemeral PostgreSQL database and fictional identities only; no AI or production services.
import {mock} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
const {PGlite}=await import(process.env.PGLITE_MODULE_PATH||'@electric-sql/pglite');
const pg=new PGlite(),root=new URL('../',import.meta.url),uid='fixture-sync-owner';
let queries=0,journalDown=false,workflowStarts=0;
const query=async(sql,args=[])=>{queries++;if(journalDown&&sql.includes("SELECT record - 'coverImage'"))throw Object.assign(Error('Fictional journal unavailable'),{code:'FIXTURE_JOURNAL_DOWN'});if(!args.length&&sql.split(';').filter(x=>x.trim()).length>1){const rs=await pg.exec(sql),r=rs.at(-1);return {...r,rowCount:Math.max(r.affectedRows||0,r.rows.length)};}const r=await pg.query(sql,args);return {...r,rowCount:Math.max(r.affectedRows||0,r.rows.length)};};
class Pool{query=query;async connect(){return {query,release(){}};}on(){}end(){}}
mock.module(new URL('node_modules/pg/lib/index.js',root).pathname,{exports:{default:{Pool}}});
mock.module('@vercel/functions',{exports:{attachDatabasePool(){},waitUntil(){}}});
mock.module('workflow/api',{exports:{start:async()=>{workflowStarts++;return {runId:'fixture-run'};}}});
mock.module(new URL('lib/auth.mjs',root).pathname,{exports:{ORIGIN:'https://parallel-public-web.vercel.app',hasSession:req=>!req.headers['x-fixture-anonymous'],authenticate:async req=>{if(req.headers['x-fixture-anonymous'])throw Object.assign(Error('Fixture signed out'),{status:401});return {uid:req.headers['x-fixture-user']||uid,name:'Fictional Owner',email:'fixture@example.invalid'};},proxyAuth(){},reauthenticateForDeletion(){},deleteAuthIdentity(){}}});
process.env.DATABASE_URL='postgres://fictional.invalid/fixture';
const db=await import(new URL('lib/db.mjs',root));await db.initialize();
const coldSchemaQueries=queries;queries=0;const freshDb=await import(new URL('lib/db.mjs?fixture-warm-schema',root));await freshDb.initialize();assert.equal(queries,1,'known schema skips DDL even in a fresh module');
const now=Date.now(),pos={lat:37.42742,lng:-122.16596},profile={name:'Fictional Owner',language:'zh',onboardingVersion:9,discoverable:true,autoSocial:true,paused:false,aiConsent:{version:'2026-10-14.1',profile:true},wakeMinute:0,sleepMinute:1439};
async function addUser(id,extra={}){await query('INSERT INTO parallel_users(uid,profile,life_enabled,life_since,life_cursor,autopilot,control,avatar,life_state) VALUES($1,$2,true,$3,$3,$4,$5,$6,$7)',[id,{...profile,name:id,...extra},now-86400000,{enabled:true,generation:'fixture-generation',engineVersion:41,nextTickAt:now+60000},{mode:'schedule',version:17},{avatarId:'fixture-avatar',appearance:{version:4}},{needs:{energy:74,hunger:42,social:68},event:{id:'fixture-event',key:'study',activityKey:'study',place:'green',label:'一起自习',startAt:now-600000,endAt:now+1800000,origin:pos,destination:pos}}]);}
await addUser(uid);const peers=Array.from({length:25},(_,i)=>'fixture-peer-'+String(i).padStart(2,'0'));
for(const peer of peers){await addUser(peer);const [a,b]=[uid,peer].sort(),id='conversation-'+peer;await query('INSERT INTO parallel_conversations(id,a,b,place) VALUES($1,$2,$3,$4)',[id,a,b,'green']);await query('INSERT INTO parallel_messages(id,conversation,sender,kind,text) VALUES($1,$2,$3,$4,$5)',['message-'+peer,id,peer,'agent','A fictional remembered remark.']);await query('INSERT INTO parallel_friendships(a,b,requested_by,status) VALUES($1,$2,$1,$3)',[a,b,'accepted']);await query('INSERT INTO parallel_meetings(id,a,b,place,at,note) VALUES($1,$2,$3,$4,$5,$6)',['meeting-'+peer,a,b,'green',now+3600000,'Fictional meeting']);}
const peer=peers[0],conversation='conversation-'+peer;
await query('DELETE FROM parallel_friendships WHERE a=$1 AND b=$2',[[uid,peer].sort()[0],[uid,peer].sort()[1]]);
await query('INSERT INTO parallel_groups(id,members,driver,place,turns,created_at) VALUES($1,$2,$3,$4,5,$5)',['fixture-group',[uid,...peers.slice(0,2)],uid,'green',now]);
await query('INSERT INTO parallel_group_messages(id,group_id,sender,text) VALUES($1,$2,$3,$4)',['group-message','fixture-group',peer,'A fictional group remark.']);
await query('INSERT INTO parallel_dialogues(conversation,session,driver,status,started_at) VALUES($1,$2,$3,$4,$5)',[conversation,'fixture-dialogue',uid,'active',now]);
const app=(await import(new URL('src/index.mjs',root))).default,server=http.createServer(app);await new Promise(r=>server.listen(0,'127.0.0.1',r));
const results=[];
async function request(path,{data,owner=uid,code=200,anonymous=false}={}){const start=performance.now(),before=queries,r=await fetch('http://127.0.0.1:'+server.address().port+path,{method:data===undefined?'GET':'POST',headers:{'X-Parallel-Request':'1','Origin':'https://parallel-public-web.vercel.app','Content-Type':'application/json','X-Fixture-User':owner,...(anonymous?{'X-Fixture-Anonymous':'1'}:{})},...(data===undefined?{}:{body:JSON.stringify(data)})}),body=await r.json();assert.equal(r.status,code,JSON.stringify({path,body}));results.push({path,status:r.status,queries:queries-before,ms:Math.round(performance.now()-start)});return body;}
try{
 const core=await request('/api/status?view=core');assert.equal(core.life.needs.energy,74);assert.equal(core.lifeControl.version,17);assert.equal(core.detailsPending,true);
 const history=await request('/api/community/history');assert.equal(history.inbox.length,25);assert.equal(history.groups[0].members.length,3);assert.equal(history.friends.length,24);assert.equal(history.meetings.length,25);assert(results.at(-1).queries<15,'history query count stays bounded with many peers');
 const map=await request('/api/community/world');assert.equal(map.world.length,25);assert(results.at(-1).queries<8,'map does not run per-peer work');
 journalDown=true;const detail=await request('/api/status/details');assert.equal(detail.fragments.sessions,'unavailable');assert.equal(detail.fragments.scene,'ready');const still=await request('/api/status?view=core');assert.equal(still.life.needs.energy,74);journalDown=false;
 const takeover=await request('/api/community/conversations/'+conversation+'/control',{data:{requestId:'fixture-chat-takeover-01'}});assert.equal(takeover.owner,uid);assert(takeover.humanUntil>now);assert.equal((await db.user(uid)).control.version,17,'chat takeover never depends on or changes world control');assert.equal((await query('SELECT status FROM parallel_dialogues WHERE conversation=$1',[conversation])).rows[0].status,'interrupted');
 const sent=await request('/api/community/messages/'+conversation,{data:{requestId:'fixture-human-message-01',text:'Fictional integration message.'}});assert(sent.ok);assert.equal((await query("SELECT count(*)::int AS n FROM parallel_jobs WHERE kind='peer-reply'")).rows[0].n,1);
 const fresh=await request('/api/life/control');assert.equal(fresh.control.version,17);
 const body={enabled:true,requestId:'fixture-world-control-01',control:{mode:'human',version:18,activityKey:'study',place:'green',position:pos}};
 const taken=await request('/api/life/control',{data:body});assert.equal(taken.control.version,18);const duplicate=await request('/api/life/control',{data:body});assert.equal(duplicate.control.startedAt,taken.control.startedAt);
 await request('/api/life/control',{data:{...body,requestId:'fixture-stale-control-01'},code:409});
 await query('INSERT INTO parallel_blocks(uid,target) VALUES($1,$2)',[uid,peer]);await request('/api/community/conversations/'+conversation+'/control',{data:{},code:403});
 const hidden=await request('/api/community/history');assert(!hidden.inbox.some(c=>c.other.id===peer));assert(!hidden.groups.some(g=>g.id==='fixture-group'));assert(!hidden.meetings.some(m=>m.other.id===peer));
 await request('/api/community/conversations/'+conversation+'/control',{data:{},owner:peers[3],code:404});await request('/api/life/control',{anonymous:true,code:401});await request('/api/status/details',{anonymous:true,code:401});
 console.log(JSON.stringify({ok:true,fictionalUsers:26,realSql:true,coldSchemaQueries,warmSchemaQueries:1,workflowStarts,paidAiCalls:0,results},null,2));
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));await pg.close();}
