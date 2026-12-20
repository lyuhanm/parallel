import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
import {floorAt} from '../public/portrait3d/scene-kit.js';
import {build,contactVertices,sizes} from './prop-fixture.mjs';
import '../public/scene-layout.js';
import '../public/environment.js';

// Measure every rendered shoe vertex in world space. The bevel can catch
// the corner of a rug before the flat part of the sole reaches its edge.
function gaps(actor,shoeStyle,height){
  const visit=contactVertices(actor,name=>name==='wear-'+shoeStyle);
  return ()=>{
    actor.updateMatrixWorld(true);
    let right=Infinity,left=Infinity;
    visit((point,bone)=>{
      const gap=point.y-height(point.x,point.z);
      if(bone.startsWith('Right'))right=Math.min(right,gap);
      else left=Math.min(left,gap);
    });
    return [right,left];
  };
}

test('floor height follows the preview, wood, rug, track and stage meshes, excluding decals and furniture',async t=>{
  const {world,h}=await build(t,'idle',[]);
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??(()=>{})});
  document.createElement=()=>({getContext:()=>ctx});
  h.sphere=(r,...args)=>h.mesh(new T.SphereGeometry(r,6,4),...args);
  for(const [environment,motion,x,z,y,marked] of [
    ['preview','idle',0,1,-.02],['kitchen','cook',0,1,-.02],
    ['room','idle',0,.67,.0305,true],['room','idle',-1.95,1.2,-.02],
    ['music-room','piano',0,1,-.01],['garden','jog',.5,1,.018,true],
    ['court','racket',0,1,.0475,true],
    ['party','party',0,1,.012],['party','party',2.6,3,-.02]
  ]){
    world.clear();
    const set=ParallelEnvironment.build(T,world,h,{environment,motion,preview:environment==='preview'});
    if(motion==='racket')ParallelActivityProps.build(T,world,h,[],{motion},set);
    h.box(2,.12,1,h.material('#bbbbbb'),x,1,z);
    const sample=floorAt(T,world);
    assert.ok(Math.abs(sample(x,z)-y)<1e-6,environment+' floor '+sample(x,z));
    if(marked){
      world.updateMatrixWorld(true);
      const ray=new T.Raycaster(new T.Vector3(x,.08,z),new T.Vector3(0,-1,0));
      const top=ray.intersectObjects(world.children,false).find(hit=>!hit.object.material.transparent);
      const offset=top.point.y-y;
      assert.ok(offset>.0003&&offset<.0011,environment+' marking height '+offset);
    }
  }
});

test('both shoes adapt to a raised rug during turns, steps and dance gestures',async t=>{
  const {world,h,actors}=await build(t,'walk',sizes);
  const wood=h.material('#b59375');
  h.box(8,.14,8,wood,0,-.09,0);
  h.box(2,.025,2,wood,0,.018,0);
  const sample=floorAt(T,world);
  const height=(x,z)=>Math.abs(x)<=1&&Math.abs(z)<=1?.0305:-.02;
  for(const [i,{actor}] of actors.entries()){
    const rig=actor.userData;
    rig.floorAt=sample;
    let time=0;
    for(const shoeStyle of ['sneakers','boots','flats']){
      rig.dress({proportion:sizes[i],shoeStyle});
      const measure=gaps(actor,shoeStyle,height);
      for(const motion of ['idle','walk','jog','dance']){
        rig.activityMotion=motion;
        const walking=motion==='walk'||motion==='jog';
        if(motion==='dance')rig.play('dance');
        let peak=0;
        for(let frame=0;frame<48;frame++){
          actor.position.z=-1.65+frame*.07;
          actor.rotation.y=.75*Math.sin(frame*.15);
          rig.animate(time,walking,motion,true);
          rig.gesture(time);
          time+=1/30;
          const pair=measure();
          const detail=[sizes[i],shoeStyle,motion,frame,...pair].join(' ');
          assert.ok(Math.abs(Math.min(...pair))<.0001,detail);
          if(!walking)assert.ok(Math.max(...pair)<.0001,detail);
          peak=Math.max(peak,...pair);
        }
        if(walking)assert.ok(peak>.06,motion+' lost its swing');
      }
    }
  }
});

test('seated soles follow the surface under each foot without lifting the pelvis off its seat',async t=>{
  const {world,h,actors}=await build(t,'idle',sizes);
  const mat=h.material('#bfa07b');
  h.box(8,.14,8,mat,0,-.09,0);
  h.box(2,.025,2,mat,1,.018,1);
  for(const [i,{actor}] of actors.entries()){
    const rig=actor.userData;
    rig.sit(.52);
    const pelvis=actor.position.y;
    rig.floorAt=floorAt(T,world);
    for(const shoeStyle of ['boots','flats','sneakers']){
      rig.dress({proportion:sizes[i],shoeStyle});
      rig.animate(.3,false,'study');
      const measure=gaps(actor,shoeStyle,x=>x>0?.0305:-.02);
      for(const gap of measure())assert.ok(Math.abs(gap)<.0001,sizes[i]+' '+shoeStyle+' '+gap);
      assert.equal(actor.position.y,pelvis);
    }
  }
});

test('moving a frozen pose over a rug updates both legs without replaying the animation',async t=>{
  const {actors:[{actor}]}=await build(t,'idle',['regular']);
  const rig=actor.userData;
  rig.floorAt=x=>x>0?.037:-.02;
  rig.animate(1,false,'idle');
  const measure=gaps(actor,'sneakers',rig.floorAt);
  const hand=rig.wrists[0].quaternion.clone();
  for(const x of [0,.6,0,-.6,0]){
    actor.position.x=x;
    actor.rotation.y+=Math.PI;
    rig.placeFeet();
    assert.ok(measure().every(y=>Math.abs(y)<1e-5));
    assert.ok(rig.wrists[0].quaternion.equals(hand));
  }
});

test('a raised knee stays behind the skirt when standing or stepping across two floor levels',async t=>{
  const {actors:[{actor}]}=await build(t,'walk',['petite']);
  const rig=actor.userData,ray=new T.Raycaster();
  rig.floorAt=x=>x>0?.0305:-.02;
  rig.dress({bottom:'skirt',proportion:'petite'});
  const skirt=actor.getObjectByName('wear-skirt'),first=skirt.geometry.userData.skirtStart;
  const scale=rig.bodyRatio*1.55;
  for(let frame=0;frame<32;frame++){
    if(frame)actor.position.z+=.07;
    rig.animate(frame/30,frame>0,'walk');
    actor.updateMatrixWorld(true);
    for(const [x,y] of [[.12,.55],[.088,.66]]){
      ray.set(new T.Vector3(x*scale,actor.position.y+y*scale,actor.position.z+1),new T.Vector3(0,0,-1));
      const hits=ray.intersectObject(skirt,false);
      assert.ok(hits.some(hit=>hit.face.a<first),'ray missed the thigh');
      assert.ok(hits[0].face.a>=first,'leg broke through skirt at frame '+frame);
    }
  }
});
