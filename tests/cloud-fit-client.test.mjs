import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveObjectURL} from 'node:buffer';
import vm from 'node:vm';
import {modelPath,download,upload} from '../public/portrait3d/cloud-fit.js';
import {upgrade,readyOwner,fitParticipant,clear} from '../public/portrait3d/portrait.js';

const read=name=>readFileSync(new URL('../public/'+name,import.meta.url));
const glb=Uint8Array.from(read('portrait3d/cast/short.glb')).buffer;
const {face,skin}=JSON.parse(read('portrait3d/cast/short.json'));
const metadata={face,skin,pixel:{style:'sweep'}};
const fixture={...metadata,glb};
const subject={uid:'owner-fixture',epoch:7};
const owner={...subject,image:'data:image/webp;base64,AQID',isOwner:()=>true,
  cloud:()=>({cloud3d:true,cloud3dAvailable:true,cloud3dReady:false})};
const path=await modelPath(Uint8Array.of(1,2,3));
const ok=()=>true;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function response(data=glb){
  return new Response(new Blob([JSON.stringify(metadata)+'\n',data]),{headers:{'Content-Type':'application/octet-stream'}});
}
function fake(t,name,value){
  const previous=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{value,configurable:true});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else delete globalThis[name];});
}
function preview(t){
  const workers=[];
  fake(t,'document',{createElement:()=>({setAttribute(){},remove(){}})});
  fake(t,'Worker',class{
    constructor(){workers.push(this);}
    terminate(){}
    postMessage(){queueMicrotask(()=>this.onmessage({data:{...fixture,stage:'ready'}}));}
  });
  t.after(()=>clear());
  function open(source){
    const abort=new AbortController();
    return new Promise(resolve=>upgrade({dataset:{},append(){}},source,{},
      {abort,checked:true,replace:model=>resolve(model)},()=>!abort.signal.aborted));
  }
  return {workers,open};
}

