import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {upgrade,clear,fitParticipant,participantArt} from '../public/portrait3d/portrait.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const ui=read('public/v9.js');
const image='data:image/webp;base64,AQID';
const profile={uid:'owner',epoch:1,image};

test('only the authenticated owner can fit an existing illustration, even without appearance fields',async()=>{
  let source;
  const auth={epoch:1,user:{id:'owner'}};
  const ctx={state:{profile:{animeAvatar:image}},backend:{authenticated:true,user:{id:'other'}},
    window:{ParallelAuth:auth},v9Me:()=>auth.user?.id,$:()=>({}),tr:x=>x,v9lang:'en',
    ParallelWardrobePreview:{mount(_node,_options,_mode,s){source=s;}}};
  vm.runInNewContext(ui.slice(ui.indexOf('async function mountWardrobe('),ui.indexOf('const v17CloseModal')),ctx);
  await ctx.mountWardrobe('#wardrobePreview');
  assert.equal(source,null);
  ctx.backend.user.id='owner';
  await ctx.mountWardrobe('#wardrobePreview');
  assert.ok(source.isOwner());
  assert.equal(source.image,image);
  ctx.state.profile.animeAvatar=null;
  assert.equal(source.isOwner(),false);
  ctx.state.profile.animeAvatar=image;
  auth.epoch++;
  assert.equal(source.isOwner(),false);
  auth.user=null;
  await ctx.mountWardrobe('#wardrobePreview');
  assert.equal(source,null);
});

test('late avatar responses cannot write to a different session or fetch another account’s image',async()=>{
  for(const stop of [1,2]){
    const auth={epoch:1,user:{id:'owner'}};
    let requests=0,saves=0;
    const ctx={window:{ParallelAuth:auth},v9Me:()=>auth.user?.id,v9busy:false,v9onboard:false,
      state:{profile:{}},pendingPhoto:{data:'sample'},crypto:{randomUUID:()=>''},
      $:()=>({checked:true}),tr:x=>x,save(){saves++;},
      async api(){if(++requests===stop)auth.epoch++;return {image};}};
    vm.runInNewContext(ui.slice(ui.indexOf('function v9AvatarSession('),ui.indexOf('async function readV9Photo(')),ctx);
    await ctx.generateV9Avatar();
    assert.equal(requests,stop);
    assert.equal(ctx.state.profile.animeAvatar,undefined);
    assert.equal(saves,0);
    assert.equal(ctx.v9busy,false);
  }
});

test('an outfit save started before a switch cannot overwrite the next profile',async()=>{
  const auth={epoch:1,user:{id:'owner'}};
  let submit,requests=0,saves=0;
  const ctx={window:{ParallelAuth:auth},v9Me:()=>auth.user?.id,v9busy:false,v9onboard:false,
    state:{profile:{}},crypto:{randomUUID:()=>''},document:{addEventListener(_,fn){submit=fn;}},
    FormData:class {},wardrobeFrom:()=>({}),tr:x=>x,save(){saves++;},
    async api(){requests++;auth.user.id='other';return {avatar:{image}};}};
  vm.runInNewContext(ui.slice(ui.indexOf('function v9AvatarSession('),ui.indexOf('async function generateV9Avatar(')),ctx);
  vm.runInNewContext(ui.split('\n').find(line=>line.startsWith("document.addEventListener('submit'")&&line.includes('v9WardrobeForm')),ctx);
  await submit({preventDefault(){},stopImmediatePropagation(){},target:{id:'v9WardrobeForm',querySelector:()=>({})}});
  assert.equal(requests,1);
  assert.equal(saves,0);
  assert.equal(ctx.state.profile.animeAvatar,undefined);
  assert.equal(ctx.state.profile.wardrobe,undefined);
});

function preview(t,connection={}){
  const workers=[];
  const globals={
    Worker:class {
      constructor(url){ assert.match(url.pathname,/\/portrait3d\/fit-worker.js$/);workers.push(this); }
      postMessage(bytes){this.bytes=bytes;}
      terminate(){this.closed=true;}
      message(stage){this.onmessage({data:{stage}});}
    },
    document:{createElement:()=>({setAttribute(){}})},
    navigator:{connection,userAgent:'Test',deviceMemory:8}
  };
  t.after(clear);
  for(const [name,value] of Object.entries(globals)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else delete globalThis[name];});
  }
  function open(source=profile){
    const node={append(button){this.button=button;}};
    const record={abort:new AbortController(),handle:{dispose(){node.disposed=true;}}};
    upgrade(node,source,{language:'en'},record,()=>!record.abort.signal.aborted);
    return {node,button:node.button,close:()=>record.abort.abort()};
  }
  return {workers,open};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('page and modal share one local job, failure retains the scene and retry starts fresh',async t=>{
  const {workers,open}=preview(t);
  const a=open(),b=open();
  assert.equal(workers.length,1);
  assert.deepEqual([...workers[0].bytes],[1,2,3]);
  workers[0].message('fitting');
  assert.match(a.button.textContent,/Fitting/);
  a.close();
  workers[0].message('failed');
  await tick();
  assert.equal(workers[0].closed,true);
  assert.match(b.button.textContent,/Retry/);
  assert.equal(b.node.disposed,undefined);
  assert.match(a.button.textContent,/Fitting/);
  const retry=b.button.onclick();
  assert.equal(workers.length,2);
  clear();
  await retry;
  assert.equal(workers[1].closed,true);
});

