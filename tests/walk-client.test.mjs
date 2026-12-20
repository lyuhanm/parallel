import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../public/walking.js';
import * as T from '../public/vendor/three-r180.js';
import {geo,inside,project,collision,garden,pathAngle,walkWorld,campusIndex,surroundings} from '../public/portrait3d/walk-world.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const {stream}=globalThis.ParallelWalking;
const exit={lat:37.42628,lng:-122.157795};
const control={version:5,position:exit,activityKey:'walk',place:'evgr'};

test('the walking radar refocuses the map before scrolling from both scene views',()=>{
  const source=readFileSync(new URL('../public/walking.js',import.meta.url),'utf8');
  const calls=[],noop=()=>{};
  class Element extends EventTarget{
    dataset={};style={};classList={add:noop,remove:noop};children=[];
    append(el){this.children.push(el);}
    closest(){return this;}
    querySelector(){return null;}
    getContext(){return {};}
    remove(){}
    setAttribute(){}
  }
  const ctx={
    window:new EventTarget(),document:{createElement:()=>new Element(),getElementById:id=>({
      scrollIntoView:()=>calls.push(id)
    })},
    ParallelPixelMap:{focusSelf:()=>calls.push('focus')},ParallelRandom:{EVGR:exit},
    backend:{user:{id:'owner'},life:{activity:{}}},lifeState:()=>({control}),lifeManual:()=>true,
    v9Me:()=>'owner',tr:zh=>zh,places:[],v9lang:'zh',closeModal:()=>calls.push('close')
  };
  vm.runInNewContext(source,ctx);
  for(const id of ['lifeScene','lifeModalScene']){
    const scene=Object.assign(new Element(),{id}),signals=new AbortController();
    ctx.ParallelWalking.options().controls(scene,{mini:noop},signals.signal);
    const radar=scene.children[0].children.find(node=>node.className==='walk-map');
    radar.dispatchEvent(new Event('click'));
    signals.abort();
    radar.dispatchEvent(new Event('click'));
  }
  assert.deepEqual(calls,['focus','campusMap','close','focus','campusMap']);
});

test('the door opens onto the actual EVGR path, never inside the EVGR footprint',()=>{
  const [x,z]=project(exit);
  const data=JSON.parse(readFileSync(new URL('../public/campus-pixel/campus.json',import.meta.url)));
  assert.ok(!data.shapes.some(([k,paths])=>k==='house'&&inside(x,z,paths)));
  let distance=Infinity;
  for(const [kind,paths] of data.shapes)if(kind==='path')for(const path of paths){
    for(let i=1;i<path.length;i++){
      const [a,b]=path[i-1],dx=path[i][0]-a,dz=path[i][1]-b;
      const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
      distance=Math.min(distance,Math.hypot(a+dx*t-x,b+dz*t-z));
    }
  }
  assert.ok(distance<1.35);
});
test('courtyards are walkable and obstacles respect their true shape',()=>{
  const ring=[[0,0],[0,10],[10,10],[10,0],[0,0]];
  const blocked=collision([{kind:'house',paths:[ring,ring.map(([x,z])=>[x/2+2,z/2+2])],x1:0,x2:10,z1:0,z2:10},
    {kind:'tree',x:20,z:28}]);
  assert.ok(blocked(1,1));assert.ok(blocked(20.1,28));
  assert.ok(!blocked(4,3));assert.ok(!blocked(-1,0));
});
test('an in-flight move never loses subsequent metres, then a door receives its own request',async()=>{
  let pos=exit,done,lease=true;
  const first=Promise.withResolvers();
  const sent=[],records=[];
  const q=stream({control,valid:()=>lease,paint:(v,t)=>records.push([v,t]),fail:assert.fail,
    send:async body=>{
      sent.push(body);
      if(sent.length===1)await new Promise(resolve=>{done=resolve;first.resolve();});
      if(!body.transition)pos=geo(pos,body.dx,body.dz);
      return {...control,position:pos,place:body.transition?'home':'evgr'};
    }});
  q.move(3,4);const drain=q.drain();await first.promise;
  q.move(1,-2);q.cross('home');q.move(9,9);
  assert.equal(sent.length,1);
  done();await drain;
  assert.deepEqual(sent,[{dx:3,dz:4,version:5},{dx:1,dz:-2,version:5},{transition:'home',version:5}]);
  const expect=geo(exit,4,2);
  assert.ok(Math.abs(expect.lat-pos.lat)+Math.abs(expect.lng-pos.lng)<1e-10);
  assert.equal(records.at(-1)[1],'home');lease=false;assert.ok(q.locked());
});
test('revoking a lease drops queued steps and stale responses',async()=>{
  let ok=true,finish;
  const first=Promise.withResolvers();
  const renders=[];
  const q=stream({control,valid:()=>ok,paint:v=>renders.push(v),fail:assert.fail,
    send:()=>new Promise(r=>{finish=r;first.resolve();})});
  q.move(1,0);const done=q.drain();await first.promise;ok=false;finish({...control,place:'home'});await done;
  assert.equal(renders.length,1);assert.equal(renders[0].place,'evgr');
});

