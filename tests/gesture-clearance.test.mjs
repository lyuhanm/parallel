import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
import {collision} from '../public/portrait3d/walk-world.js';
import {build,contactVertices,sizes} from './prop-fixture.mjs';
import '../public/scene-layout.js';
import '../public/environment.js';

const L=globalThis.ParallelSceneLayout;

test('the sweep uses diagonal walls, courtyard boundaries and posts, while permitting escape from an overlapping spawn',()=>{
  const wall={kind:'house',x1:0,x2:10,z1:0,z2:10,paths:[[[0,0],[10,10],[10,0],[0,0]]]};
  const lamp={kind:'lamp',x:0,z:8};
  const blocked=collision([wall,lamp]);
  const r=L.WALK_RADIUS;
  assert.equal(blocked(3,3.85),undefined);
  assert.equal(blocked(3,3.85,r),wall);
  assert.ok(Math.abs(blocked.clearance(3,3.85)-.85/Math.SQRT2)<1e-7);
  assert.equal(blocked(3,3.85,r,3,3.8),undefined);
  assert.equal(blocked(3,3.8,r,3,3.85),wall);
  assert.equal(blocked(3,3.02,r,3,2.99),undefined);
  assert.equal(blocked(3,2.99,r,3,3.02),wall);
  assert.equal(blocked(.8,8,r),lamp);
  assert.equal(blocked(1,8,r),undefined);
  const yard=collision([{...wall,paths:[[[0,0],[0,10],[10,10],[10,0]],[[2,2],[8,2],[8,8],[2,8]]]}]);
  assert.equal(yard(4,4,r),undefined);
  assert.ok(yard(2.5,4,r));
});

test('the EVGR shelf lip, handles and pots stop a sleeve but the doorway remains reachable',async t=>{
  const {world,h}=await build(t,'idle',[]);
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??(()=>{})});
  document.createElement=()=>({getContext:()=>ctx});
  const objects=[];
  h.solid=(x,z,width,depth)=>objects.push({x,z,width,depth});
  h.sphere=(r,...args)=>h.mesh(new T.SphereGeometry(r,6,4),...args);
  ParallelEnvironment.build(T,world,h,{environment:'room',manual:true,position:{},
    roomDecor:[{object:'plant',x:2,z:2}]});
  const {bounds,standing}=L.ROOM,r=L.WALK_RADIUS;
  const stop=(x,z,dz)=>L.move({x,z},{x:0,z:dz},objects,r,bounds);
  for(const [x,z,front] of [[-4.25,-1,-2.961],[2.9,.6,-.8035],[2,3.6,2.528]]){
    const end=stop(x,z,-3);
    assert.ok(end.z>=front+r-.001&&end.z<front+r+.07,'obstacle '+x+' stopped at '+end.z);
    assert.ok(L.clearance(end,objects,bounds)>=r-.001);
  }
  const door=stop(standing.x,standing.z,-6);
  assert.ok(door.z< -3.32&&door.z>=-4.24+r-.001);
});

