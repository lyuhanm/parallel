import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import express from 'express';
import {installPortraitRoutes,portraitStatus,drainPortraits} from '../lib/portrait-service.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const read=ext=>readFileSync(new URL('../public/portrait3d/cast/long.'+ext,import.meta.url));
const {face,skin,hair}=JSON.parse(read('json'));
const pixel={style:'straight',part:0,frames:'none',fringe:'open',frontLocks:[true,false],
  narrowPart:false,earrings:false,necklace:false,skin,hair,eyes:'#854522',face:0,eyeSize:0,spacing:1,nose:0,mouth:-1,beard:false};
const packet=Buffer.concat([Buffer.from(JSON.stringify({face,skin,pixel})+'\n'),read('glb')]);
const zipped=gzipSync(packet),digest=sha('fixture art'),key='v1/'+'f'.repeat(48)+'.gz';
const peer='/api/community/model/artist01/portraitV1';
const mine='/api/avatar/model/'+digest;
async function setup(t){
 const calls=[],app=express(),objects=new Map([[key,zipped]]);
 const row={enabled:true,image_sha:digest,current_sha:digest,object_key:key,object_sha:sha(zipped)};
 const state={version:'portraitV1',blocked:false,reads:0,storage:true};
 const store={
  async get(k){state.reads++;state.onGet?.();return objects.get(k);},
  async put(k,b){state.onPut?.();objects.set(k,b);},
  async remove(k){objects.delete(k);}
 };
 const db={async query(sql,args){
  calls.push(sql);
  if(sql.startsWith('SELECT m.enabled'))return {rows:row.enabled?[{...row}]:[]};
  if(sql.startsWith('UPDATE parallel_avatar_models SET'))Object.assign(row,{object_key:args[1],object_sha:args[2],image_sha:args[3]});
  if(sql.startsWith('INSERT INTO parallel_avatar_models AS'))row.enabled=args[1];
  if(sql.startsWith('SELECT enabled'))return {rows:[{enabled:row.enabled,ready:!!row.object_key}]};
  return {rows:[]};
 }};
 app.use(express.json(),(req,res,next)=>{req.identity={uid:'owner001'};next();});
 installPortraitRoutes(app,express,{database:()=>db,transaction:fn=>fn(db),store:()=>state.storage?store:null,
  async canReadPortrait(who,target){
   assert.equal(who,'owner001');assert.equal(target,'artist01');
   if(state.blocked)throw Object.assign(Error('private'),{status:404});
   return {profile:{},version:state.version};
  },portraitVersion:u=>u.version,waitUntil(){}});
 app.use((err,req,res,next)=>res.status(err.status||500).end());
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 t.after(()=>{server.closeAllConnections();server.close();});
 const fetchPath=(path,opts={})=>fetch('http://127.0.0.1:'+server.address().port+path,
  {...opts,headers:{'X-Parallel-Subject':'owner001',...opts.headers}});
 return {state,row,objects,calls,db,store,fetchPath};
}