test('mobile and data-saving connections automatically fit, invalid input never reaches the worker',async t=>{
  const {workers,open}=preview(t,{saveData:true});
  const invalid=open({...profile,image:'https://example.invalid/photo'});
  await invalid.button.onclick();
  assert.match(invalid.button.textContent,/Retry/);
  const a=open();
  assert.equal(workers.length,1);
  assert.equal(a.button.disabled,true);
  clear();
  await tick();
});

test('changing image or session cancels the older job even for the same owner',async t=>{
  const {workers,open}=preview(t);
  open();
  open({...profile,epoch:2});
  open({...profile,epoch:2,image:'data:image/webp;base64,BAUG'});
  assert.equal(workers.length,3);
  assert.ok(workers[0].closed&&workers[1].closed);
  assert.deepEqual([...workers[2].bytes],[4,5,6]);
  clear();
  await tick();
  assert.ok(workers[2].closed);
});

test('the app shell excludes portrait assets and only versioned runtime files are immutable',()=>{
  const sw=read('public/sw.js');
  const ctx={};
  vm.runInNewContext(sw.slice(0,sw.indexOf('const ASSETS='))+';this.shell=FILES;this.lazy=ON_DEMAND',ctx);
  assert.ok(!ctx.shell.some(f=>f.includes('portrait3d')));
  assert.ok(ctx.lazy.some(f=>f.endsWith('long.glb')));
  assert.ok(ctx.lazy.every(f=>!/(?:api|runtime|fit-worker)\//.test(f)&&!f.includes('worker')));
  assert.ok(ctx.lazy.every(f=>read('public/'+f).length>0));
  const {version,sha256}=JSON.parse(read('scripts/portrait-runtime.json'));
  assert.ok(Object.values(sha256).every(value=>/^[a-f0-9]{64}$/.test(value)));
  const worker=read('public/portrait3d/fit-worker.js');
  assert.ok(worker.includes('./runtime/'+version+'/pyodide.mjs'));
  assert.doesNotMatch(worker,/https?:|\/api\/|indexedDB|localStorage/);
  const routes=JSON.parse(read('vercel.json')).headers.filter(r=>r.source.includes('portrait3d'));
  assert.deepEqual(routes.map(r=>r.source),['/portrait3d/runtime/'+version+'/(.*)']);
});

test('only authorized participant routes can queue behind an owner fit, cancelled peers release their place',async t=>{
  const {workers,open}=preview(t);
  const fetched=[];
  t.mock.method(globalThis,'fetch',async url=>{
    fetched.push(url);
    return new Response(new Uint8Array([5,8,1]),{headers:{'Content-Type':'image/webp'}});
  });
  const first=new AbortController(),second=new AbortController();
  const route='/api/community/portrait/user/';
  const peer=(image,signal=first.signal,current=true)=>fitParticipant({id:'user',image},signal,()=>current);
  for(const url of ['https://example.invalid/test',route+'..',route+'v1?foo',route+'%2f','/api/community/portrait/other/v1']){
    assert.equal(await peer(url),undefined);
  }
  await peer(route+'v1',first.signal,false);
  assert.deepEqual(fetched,[]);
  open();
  const a=peer(route+'v1-sweater-%23c633ff'),b=peer(route+'v2',second.signal);
  await tick();
  second.abort();
  await assert.rejects(b,{name:'AbortError'});
  const c=peer(route+'v3');
  await tick();
  assert.equal(workers.length,1);
  clear();
  assert.equal(workers.length,2);
  workers[1].message('ready');
  await a;
  await tick();
  assert.equal(workers.length,3);
  first.abort();
  await assert.rejects(c,{name:'AbortError'});
  assert.ok(workers.every(w=>w.closed));
});

test('a portrait card and the mobile renderer share one authorized response scoped to its version',async t=>{
  const {workers}=preview(t,{saveData:true,type:'cellular'});
  const person={id:'fixture',image:'/api/community/portrait/fixture/v2-hoodie-%23c633ff'};
  const {signal}=new AbortController();
  let calls=0;
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    assert.equal(url,person.image);
    assert.equal(opts.cache,'no-store');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.credentials,'same-origin');
    calls++;
    return new Response(Uint8Array.of(7,8,9),{headers:{'Content-Type':'image/png'}});
  });
  const current=()=>true,art=participantArt(person,signal,current);
  assert.equal((await art).blob.type,'image/png');
  await fitParticipant({...person,id:'other'},signal,current,art);
  await fitParticipant({...person,image:person.image+'3'},signal,current,art);
  await fitParticipant(person,signal,()=>false,art);
  assert.equal(workers.length,0);
  const fitting=fitParticipant(person,signal,current,art);
  await tick();
  assert.equal(workers.length,1);
  assert.deepEqual([...workers[0].bytes],[7,8,9]);
  workers[0].message('ready');
  await fitting;
  assert.equal(calls,1);
});