test('a rejected request, invalid location or outdated version stops the queue and restores the last good location',async()=>{
  for(const response of [null,{...control,version:40},{...control,position:{lat:NaN,lng:0}}]){
    let attempts=0,recovered;
    const q=stream({control,valid:()=>true,paint:()=>{},fail:(e,last)=>{recovered=last;},
      send:async()=>{attempts++;if(!response)throw Error('offline');return response;}});
    q.move(3,0);await q.drain();q.cross('home');await q.drain();
    assert.equal(attempts,1);assert.equal(q.locked(),true);
    assert.deepEqual(recovered.position,control.position);
    assert.deepEqual(q.snapshot().position,control.position);
  }
});

test('reconnects and same-version polling cannot undo a pending or recently acknowledged step',async()=>{
  const q=stream({control,valid:()=>true,paint:()=>{},fail:assert.fail,
    send:async()=>({...control,position:geo(exit,7,0),movedAt:109})});
  q.move(7,0);
  assert.equal(q.newer({movedAt:108}),false);
  await q.drain();
  assert.equal(q.newer({movedAt:108}),false);
  assert.equal(q.newer({movedAt:109}),false);
  assert.equal(q.newer({movedAt:110}),true);
});

test('plantings leave room at crossings and camera faces down the approach path',()=>{
  const items=[{kind:'path',paths:[[[-55,0],[55,0]]]},{kind:'road',paths:[[[0,-30],[0,30]]]}];
  const plants=garden(items,0,0);
  assert.ok(plants.length>6);
  assert.ok(plants.every(p=>Math.abs(p.x)>5.4&&Math.abs(p.z)>2.28));
  assert.ok(Math.abs(pathAngle(items,0,0)-Math.PI/2)<.001);
});

test('the real EVGR walkway streams scenery past 30 m, without tunnelling on a turn into a wall',async t=>{
  const data=JSON.parse(readFileSync(new URL('../public/campus-pixel/campus.json',import.meta.url)));
  const calls=t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url.protocol,'file:');
    return {ok:true,json:async()=>data};
  });
  const noop=()=>{};
  const document={createElement:()=>{
    const canvas={};
    const brush=new Proxy({canvas,createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
    canvas.getContext=()=>brush;
    return canvas;
  }};
  globalThis.document=document;
  globalThis.Path2D=class{moveTo(){} lineTo(){}};
  t.after(()=>{delete globalThis.document;delete globalThis.Path2D;});
  const scenes=new T.Group(),life=new AbortController();
  const world=await walkWorld(T,scenes,exit,life.signal);
  const start=scenes.children[0].position.clone(),camera=new T.PerspectiveCamera();
  const along={x:Math.sin(world.angle),z:Math.cos(world.angle)};
  let pos={x:0,z:0};
  for(let i=1;i<=42;i++){
    pos=world.move(pos,along);
    assert.ok(Math.abs(Math.hypot(pos.x,pos.z)-i)<.01,'stuck at '+i);
    camera.position.set(pos.x-4,3,pos.z-4);world.view(camera);
    await Promise.resolve();
  }
  assert.ok(scenes.children[0].position.distanceTo(start)>20);
  assert.equal(calls.mock.callCount(),1);
  const towardsWall=world.move({x:0,z:0},{x:0,z:22});
  assert.ok(towardsWall.z>7&&towardsWall.z<16);
  assert.ok(collision([{kind:'lamp',x:0,z:0}])(.1,0));
  life.abort();
});

test('all public landmarks start on clear ground and provide a route out onto the map',async t=>{
  const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
  const places=json('../lib/catalog.json').places.filter(p=>p.id!=='home');
  const doors=json('../lib/walk-entries.json');
  const campus=campusIndex(json('../public/campus-pixel/campus.json'));
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url.protocol,'file:');
    return new Response(readFileSync(url));
  });
  for(const p of places){
    const entry=doors[p.id]||p;
    const [x,z]=project(entry),[mx,mz]=project(p);
    assert.ok(Math.hypot(x-mx,z-mz)<(p.id==='lake'?150:45),p.id+' too far from the pin');
    const items=await surroundings(campus,Math.round(x/24)*24,Math.round(z/24)*24);
    assert.ok(items.length,p.id+' has no local map data');
    const blocked=collision(items);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      assert.ok(!blocked(x+Math.cos(a)*.34,z+Math.sin(a)*.34),p.id+' starts against a wall');
    }
    const heading=pathAngle(items,x,z);
    for(let i=1;i<=15;i++){
      const dx=-Math.sin(heading)*i/5,dz=-Math.cos(heading)*i/5;
      assert.ok(!blocked(x+dx,z+dz),p.id+' faces an obstruction');
    }
  }
});
