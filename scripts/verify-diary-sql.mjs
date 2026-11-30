// PGLITE_MODULE_PATH=/absolute/path/to/pglite/dist/index.js node --experimental-test-module-mocks scripts/verify-diary-sql.mjs
// Optional PARALLEL_QA_SERVE=1 keeps a localhost-only, fictional-data UI open.
import {mock} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import http from 'node:http';
import express from 'express';
import sharp from 'sharp';
import Life from '../lib/life-core.cjs';
const {PGlite}=await import(process.env.PGLITE_MODULE_PATH||'@electric-sql/pglite'),pg=new PGlite(),root=new URL('../',import.meta.url);
const uid='fictional-diary-owner',other='fictional-other-owner',today=Life.clock().date,day=Life.addDate(today,-1),start=Life.instant(day,540),id='diary-'+day;
let occupied=false,imageCalls=0,race=false;const waiting=[];
const query=async(sql,args=[])=>{if(!args.length&&sql.split(';').filter(x=>x.trim()).length>1){const r=(await pg.exec(sql)).at(-1);return {...r,rowCount:r.affectedRows||r.rows.length};}const r=await pg.query(sql,args);return {...r,rowCount:r.affectedRows||r.rows.length};};
class Pool{async connect(){if(occupied)await new Promise(r=>waiting.push(r));occupied=true;return {query,release(){const next=waiting.shift();if(next)next();else occupied=false;}};}async query(...a){const c=await this.connect();try{return await c.query(...a);}finally{c.release();}}on(){}end(){}}
mock.module(new URL('node_modules/pg/lib/index.js',root).pathname,{exports:{default:{Pool}}});
mock.module('@vercel/functions',{exports:{attachDatabasePool(){},waitUntil(){}}});
mock.module('workflow/api',{exports:{start:async()=>({runId:'fictional-run'})}});
mock.module(new URL('lib/auth.mjs',root).pathname,{exports:{ORIGIN:'https://parallel-public-web.vercel.app',hasSession:()=>true,authenticate:async req=>({uid:req.headers['x-fixture-user']||uid,name:'Fictional Owner'}),proxyAuth(){},reauthenticateForDeletion(){},deleteAuthIdentity(){}}});
// A code-drawn fictional avatar; never use any real account's photo in QA.
const reference=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#f4f3e8"/><circle cx="256" cy="252" r="207" fill="#bcc9ac"/><path d="M100 480q12-143 156-143t156 143" fill="#d8b24b"/><rect x="229" y="309" width="54" height="65" rx="20" fill="#e9bf96"/><path d="M149 220q-4-127 111-127 128 0 111 153l-25 88H172z" fill="#45362e"/><ellipse cx="257" cy="243" rx="98" ry="112" fill="#edcba8"/><path d="M159 218q-9-125 113-122 91 0 102 111-76-12-106-67-25 53-109 78" fill="#45362e"/><ellipse cx="220" cy="243" rx="10" ry="14" fill="#463c30"/><ellipse cx="293" cy="243" rx="10" ry="14" fill="#463c30"/><path d="M233 291q24 18 48 0" stroke="#a26d59" stroke-width="6" fill="none" stroke-linecap="round"/></svg>')).png().toBuffer();
class FakeOpenAI{images={edit:async request=>{imageCalls++;assert.equal(request.image.length,1);if(race)await query("UPDATE parallel_users SET avatar=jsonb_set(avatar,'{avatarId}','\"fictional-new-avatar\"') WHERE uid=$1",[uid]);return {usage:{input_tokens:5,output_tokens:2},data:[{b64_json:reference.toString('base64')}]};}};}
mock.module('openai',{exports:{default:FakeOpenAI,toFile:async(bytes,name,options)=>({bytes,name,...options})}});
process.env.DATABASE_URL='postgres://fictional.invalid/local-only';delete process.env.OPENAI_API_KEY;
const db=await import('../lib/db.mjs');await db.initialize();
const profile={name:'小林',language:'zh',discoverable:true,autoReply:true,autoSocial:true,aiConsent:{version:'2026-10-14.1',profile:true,images:true},wardrobe:{top:'sweater',color:'#ddbb55'}};
for(const owner of [uid,other])await query('INSERT INTO parallel_users(uid,profile,avatar,life_enabled,life_since,life_cursor,autopilot) VALUES($1,$2,$3,true,$4,$4,$5)',[owner,{...profile,name:owner===uid?'小林':'阿青'},{avatarId:'fictional-avatar',image:'data:image/png;base64,'+reference.toString('base64')},start-86400000,{enabled:true,generation:'fictional-generation',engineVersion:48}]);
const events=[{id:'fictional-reading',key:'study',place:'green',reason:'读了一会儿书',startAt:start,endAt:start+2400000,origin:{lat:37.4277,lng:-122.1718},destination:{lat:37.4277,lng:-122.1718}},{id:'fictional-lunch',key:'meal',place:'coho',reason:'一起吃了午饭',participants:[uid,other],startAt:start+10800000,endAt:start+13500000,origin:{lat:37.4277,lng:-122.1718},destination:{lat:37.4232,lng:-122.1696}},{id:'fictional-walk',key:'walk',place:'oval',reason:'沿着草坪散步',startAt:start+18000000,endAt:start+19800000,origin:{lat:37.4232,lng:-122.1696},destination:{lat:37.4301,lng:-122.1693}}];
for(const e of events)await query('INSERT INTO parallel_events(uid,id,start_at,end_at,record) VALUES($1,$2,$3,$4,$5)',[uid,e.id,e.startAt,e.endAt,e]);
const old={id,type:'diary',date:day.replaceAll('-','.'),title:'今天，另一个你怎样度过',note:'图书馆学习、食堂吃饭、校园散步',events,activityKey:'meal',place:'coho',coverImage:'data:image/webp;base64,QUJD'};
await db.addStory(uid,old);
const app=(await import('../src/index.mjs')).default,server=http.createServer(app);
async function request(path,{owner=uid,data,status=200,etag}={}){const r=await fetch('http://127.0.0.1:'+server.address().port+path,{method:data?'POST':'GET',headers:{'X-Fixture-User':owner,'Content-Type':'application/json','X-Parallel-Request':'1',Origin:'https://parallel-public-web.vercel.app',...(etag?{'If-None-Match':etag}:{})},...(data?{body:JSON.stringify(data)}:{})});assert.equal(r.status,status,path+' '+await (r.status!==status?r.text():Promise.resolve('')));return r;}
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 const archive=await (await request('/api/diary/day/'+day)).json();assert(!archive.diary.coverImage);assert.equal(archive.diary.coverKind,'neutral');assert(!archive.diary.coverFallbackImage);assert(archive.diary.note.includes('\n\n'));assert(archive.diary.note.includes('阿青'));assert(archive.diary.footprints.visits.length>0);assert.equal(imageCalls,0);
 assert.equal((await query('SELECT record FROM parallel_stories WHERE uid=$1 AND id=$2',[uid,id])).rows[0].record.note,old.note,'read-time upgrade preserves original source');
 await request('/api/story/image/'+id,{status:404});
 const generated=await (await request('/api/story/cover',{data:{id}})).json();assert.equal(generated.coverVersion,3);assert.equal(imageCalls,1);
 const illustrated=await (await request('/api/diary/day/'+day)).json();assert(illustrated.diary.coverImage.includes('?v='));
 const image=await request(illustrated.diary.coverImage);assert.equal(image.headers.get('content-type'),'image/webp');assert((await image.arrayBuffer()).byteLength>100);
 await request(illustrated.diary.coverImage,{etag:image.headers.get('etag'),status:304});await request(illustrated.diary.coverImage,{owner:other,status:404});
 await request('/api/story/cover',{data:{id}});assert.equal(imageCalls,1,'matching cover reuses paid result');
 await query("UPDATE parallel_users SET profile=jsonb_set(profile,'{wardrobe,color}','\"#557744\"') WHERE uid=$1",[uid]);
 await request(illustrated.diary.coverImage,{etag:image.headers.get('etag'),status:404});assert(!(await (await request('/api/diary/day/'+day)).json()).diary.coverImage);
 race=true;await request('/api/story/cover',{data:{id},status:409});race=false;assert.equal(imageCalls,2);
 await query("UPDATE parallel_users SET profile=jsonb_set(profile,'{aiConsent,images}','false') WHERE uid=$1",[uid]);await request('/api/story/cover',{data:{id},status:403});assert.equal(imageCalls,2);
 await query("UPDATE parallel_users SET avatar=NULL WHERE uid=$1",[other]);await db.addStory(other,{...old,coverImage:undefined});await request('/api/story/cover',{owner:other,data:{id},status:422});assert.equal(imageCalls,2);
 // Restore the fictional owner and verify that stored legacy art is still served.
 await query("UPDATE parallel_users SET avatar=jsonb_set(avatar,'{avatarId}','\"fictional-avatar\"') WHERE uid=$1",[uid]);
 const projected=await (await request('/api/status/details')).json();assert.equal(projected.fragments.sessions,'ready');assert.equal(projected.sessions.find(r=>r.id===id).coverKind,'neutral');
 const legacyDay=Life.addDate(day,-1),legacyId='diary-'+legacyDay,legacyImage='data:image/png;base64,'+reference.toString('base64');
 await db.addStory(uid,{...old,id:legacyId,date:legacyDay,type:'diary',coverImage:legacyImage,coverSource:'openai-episode-illustration',coverModel:'gpt-image-2.5-sunburst-2026-09-08'});
 const legacy=(await (await request('/api/diary/day/'+legacyDay)).json()).diary;assert(legacy.coverImage.includes('?v='));
 const restored=await request(legacy.coverImage);assert.equal(restored.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await restored.arrayBuffer()),reference);
 await request(legacy.coverImage,{owner:other,status:404});assert.equal(imageCalls,2);
 console.log(JSON.stringify({ok:true,realSql:true,paidAiCalls:0,mockedImageCalls:imageCalls,verified:['archived diary','grounded prose','owner portrait','history preserved','saved route','reference required','identity cache','etag','cross-account isolation','outfit invalidation','generation race','image consent','missing avatar','status projection']},null,2));
 if(process.env.PARALLEL_QA_SERVE){
  const source=await readFile(new URL('public/v9.js',root),'utf8'),functions=source.slice(source.indexOf('function v9DiaryImage'),source.indexOf('renderStories=function'))+'\n'+source.slice(source.indexOf('function openV9Diary'),source.indexOf('let v12ParsedChat'));
  app.get('/qa',(_req,res)=>res.type('html').send(`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/v9.css"><link rel="stylesheet" href="/journal.css"><style>body{display:block;background:#f9faf4}main{max-width:860px;margin:24px auto;padding:24px}#modal{margin-top:20px;background:#fffef8;padding:32px;border-radius:24px}.v9-diary-grid{grid-template-columns:1fr}.qa-label{font-size:12px;color:#798768;letter-spacing:2px}#modal:empty{display:none}</style><main><p class="qa-label">PARALLEL · 本地虚构账号验证</p><section id="journalYesterday"></section><section id="journalCalendar" class="journal-calendar"></section><section id="modal"></section></main><script src="/life-core.js"></script><script>const Life=ParallelLife,backend={authenticated:true,sessions:[]},currentView='stories',v9lang='zh';window.ParallelAuth={user:{id:'${uid}'}};window.ParallelV9={t:(zh)=>zh,language:'zh',onIdentity(){}};const tr=(zh)=>zh,esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));async function api(path,body){const r=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json','X-Parallel-Request':'1'},body:JSON.stringify(body)}:{});const value=await r.json();if(!r.ok)throw Error(value.error);return value;}function render(){}function refreshBackend(){}function toast(s){alert(s)}function openModal(title,body){document.querySelector('#modal').innerHTML='<h2>'+title+'</h2>'+body;document.querySelector('#modal').scrollIntoView({behavior:'instant',block:'start'})}${functions}</script><script src="/journal.js"></script></html>`));
  app.use(express.static(new URL('public',root).pathname));console.log('FICTIONAL_DIARY_UI=http://127.0.0.1:'+server.address().port+'/qa');await new Promise(()=>{});
 }
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));await pg.close();}