test('no card artwork for expired sessions, denied access or non-portrait responses',async t=>{
  const peer={id:'user',image:'/api/community/portrait/user/v1'};
  const ctl=new AbortController();
  let current=true;
  const load=()=>participantArt(peer,ctl.signal,()=>current);
  const responses=[new Response('x',{status:404}),new Response('<svg/>',{headers:{'Content-Type':'image/svg+xml'}}),
    new Response('x',{headers:{'Content-Type':'image/png','Content-Length':'1500001'}})];
  t.mock.method(globalThis,'fetch',async ()=>{
    if(responses.length)return responses.shift();
    current=false;
    return new Response('x',{headers:{'Content-Type':'image/jpeg'}});
  });
  for(let i=0;i<4;i++)assert.equal(await load(),undefined);
  assert.equal(current,false);
});

test('peer artwork and local fitting stay bound to the original participant and version',async t=>{
  const {workers}=preview(t);
  const peer={id:'user',image:'/api/community/portrait/user/v1'};
  const {signal}=new AbortController();
  const current=()=>true;
  t.mock.method(globalThis,'fetch',async()=>new Response(Uint8Array.of(1,2,3),{headers:{'Content-Type':'image/png'}}));
  const stale=participantArt(peer,signal,current);
  peer.image='/api/community/portrait/user/v2';
  assert.equal(await stale,undefined);
  const fitting=fitParticipant(peer,signal,current);
  await tick();
  assert.equal(workers.length,1);
  const queued=fitParticipant(peer,signal,current);
  await tick();
  peer.image='/api/community/portrait/user/v3';
  workers[0].message('ready');
  assert.equal(await fitting,undefined);
  await tick();
  assert.equal(workers.length,1);
  assert.equal(await queued,undefined);
});

test('restoration reads only the unchanged saved 2D image and shares one read even without appearance fields',async()=>{
  const code=read('public/personalize.js');
  const inFlight=[],renders=[];
  const auth={user:{id:'owner'},epoch:1};
  const ctx={window:{ParallelAuth:auth},currentView:'world',state:{profile:{}},save(){},render:v=>renders.push(v),
    backend:{authenticated:true,user:{id:'owner'},avatar:{currentId:'avatar-a'}},
    api(...args){assert.deepEqual(args,['/api/avatar/current']);return new Promise(resolve=>inFlight.push(resolve));}};
  vm.runInNewContext(code.slice(code.indexOf('let restoringArtwork;'),code.indexOf('render(currentView);restoreGeneratedAvatar();')),ctx);
  for(const mime of ['webp','jpeg','png']){
    ctx.state.profile={};
    const saved='data:image/'+mime+';base64,AAAB';
    const one=ctx.restoreGeneratedAvatar(),two=ctx.restoreGeneratedAvatar();
    assert.equal(inFlight.length,1);
    inFlight.pop()({image:saved,avatarId:'avatar-a'});
    assert.equal(await one,saved);assert.equal(await two,saved);
    assert.equal(ctx.state.profile.animeAvatar,saved);
    assert.equal(await ctx.restoreGeneratedAvatar(),saved);
    assert.equal(inFlight.length,0);
  }
  assert.equal(renders.length,3);
  ctx.state.profile={};
  const late=ctx.restoreGeneratedAvatar();
  auth.epoch++;
  inFlight.pop()({image,avatarId:'avatar-old'});
  await late;
  assert.equal(ctx.state.profile.animeAvatar,undefined);
  auth.user=null;
  await ctx.restoreGeneratedAvatar();
  assert.equal(inFlight.length,0);
});