test('model transfer uses a digest of original bytes, private binary body and authenticated sender',async t=>{
  assert.equal(path,'/api/avatar/model/039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81');
  let body;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,path);
    assert.equal(options.headers['X-Parallel-Subject'],subject.uid);
    assert.equal(options.headers['X-Parallel-Request'],'1');
    assert.equal(options.cache,'no-store');
    assert.equal(options.credentials,'same-origin');
    assert.equal(options.redirect,'error');
    if(options.method==='PUT'){body=options.body;return new Response(null,{status:201});}
    return new Response(body);
  });
  const {signal}=new AbortController();
  assert.ok(await upload(path,subject,signal,ok,fixture));
  assert.equal(body.type,'application/octet-stream');
  assert.deepEqual(await download(path,subject,signal,ok),fixture);
});
test('same-session peer requests coalesce, respect cancellation and never survive a completed scene',async t=>{
  const peer={id:'peer-fixture',image:'/api/community/portrait/peer-fixture/abc-coat-%23abcdef'};
  const session={...subject};
  fake(t,'ParallelV9',{cloudSession:()=>({...session})});
  let complete,calls=0;
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,peer.image.replace('/portrait/','/model/'));
    calls++;
    return new Promise(resolve=>complete=()=>resolve(response()));
  });
  const a=new AbortController(),b=new AbortController();
  const first=fitParticipant(peer,a.signal,ok),second=fitParticipant(peer,b.signal,ok);
  await tick();
  assert.equal(calls,1);
  a.abort();complete();
  assert.equal(await first,undefined);
  assert.deepEqual(await second,fixture);
  const later=fitParticipant(peer,b.signal,ok);
  await tick();
  assert.equal(calls,2);
  session.epoch++;
  complete();
  assert.equal(await later,undefined);
});
test('cloud owner hit skips fitting and subsequent memory hits require no transfers',async t=>{
  const {workers,open}=preview(t);
  const requests=t.mock.method(globalThis,'fetch',async()=>response());
  assert.deepEqual(await open(owner),fixture);
  assert.deepEqual(await readyOwner(owner,new AbortController().signal),fixture);
  assert.equal(requests.mock.callCount(),1);
  assert.equal(workers.length,0);
});
test('a peer cloud miss cannot start a local fit for a previous session',async t=>{
  const {workers}=preview(t);
  const peer={id:'peer-fixture',image:'/api/community/portrait/peer-fixture/abc'};
  const session={...subject};
  fake(t,'ParallelV9',{cloudSession:()=>({...session})});
  t.mock.method(globalThis,'fetch',async url=>{
    if(url===peer.image){
      session.epoch++;
      return new Response('fixture',{headers:{'Content-Type':'image/png'}});
    }
    return new Response(null,{status:404});
  });
  const fitted=await fitParticipant(peer,new AbortController().signal,ok);
  assert.equal(workers.length,0);
  assert.equal(fitted,undefined);
});
test('without local fitting support a cloud miss leaves the peer on the stock model',async t=>{
  fake(t,'Worker',undefined);
  fake(t,'ParallelV9',{cloudSession:()=>subject});
  const peer={id:'peer-fixture',image:'/api/community/portrait/peer-fixture/abc'};
  const requests=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:404}));
  assert.equal(await fitParticipant(peer,new AbortController().signal,ok),undefined);
  assert.equal(requests.mock.callCount(),1);
});
test('a cloud peer still renders in a scene without Worker or WebAssembly',async t=>{
  const {prepare}=await import('../public/portrait3d/scene-kit.js');
  const {Group}=await import('../public/vendor/three-r180.js');
  fake(t,'Worker',undefined);
  fake(t,'WebAssembly',undefined);
  fake(t,'ParallelV9',{cloudSession:()=>subject});
  fake(t,'self',{URL});
  fake(t,'createImageBitmap',async()=>({width:1024,height:1024}));
  const peer={id:'peer-fixture',image:'/api/community/portrait/peer-fixture/abc'};
  let calls=0;
  t.mock.method(globalThis,'fetch',async url=>{
    if(url instanceof URL)return new Response(readFileSync(url));
    if(url.startsWith('blob:'))return new Response(resolveObjectURL(url));
    assert.equal(url,peer.image.replace('/portrait/','/model/'));
    calls++;
    return response();
  });
  const abort=new AbortController(),matched=Promise.withResolvers();
  const scene=await prepare({remoteOnly:true,remote:peer,peerSession:ok,onMatch:matched.resolve},abort.signal);
  t.after(()=>{abort.abort();scene.dispose();});
  scene.add(new Group(),0,0);
  scene.personalize({dataset:{}},null,abort,ok);
  assert.equal(await matched.promise,true);
  assert.equal(calls,1);
});
test('cloud miss fits once, then concurrent views share one upload',async t=>{
  const {workers,open}=preview(t);
  const methods=[];
  t.mock.method(globalThis,'fetch',async(_,opts)=>{
    methods.push(opts.method||'GET');
    return new Response(null,{status:opts.method?204:404});
  });
  await Promise.all([open(owner),open(owner)]);
  await tick();
  assert.deepEqual(methods,['GET','PUT']);
  assert.equal(workers.length,1);
});
test('opt-out never transfers. Newly authorized owner can sync an existing local fit',async t=>{
  const {workers,open}=preview(t);
  const methods=[];
  const sent=new Promise(resolve=>t.mock.method(globalThis,'fetch',async(_,opts)=>{
    methods.push(opts.method);resolve();
    return new Response(null,{status:204});
  }));
  await open({...owner,cloud:()=>({cloud3dAvailable:true,cloud3d:false})});
  assert.deepEqual(methods,[]);
  await readyOwner(owner,new AbortController().signal);
  await sent;
  assert.deepEqual(methods,['PUT']);
  assert.equal(workers.length,1);
});
test('invalid data is never given to the renderer and a missing peer model falls back to the current portrait',async t=>{
  const {workers}=preview(t);
  const peer={id:'peer-fixture',image:'/api/community/portrait/peer-fixture/abc'};
  fake(t,'ParallelV9',{cloudSession:()=>subject});
  const {signal}=new AbortController();
  const results=[response(new Uint8Array(100)),new Response('html'),response(new Uint8Array(3_070_000)),
    new Response(null,{status:404}),new Response('sample',{headers:{'Content-Type':'image/png'}})];
  t.mock.method(globalThis,'fetch',async()=>results.shift());
  for(let i=0;i<3;++i)assert.equal(await download(path,subject,signal,ok),undefined);
  assert.ok(await fitParticipant(peer,signal,ok));
  assert.equal(workers.length,1);
  assert.equal(results.length,0);
});
test('cloud consent is independent, defaults to off and cannot switch owners mid-form',async()=>{
  let html='',calls=0;
  const auth={user:{id:'owner'},epoch:1};
  const context={
    window:{ParallelAuth:auth},backend:{authenticated:true,user:{id:'owner'},avatar:{cloud3dAvailable:true}},
    t:zh=>zh,safe:x=>x,owner:()=>auth.user.id,openModal:(_,body)=>{html=body;},
    api:async()=>{calls++;}
  };
  const source=read('safety.js').toString();
  vm.runInNewContext(source.slice(source.indexOf(' function modelButton('),source.indexOf(' async function settings(')),context);
  context.modelConsent();
  assert.match(html,/name="enabled"/);
  assert.doesNotMatch(html,/checked|name="images"/);
  context.backend.avatar={cloud3dAvailable:false,cloud3d:true};
  context.modelConsent();
  assert.match(html,/name="enabled" checked/);
  auth.epoch++;
  await assert.rejects(context.saveModelConsent({dataset:{owner:'owner',epoch:'1'}},{}),/账号已变更/);
  assert.equal(calls,0);
});
test('authorization errors cannot trigger uploads or a request to a different origin',async t=>{
  const {open,workers}=preview(t);
  const methods=[];
  t.mock.method(globalThis,'fetch',async(_,opts)=>{
    methods.push(opts.method||'GET');
    return new Response(null,{status:403});
  });
  const remote='https://invalid.example'+path;
  const {signal}=new AbortController();
  assert.equal(await upload(remote,subject,signal,ok,fixture),false);
  assert.equal(await download(remote,subject,signal,ok),undefined);
  await open(owner);
  await tick();
  assert.deepEqual(methods,['GET']);
  assert.equal(workers.length,1);
});
