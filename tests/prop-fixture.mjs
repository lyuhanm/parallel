import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveObjectURL} from 'node:buffer';
import * as T from '../public/vendor/three-r180.js';
import {instantiate} from '../public/portrait3d/scene-kit.js';
import {createActor} from '../public/portrait3d/actor.js';
import '../public/activity-props.js';

const read=file=>readFileSync(new URL('../public/portrait3d/'+file,import.meta.url));
export async function build(t,motion,proportions){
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
  return {world,actors,update,h,props};
}

// Probe only rendered vertices. The base GLB also contains hidden limbs
// replaced by garments, and testing wrist joints alone misses the fingertips.
export function contactVertices(actor,accept){
  const points=[],point=new T.Vector3();
  actor.traverseVisible(part=>{
    if(!part.isSkinnedMesh)return;
    const bones=part.skeleton.bones,skin=part.geometry.attributes.skinIndex;
    for(const i of new Set(part.geometry.index.array)){
      const bone=bones[skin.getX(i)].name;
      if(accept(part.name,bone))points.push([part,i,bone]);
    }
  });
  assert.ok(points.length);
  return visit=>{
    for(const [part,i,bone] of points)visit(part.getVertexPosition(i,point).applyMatrix4(part.matrixWorld),bone);
  };
}
export const sizes=['petite','regular','tall'];
