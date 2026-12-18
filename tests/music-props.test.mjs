import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveObjectURL} from 'node:buffer';
import * as T from '../public/vendor/three-r180.js';
import {instantiate} from '../public/portrait3d/scene-kit.js';
import {createActor} from '../public/portrait3d/actor.js';
import '../public/activity-props.js';

const read=file=>readFileSync(new URL('../public/portrait3d/'+file,import.meta.url));
const pos=node=>node.getWorldPosition(new T.Vector3());
async function build(t,motion,proportions){
  // Keep the actual fitted-avatar rig and IK. Only the browser's texture
  // rasterisation and decoding need a stand-in in the node test process.
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  globalThis.self={URL};
  globalThis.createImageBitmap=async()=>({width:1024,height:1024});
  t.after(()=>{delete globalThis.self;delete globalThis.createImageBitmap;delete globalThis.document;});
  t.mock.method(globalThis,'fetch',async url=>new Response(resolveObjectURL(url)));
  const world=new T.Group(),actors=[],kit=JSON.parse(read('garments.json'));
  for(const proportion of proportions){
    const wardrobe={proportion};
    const model=await instantiate({...JSON.parse(read('cast/bob.json')),glb:read('cast/bob.glb').buffer},
      kit,wardrobe,new AbortController().signal);
    const actor=createActor(world,{wardrobe},0,1,model);
    actors.push({actor});
    t.after(()=>actor.userData.dispose());
  }
  function mesh(g,m,x,y,z,p=world){
    const part=new T.Mesh(g,m);part.position.set(x,y,z);p.add(part);return part;
  }
  const box=(w,h,d,...tail)=>mesh(new T.BoxGeometry(w,h,d),...tail);
  const h={mesh,box,roundedBox:box,solid(){},chair(){},material:color=>new T.MeshStandardMaterial({color}),
    cylinder:(a,b,h,...tail)=>mesh(new T.CylinderGeometry(a,b,h),...tail)};
  const props=ParallelActivityProps.build(T,world,h,actors,{motion},{});
  const update=time=>{
    for(const {actor} of actors)actor.userData.animate(time,false,'hobby',true);
    props.update(time);
  };
  return {world,actors,update};
}

test('pianists share a keyboard in pairs, with separate seats and contact at moving keys',async t=>{
  const {world,actors,update}=await build(t,'piano',['petite','tall','regular']);
  const pianos=world.children.filter(node=>node.userData.activityProp==='grand-piano');
  assert.equal(pianos.length,2);
  assert.ok(pos(pianos[1]).x-pos(pianos[0]).x>2.2);
  const keys=pianos[0].getObjectByName('white-keys');
  assert.equal(keys.count,52);
  const hit=new Set();
  // A first rAF timestamp can predate the scene initialisation slightly.
  update(-.01);
  for(let step=0;step<16;step++){
    update((step+.16)/3.25);
    const depressed=[];
    for(let j=0;j<keys.count;j++){
      const m=new T.Matrix4();keys.getMatrixAt(j,m);
      if(m.elements[13]<1.045){
        hit.add(j);depressed.push(keys.localToWorld(new T.Vector3().setFromMatrixPosition(m)));
      }
    }
    assert.equal(depressed.length,4);
    for(const {actor} of actors.slice(0,2)){
      const rig=actor.userData;
      assert.ok(rig.seated);
      for(const hand of rig.hands){
        const p=pos(hand);
        assert.ok(depressed.some(k=>Math.abs(p.x-k.x)<.035&&p.distanceTo(k)<.16));
      }
    }
  }
  assert.ok(hit.size>12);
});

test('brush tip stays on the framed landscape throughout a stroke',async t=>{
  const {world,actors,update}=await build(t,'paint',['petite']);
  const stand=world.children.find(node=>node.userData.activityProp==='easel');
  const brush=actors[0].actor.userData.tools.find(node=>node.userData.activityProp==='paint-brush');
  const points=[];
  for(let frame=0;frame<24;frame++){
    update(frame/12);
    const p=stand.worldToLocal(brush.localToWorld(new T.Vector3(0,.291,0)));
    assert.ok(Math.abs(p.z)<.006&&Math.abs(p.x)<.43&&p.y>1.19&&p.y<2.24);
    points.push(p.x);
  }
  assert.ok(Math.max(...points)-Math.min(...points)>.10);
});

for(const [motion,name] of [['bake','whisk'],['cook','mixing-spoon']]){
  test(motion+' keeps the utensil inside the vessel for the whole stirring arc',async t=>{
    const {actors,update}=await build(t,motion,['tall']);
    const tool=actors[0].actor.userData.tools.find(n=>n.userData.activityProp===name);
    const points=[];
    for(let n=0;n<30;n++){
      update(n/10);
      const p=tool.localToWorld(new T.Vector3(0,-.293,0));
      assert.ok(Math.abs(p.y-1.204)<.001&&Math.hypot(p.x,p.z-1.6)<.12);
      points.push(p.x);
    }
    assert.ok(Math.max(...points)-Math.min(...points)>.14);
  });
}

test('pottery keeps the seated knees clear of the wheel and moves the palms along the vase',async t=>{
  const {actors,update}=await build(t,'pottery',['regular']);
  const rig=actors[0].actor.userData;
  const heights=[];
  for(let i=0;i<36;i++){
    update(i/9);
    for(const knee of rig.knees){
      const p=pos(knee);
      assert.ok(Math.hypot(p.x,p.z-1.716)>.49);
    }
    for(const hand of rig.hands){
      const p=pos(hand);
      const r=Math.hypot(p.x,p.z-1.716);
      assert.ok(r>.10&&r<.21);
      heights.push(p.y);
    }
  }
  assert.ok(Math.max(...heights)-Math.min(...heights)>.12);
});