test('peer reads use current visibility, version and artwork, with no public object URL or browser cache',async t=>{
 const {state,fetchPath,row}=await setup(t);
 state.blocked=true;assert.equal((await fetchPath(peer)).status,404);state.blocked=false;
 assert.equal((await fetchPath(peer+'old')).status,404);
 row.enabled=false;assert.equal((await fetchPath(peer)).status,404);row.enabled=true;
 row.current_sha=sha('outfit redraw');assert.equal((await fetchPath(peer)).status,404);
 row.current_sha=digest;
 assert.equal(state.reads,0);
 const response=await fetchPath(peer);
 assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/private, no-store/);
 assert.equal(response.headers.get('content-encoding'),'gzip');
 assert.equal(response.headers.get('location'),null);assert.deepEqual(Buffer.from(await response.arrayBuffer()),packet);
 state.onGet=()=>{state.blocked=true;};
 assert.equal((await fetchPath(peer)).status,404);
});
test('owner model is locked to this session and digest, storage corruption never reaches the client',async t=>{
 const {fetchPath,objects,state}=await setup(t);
 assert.equal((await fetchPath(mine,{headers:{'X-Parallel-Subject':'someone'}})).status,409);
 assert.equal((await fetchPath(mine+'x')).status,404);
 assert.equal(state.reads,0);
 const res=await fetchPath(mine,{headers:{'Accept-Encoding':'identity'}});
 assert.equal(res.headers.get('content-encoding'),null);assert.deepEqual(Buffer.from(await res.arrayBuffer()),packet);
 objects.set(key,Buffer.from('bad'));
 assert.equal((await fetchPath(mine)).status,502);
});
test('only an authorized owner with the current illustration sees a missing model as an invitation to upload',async t=>{
 const {fetchPath,row,state}=await setup(t);
 row.object_key=null;
 assert.equal((await fetchPath(mine)).status,404);
 row.current_sha=sha('redraw');
 assert.equal((await fetchPath(mine)).status,409);
 row.current_sha=digest;
 row.enabled=false;
 assert.equal((await fetchPath(mine)).status,403);
 assert.equal((await fetchPath(peer)).status,404);
 assert.equal(state.reads,0);
});
test('only a consenting owner can fill an empty slot once, with validated bounded model bytes',async t=>{
 const {row,fetchPath,objects,db,store}=await setup(t);
 const put=(body,headers={})=>fetchPath(mine,{method:'PUT',headers:{'Content-Type':'application/octet-stream',...headers},body});
 row.object_key=row.image_sha=null;row.enabled=false;
 assert.equal((await put(packet)).status,403);
 row.enabled=true;
 assert.equal((await put(packet,{'X-Parallel-Subject':'stale'})).status,409);
 assert.equal((await put(Buffer.from('x'))).status,400);
 assert.equal((await put(Buffer.alloc(3_070_001))).status,413);
 assert.equal((await put(packet)).status,201);
 const stored=row.object_key;
 assert.equal(row.image_sha,digest);assert.deepEqual(gunzipSync(objects.get(stored)),packet);
 assert.equal((await put(packet)).status,204);assert.equal(row.object_key,stored);
 assert.equal((await portraitStatus(db,'owner001',store)).cloud3dReady,true);
});
test('an owner can see and withdraw existing permission even with the object store offline',async t=>{
 const {db,state,fetchPath}=await setup(t);
 state.storage=false;
 assert.deepEqual(await portraitStatus(db,'owner001',null),{cloud3dAvailable:false,cloud3d:true,cloud3dReady:false});
 const choose=enabled=>fetchPath('/api/avatar/model-consent',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({enabled,expectedSubject:'owner001'})});
 assert.equal((await choose(true)).status,503);
 assert.deepEqual(await (await choose(false)).json(),{enabled:false});
 assert.deepEqual(await portraitStatus(db,'owner001',null),{cloud3dAvailable:false});
});
test('a consent change during upload cannot publish the result, stale consent forms cannot overwrite a new account',async t=>{
 const {row,state,fetchPath,calls}=await setup(t);row.object_key=null;
 const choose=(expectedSubject,enabled)=>fetchPath('/api/avatar/model-consent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled,expectedSubject})});
 assert.equal((await choose('stale',true)).status,409);
 assert.equal((await choose('owner001','yes')).status,400);
 assert.deepEqual(await (await choose('owner001',true)).json(),{enabled:true});
 state.onPut=()=>{row.enabled=false;};
 assert.equal((await fetchPath(mine,{method:'PUT',body:packet,headers:{'Content-Type':'application/octet-stream'}})).status,409);
 assert.equal(row.object_key,null);
 assert.ok(calls.some(sql=>sql.startsWith('INSERT INTO parallel_avatar_cleanup')));
 assert.deepEqual(await (await choose('owner001',false)).json(),{enabled:false});
});
test('retired object deletion retries on errors and only acknowledges success',async()=>{
 const calls=[],db={async query(sql){calls.push(sql);return {rows:[{object_key:key}]};}};
 await drainPortraits(db,{remove:async()=>{throw Error();}});
 assert.match(calls.at(-1),/^UPDATE parallel_avatar_cleanup/);
 await drainPortraits(db,{remove:async k=>assert.equal(k,key)});
 assert.match(calls.at(-1),/^DELETE FROM parallel_avatar_cleanup/);
});