const arms=actor=>contactVertices(actor,(_,bone)=>/Arm$|Hand$/.test(bone));
test('near furniture both palms still rise, and sleeves stay inside the free space while stepping and turning',async t=>{
  const {world,actors:[{actor}]}=await build(t,'idle',['regular']);
  const rig=actor.userData,head=new T.Vector3();
  let time=0,space;
  rig.gestureClearance=()=>space;
  for(const proportion of sizes){
    rig.dress({proportion,top:'hoodie',bottom:'skirt'});
    const sample=arms(actor);
    for(const gesture of ['cheer','wave','dance']){
      for(const gap of [L.WALK_RADIUS,1.1,1.5]){
        space=gap;
        rig.play(gesture);
        let extent=0,handsHigh=0,closest=Infinity,previous;
        for(let i=0;i<=60;i++,time+=.04){
          actor.position.z+=.076;
          actor.rotation.y=.14*i;
          rig.animate(time,true,'idle');
          world.updateMatrixWorld(true);
          rig.head.getWorldPosition(head);
          const raised=new Set();
          sample((p,bone)=>{
            extent=Math.max(extent,Math.hypot(p.x-actor.position.x,p.z-actor.position.z));
            if(!bone.endsWith('Hand'))return;
            closest=Math.min(closest,head.distanceTo(p));
            if(p.y>rig.shoulder+.15)raised.add(bone);
          });
          handsHigh=Math.max(handsHigh,raised.size);
          if(gesture==='dance'){
            const palm=actor.worldToLocal(rig.hands[0].getWorldPosition(new T.Vector3()));
            if(previous)assert.ok(palm.distanceTo(previous)<.26,'abrupt change during dance at '+i);
            previous=palm;
          }
        }
        const label=proportion+' '+gesture+' '+space;
        assert.ok(extent<space,label+' reached '+extent);
        assert.ok(closest>.24,label+' too near face '+closest);
        if(gesture!=='dance')assert.equal(handsHigh,gesture==='wave'?1:2,label);
        if(space===1.5&&gesture==='cheer')assert.ok(extent>rig.bodyRatio*.96,label+' open cheer too narrow');
      }
    }
  }
});

test('tall jogging partners leave a clear gap when cheering or waving through a turn',async t=>{
  const {world,actors,h}=await build(t,'idle',['tall','tall']);
  const props=ParallelActivityProps.build(T,world,h,actors,{motion:'jog'},{});
  const samples=actors.map(({actor},i)=>{
    const slot=L.pathSlot(i,2);
    actor.position.set(slot.x,0,slot.z);
    actor.userData.dress({proportion:'tall',top:'hoodie'});
    actor.userData.closeGroup=true;
    return arms(actor);
  });
  let min=Infinity,time=0,reach=0;
  for(const gesture of ['wave','cheer'])for(const angle of [0,Math.PI*.875,Math.PI*1.125,Math.PI*1.5]){
    for(const {actor} of actors)actor.userData.play(gesture);
    for(let frame=0;frame<=58;frame++,time+=.04){
      for(const [i,{actor}] of actors.entries()){
        actor.rotation.y=angle;
        actor.userData.animate(time+i*.47,true,'sport',true);
      }
      // Jogging bends the elbow after the base stride and before gestures.
      props.update(time);
      for(const [i,{actor}] of actors.entries())actor.userData.gesture(time+i*.47);
      world.updateMatrixWorld(true);
      let left=-Infinity,right=Infinity;
      samples.forEach((sample,i)=>{
        const center=actors[i].actor.position;
        sample(p=>{
          reach=Math.max(reach,Math.hypot(p.x-center.x,p.z-center.z));
          if(i===0)left=Math.max(p.x,left);
          else right=Math.min(p.x,right);
        });
      });
      min=Math.min(min,right-left);
    }
  }
  assert.ok(min>.025,'sleeve gap '+min);
  assert.ok(reach<L.JOG_RADIUS,'jog reaches beyond the buffer '+reach);
  const p=actors[0].actor.position;
  const pole=[{x:p.x,z:p.z+L.JOG_RADIUS+.1,width:.18,depth:.18}];
  assert.equal(L.groupStep(actors,{x:0,z:.03},pole,undefined,L.JOG_RADIUS).z,0);
});

test('a left-handed greeting preserves the working hand, including the finger animation in the shader',async t=>{
  const {actors:[{actor}]}=await build(t,'idle',['regular']);
  const rig=actor.userData;
  const shader={...T.ShaderLib.standard,uniforms:{}};
  actor.getObjectByName('Body').material.onBeforeCompile(shader);
  const palm=shader.uniforms.palmOrigin.value;
  for(const motion of ['idle','write','puzzle','sing','basketball']){
    rig.activityMotion=motion;
    rig.play('wave');
    rig.animate(0,false,'idle');
    rig.animate(.78,false,'idle');
    const busy=motion!=='idle';
    assert.equal(palm.w,busy?0:1,motion);
    const raised=rig.hands[busy?1:0].getWorldPosition(new T.Vector3());
    assert.ok(raised.y>rig.shoulder,motion+' lost its greeting');
  }
});
