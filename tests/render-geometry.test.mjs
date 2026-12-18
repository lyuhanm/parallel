import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
await import('./reference-rig/hair-surface.js');
await import('./reference-rig/avatar-model.js');
const modelBytes=readFileSync(new URL('./reference-rig/parallel-avatar-v2.glb',import.meta.url));await ParallelAvatarModel.prepare(modelBytes.buffer.slice(modelBytes.byteOffset,modelBytes.byteOffset+modelBytes.byteLength));
await import('./reference-rig/character.js');
await import('./reference-rig/face-surface.js');
await import('../public/expression.js');

function canvas(){const gradient={addColorStop(){}};const ctx=new Proxy({createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},{get:(o,k)=>k in o?o[k]:()=>{}});return {width:0,height:0,getContext:()=>ctx};}
function withCanvas(fn){const previous=globalThis.document;globalThis.document={createElement:canvas};try{return fn();}finally{globalThis.document=previous;}}
function dispose(root){const textures=new Set(),materials=new Set();root.traverse(n=>{n.geometry?.dispose();for(const m of [].concat(n.material||[])){materials.add(m);for(const k of ['map','bumpMap'])if(m[k])textures.add(m[k]);}});textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());}

test('rounded hair locks wrap without a reflection seam across every supported hairstyle',()=>withCanvas(()=>{
 for(const hairStyle of ['short','bob','long','curly','tied']){
  const root=new T.Group(),hair=ParallelHair.build(T,root,{hairStyle,hairColor:'#473429'}),locks=hair.children.filter(m=>m.userData.feature?.match(/sweep|fringe|temple|quiff|ponytail|cheek/));
  assert(locks.length>0);
  for(const lock of locks){const p=lock.geometry.attributes.position,n=lock.geometry.attributes.normal;assert.equal(p.count,25*53);for(let row=0;row<53;row++){const a=row*25,b=a+24;assert(Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b))<1e-6);assert(Math.hypot(n.getX(a)-n.getX(b),n.getY(a)-n.getY(b),n.getZ(a)-n.getZ(b))<1e-6);}const row=26*25;assert(Math.abs(p.getZ(row+6)-p.getZ(row+18))>.002,'locks have real cross-section depth');}
  dispose(root);
 }
}));

test('the refined rig retains chosen outfit colors and finite face/limb motion across pose changes',()=>withCanvas(()=>{
 const root=new T.Group(),person=ParallelCharacter.build(T,root,{appearance:{hairStyle:'long',skinColor:'#efc5a0'},wardrobe:{top:'hoodie',color:'#a55268',bottom:'skirt',bottomColor:'#526187',shoeStyle:'boots',shoes:'#77503d'}}),rig=person.userData;
 for(const pose of ['sit','lie','stand']){rig[pose]();for(let i=0;i<20;i++)rig.animate(i/20,pose==='stand','social');person.updateMatrixWorld(true);person.traverse(n=>{assert([...n.matrixWorld.elements].every(Number.isFinite));if(n.geometry)assert([...n.geometry.attributes.position.array].every(Number.isFinite));});}
 const colors=new Set();person.traverse(n=>{if(n.material?.color)colors.add(n.material.color.getHexString());});for(const expected of ['a55268','526187','77503d'])assert(colors.has(expected));assert(rig.head.scale.x>.84&&rig.head.scale.x<.94);dispose(root);
}));

test('the shipped GLB has outward surfaces, normalized skin weights and independent clothed skeletons',()=>withCanvas(()=>{
 const world=new T.Group(),a=ParallelCharacter.build(T,world,{wardrobe:{bottom:'trousers',shoeStyle:'sneakers'}}),b=ParallelCharacter.build(T,world,{wardrobe:{bottom:'shorts',shoeStyle:'flats'}});let triangles=0,skinned=0;
 a.traverse(n=>{if(!n.isSkinnedMesh)return;skinned++;assert.equal(n.skeleton.bones.length,17);const weights=n.geometry.attributes.skinWeight;for(let i=0;i<weights.count;i++)assert(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<1e-5);const pos=n.geometry.attributes.position,norm=n.geometry.attributes.normal,index=n.geometry.index;let good=0,sampled=0;for(let i=0;i<index.count;i+=Math.max(3,Math.floor(index.count/300/3)*3)){const ids=[0,1,2].map(j=>index.getX(i+j));if(ids.some(x=>x===undefined))continue;const p=ids.map(id=>new T.Vector3().fromBufferAttribute(pos,id)),face=new T.Vector3().crossVectors(p[1].clone().sub(p[0]),p[2].clone().sub(p[0]));const avg=ids.reduce((sum,id)=>sum.add(new T.Vector3().fromBufferAttribute(norm,id)),new T.Vector3());if(face.dot(avg)>=-1e-8)good++;sampled++;}assert(good/sampled>.995,'outward winding: '+n.name);triangles+=index.count/3;});
 assert(skinned>=7);assert(triangles>80000);assert.notEqual(a.userData.arms[0],b.userData.arms[0]);a.userData.arms[0].rotation.x=.7;assert(Math.abs(b.userData.arms[0].rotation.x)<1e-9);const visible=[];b.traverse(n=>{if(n.isSkinnedMesh&&n.visible)visible.push(n.name);});assert(visible.includes('Shorts')&&visible.includes('Flats')&&!visible.includes('Pants'));dispose(world);
}));
