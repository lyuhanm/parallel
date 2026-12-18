import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readTabFit,storeTabFit,forgetTabFit} from '../public/portrait3d/tab-fit.js';
import {readyOwner,clear} from '../public/portrait3d/portrait.js';

const source={uid:'fixture-only',image:'data:image/webp;base64,AAAB',epoch:1,isOwner:()=>true};
const model={face:{eye:.41,gap:.17},skin:'#fadbc6',pixel:{style:'waves'},glb:new ArrayBuffer(360)};
const head=new DataView(model.glb);
head.setUint32(0,0x46546c67,true);
head.setUint32(8,model.glb.byteLength,true);
function sandbox(t){
  const previous=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  const rows=new Map();
  const storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:storage});
  t.after(()=>{
    clear();
    if(previous)Object.defineProperty(globalThis,'sessionStorage',previous);
    else delete globalThis.sessionStorage;
  });
  return {rows,storage};
}
const write=()=>storeTabFit(source,model,()=>true);
test('a signed-in reload recovers a single encrypted model before the first frame, logout clears it',async t=>{
  const {rows}=sandbox(t);
  await write();
  assert.equal(rows.size,1);
  assert.doesNotMatch([...rows.values()][0],/fixture-only|image\/webp|waves|fadbc6/);
  clear({restoreOnBoot:true});
  const ctl=new AbortController();
  const restored=await readyOwner({...source,epoch:8},ctl.signal);
  assert.deepEqual(restored,model);
  assert.notEqual(restored.glb,model.glb);
  ctl.abort();clear();
  assert.equal(rows.size,0);
  assert.equal(await readyOwner(source,new AbortController().signal),undefined);
});
test('no reuse across image or user changes, permission loss, expiry, cancellation and corruption',async t=>{
  const {rows}=sandbox(t);
  for(const change of [{uid:'different'},{image:'data:image/webp;base64,BAUG'}]){
    await write();
    assert.equal(await readTabFit({...source,...change}),undefined);
    assert.equal(rows.size,0);
  }
  await write();
  assert.equal(await readTabFit({...source,isOwner:()=>false}),undefined);
  const k=[...rows.keys()][0];
  rows.set(k,rows.get(k).slice(0,-16)+'1234');
  assert.equal(await readTabFit(source),undefined);
  assert.equal(rows.size,0);
  await write();
  const later=Date.now()+7200001;
  t.mock.method(Date,'now',()=>later);
  assert.equal(await readTabFit(source),undefined);
  assert.equal(rows.size,0);
  let live=true;
  const late=storeTabFit(source,model,()=>live);
  live=false;await late;
  assert.equal(rows.size,0);
  await write();
  const read=readTabFit(source);forgetTabFit();
  assert.equal(await read,undefined);
});
test('privacy settings and quota failures leave local fitting available',async t=>{
  const {storage,rows}=sandbox(t);
  storage.setItem=()=>{throw new Error('quota');};
  storage.getItem=()=>{throw new Error('storage disabled');};
  await write();
  assert.equal(await readTabFit(source),undefined);
  assert.equal(rows.size,0);
});
