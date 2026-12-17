import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {upgrade,clear} from '../public/portrait3d/portrait.js';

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

test('mobile and data-saving connections wait for a click, invalid input never reaches the worker',async t=>{
  const {workers,open}=preview(t,{saveData:true});
  const invalid=open({...profile,image:'https://example.invalid/photo'});
  await invalid.button.onclick();
  assert.match(invalid.button.textContent,/Retry/);
  const a=open();
  assert.match(a.button.textContent,/30 MB/);
  assert.equal(workers.length,0);
  const pending=a.button.onclick();
  assert.equal(workers.length,1);
  clear();
  await pending;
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
  assert.doesNotMatch(read('public/sw.js'),/portrait3d/);
  const {version,sha256}=JSON.parse(read('scripts/portrait-runtime.json'));
  assert.ok(Object.values(sha256).every(value=>/^[a-f0-9]{64}$/.test(value)));
  const worker=read('public/portrait3d/fit-worker.js');
  assert.ok(worker.includes('./runtime/'+version+'/pyodide.mjs'));
  assert.doesNotMatch(worker,/https?:|\/api\/|indexedDB|localStorage/);
  const routes=JSON.parse(read('vercel.json')).headers.filter(r=>r.source.includes('portrait3d'));
  assert.deepEqual(routes.map(r=>r.source),['/portrait3d/runtime/'+version+'/(.*)']);
});
