import test from 'node:test';
import assert from 'node:assert/strict';
import {mount,ll,metres} from '../public/campus-pixel/map.js?gesture-tests';
import {ground} from '../public/campus-pixel/terrain.js';

const noop=()=>{};
const start={...ll([0,0]),z:.47};
const near=(n,target)=>assert.ok(Math.abs(n-target)<1e-7,`${n} != ${target}`);

// Mount the real event handlers on a 400 × 600 board without loading tiles.
class NodeStub {
  clientWidth=400;clientHeight=600;isConnected=true;
  children=[];events={};dataset={};classList={add:noop,remove:noop,toggle:noop};
  append(child){this.children.push(child);}
  getContext(){return {};}
  getBoundingClientRect(){return {left:0,top:0};}
  closest(){return null;}
  querySelector(){return null;}
  querySelectorAll(){return [];}
  setPointerCapture(){}
  setAttribute(){}
  addEventListener(type,fn){this.events[type]=fn;}
  fire(type,fields){this.events[type]({type,target:this,button:0,preventDefault:noop,...fields});}
}

async function fixture(t){
  const controller=new AbortController(),box=new NodeStub(),exits=[];
  const mocks={
    window:new NodeStub(),document:Object.assign(new NodeStub(),{createElement:()=>new NodeStub()}),
    ResizeObserver:class{observe(){} disconnect(){}},matchMedia:()=>new NodeStub(),
    devicePixelRatio:1,requestAnimationFrame:()=>1,cancelAnimationFrame:noop,
    fetch:async()=>({ok:true,json:()=>({shapes:[],trees:[]})})
  };
  const saved=Object.getOwnPropertyDescriptors(globalThis);
  t.after(()=>{
    controller.abort();
    for(const key in mocks)if(saved[key])Object.defineProperty(globalThis,key,saved[key]);else delete globalThis[key];
  });
  Object.assign(globalThis,mocks);
  const map=await mount(box,{signal:controller.signal,places:[],initial:start,display:{flat:false},
    text:zh=>zh,onCamera:noop,onZoomOut:camera=>exits.push(camera)});
  const board=box.children.find(el=>el.className==='pixel-board');
  const touch=(type,id,x)=>(type==='down'||type==='move'?board:window).fire(
    type==='lostpointercapture'?type:'pointer'+type,{pointerType:'touch',pointerId:id,clientX:x,clientY:300});
  return {map,board,exits,touch};
}

test('a pinch hands off the full zoom only after the last finger lifts',async t=>{
  const {touch,exits}=await fixture(t);
  touch('down',1,100);touch('down',2,300);
  touch('move',1,150);touch('move',2,250);touch('up',2,250);
  assert.equal(exits.length,0);
  touch('up',1,150);
  assert.equal(exits.length,1);
  near(exits[0].z,start.z/2);near(exits[0].lat,start.lat);near(exits[0].lng,start.lng);
});

test('reversing a pinch, cancelling, losing capture and panning keep the campus',async t=>{
  const {map,touch,exits}=await fixture(t);
  for(const end of ['up','cancel','lostpointercapture']){
    map.focus(start);
    touch('down',1,100);touch('down',2,300);
    touch('move',1,150);touch('move',2,250);
    if(end==='up'){touch('move',1,100);touch('move',2,300);}
    touch(end,2,300);touch('up',1,100);
  }
  touch('down',1,100);touch('move',1,280);touch('up',1,280);
  map.overview();map.fit([start]);
  assert.equal(exits.length,0);
});

test('button and keyboard zoom out, and wheel preserves the off-centre anchor',async t=>{
  const {map,board,exits}=await fixture(t);
  map.zoom(1/1.3);board.fire('keydown',{key:'-'});
  board.fire('wheel',{clientX:240,clientY:200,deltaY:120});
  assert.equal(exits.length,3);
  near(exits[0].z,start.z/1.3);near(exits[1].z,start.z/1.3);
  const [x,y]=metres(exits[2]),[u,v]=ground([40/start.z,-100/start.z],false);
  near((u-x)*exits[2].z,40);near((v-y)*exits[2].z,-100);
});

test('line and page wheel units match the pixel wheel while the campus is mounted',async t=>{
  const {board,exits}=await fixture(t);
  for(const [deltaMode,deltaY] of [[0,48],[1,3],[2,.08]]){
    board.fire('wheel',{clientX:200,clientY:300,deltaMode,deltaY});
  }
  assert.equal(exits.length,3);
  for(const camera of exits)near(camera.z,start.z*Math.exp(-48*.003));
});
