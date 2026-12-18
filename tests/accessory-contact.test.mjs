import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveObjectURL} from 'node:buffer';
import * as T from '../public/vendor/three-r180.js';
import {instantiate} from '../public/portrait3d/scene-kit.js';
import {createActor} from '../public/portrait3d/actor.js';
import '../public/activity-props.js';

const read=file=>readFileSync(new URL('../public/portrait3d/'+file,import.meta.url));
const kit=JSON.parse(read('garments.json'));
const cast={...JSON.parse(read('cast/long-glasses.json')),glb:read('cast/long-glasses.glb').buffer};

async function scene(t,motion,count=1){
  // Use the real skin weights, wardrobe and grip transforms, without a WebGL context.
  const ctx=new Proxy({},{get:()=>()=>{}});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  globalThis.self={URL};
  globalThis.createImageBitmap=async()=>({width:1024,height:1024});
  t.after(()=>{delete globalThis.document;delete globalThis.self;delete globalThis.createImageBitmap;});
  t.mock.method(globalThis,'fetch',async url=>new Response(resolveObjectURL(url)));
  const world=new T.Group(),actors=[];
  const wardrobe={proportion:'tall',top:'hoodie',bottom:'skirt'};
  for(let i=0;i<count;i++){
    const model=await instantiate(cast,kit,wardrobe,new AbortController().signal);
    const actor=createActor(world,{wardrobe},(i-.5)*1.26,1,model);
    actors.push({actor});
    t.after(()=>actor.userData.dispose());
  }
  function mesh(g,m,x,y,z,parent=world){
    const part=new T.Mesh(g,m);
    part.position.set(x,y,z);parent.add(part);return part;
  }
  const helpers={mesh,material:color=>new T.MeshStandardMaterial({color}),
    box:(w,h,d,...args)=>mesh(new T.BoxGeometry(w,h,d),...args),
    cylinder:(a,b,h,...args)=>mesh(new T.CylinderGeometry(a,b,h),...args),
    roundedBox:(w,h,d,...args)=>{
      // Conservative bounding box of the scene's bevelled extrusion.
      const bevel=Math.min(.045,w/5,h/3,d/5);
      return mesh(new T.BoxGeometry(w+bevel,h+bevel,d),...args);
    }};
  const props=ParallelActivityProps.build(T,world,helpers,actors,{motion},{});
  const update=time=>{
    actors.forEach(({actor},i)=>actor.userData.animate(time+i*.47,motion==='jog','hobby',true));
    props.update(time);
    actors.forEach(({actor},i)=>actor.userData.gesture(time+i*.47));
    world.updateMatrixWorld(true);
  };
  return {actors,update};
}

function visibleSkin(actor){
  const meshes=[];
  actor.traverseVisible(mesh=>{
    if(mesh.isSkinnedMesh)meshes.push({mesh,vertices:new Set(mesh.geometry.index.array)});
  });
  return meshes;
}

// Signed clearance in the coordinates of an animated object. Include the bag
// handle and racket rim in the contact check, not only the solid held object.
function clearance(part){
  const inverse=part.matrixWorld.clone().invert(),point=new T.Vector3();
  const {width,height,depth,radiusTop,radiusBottom,radius,tube}=part.geometry.parameters;
  return p=>{
    const {x,y,z}=point.copy(p).applyMatrix4(inverse);
    if(tube)return Math.hypot(Math.hypot(x,y)-radius,z)-tube;
    if(radiusTop){
      const r=radiusBottom+(.5+y/height)*(radiusTop-radiusBottom);
      return Math.max(Math.abs(y)-height/2,Math.hypot(x,z)-r);
    }
    return Math.max(Math.abs(x)-width/2,Math.abs(y)-height/2,Math.abs(z)-depth/2);
  };
}

for(const motion of ['photo','browse','tidy','shop','party','racket']){
  test(motion+' keeps palm contact and clears sleeves and skirts on turns and outfit changes',async t=>{
    const {actors,update}=await scene(t,motion),actor=actors[0].actor,rig=actor.userData;
    const twoHanded=['photo','browse','tidy'].includes(motion);
    const prop=rig.tools[0],point=new T.Vector3();
    const parts=prop.children.slice(0,['shop','racket'].includes(motion)?2:1);
    for(const [proportion,turn] of [['tall',-.46],['petite',.46],['regular',0]]){
      actor.rotation.y=turn;
      rig.dress({proportion,top:'hoodie',bottom:'skirt'});
      const skin=visibleSkin(actor);
      for(const time of [0,.5,1.35,2.48,3.88,5.27,5.53,6.17,7.2]){
        if(time===5.27)rig.play('wave');
        update(time);
        if(motion==='shop'||motion==='party'){
          const up=new T.Vector3(0,1,0).transformDirection(prop.matrixWorld);
          assert.ok(up.y>.999,'The bag or cup tipped over during the gesture');
        }
        if(motion==='photo'){
          const lens=new T.Vector3(0,0,1).transformDirection(prop.matrixWorld);
          assert.ok(lens.dot(actor.getWorldDirection(new T.Vector3()))>.96);
        }
        const distances=parts.map(clearance);
        const gap={LeftHand:Infinity,RightHand:Infinity,other:Infinity};
        for(const {mesh,vertices} of skin){
          const indices=mesh.geometry.attributes.skinIndex;
          for(const i of vertices){
            const bone=mesh.skeleton.bones[indices.getX(i)].name;
            const group=bone.endsWith('Hand')?bone:'other';
            mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
            for(const distance of distances)gap[group]=Math.min(gap[group],distance(point));
          }
        }
        const detail=[motion,proportion,time,JSON.stringify(gap)].join(' ');
        assert.ok(gap.other>.003,detail);
        assert.ok(Math.abs(gap.LeftHand)<.004,detail);
        if(twoHanded)assert.ok(Math.abs(gap.RightHand)<.004,detail);
        else assert.ok(gap.RightHand>.01,detail);
      }
    }
  });
}

for(const motion of ['jog','stretch','dance']){
  test(motion+' keeps both performers within their lanes for an entire swing',async t=>{
    const {actors,update}=await scene(t,motion,2);
    const point=new T.Vector3();
    const arms=actors.map(({actor})=>visibleSkin(actor).map(({mesh,vertices})=>({
      mesh,vertices:[...vertices].filter(i=>/Arm$|Hand$/.test(mesh.skeleton.bones[mesh.geometry.attributes.skinIndex.getX(i)].name))
    })));
    for(let n=0;n<36;n++){
      update(n*.197);
      for(const [index,{actor}] of actors.entries()){
        for(const {mesh,vertices} of arms[index]){
          for(const i of vertices){
            mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
            assert.ok(Math.abs(point.x-actor.position.x)<.62);
          }
        }
      }
    }
  });
}
