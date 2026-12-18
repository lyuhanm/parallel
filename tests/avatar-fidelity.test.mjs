import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../public/vendor/three-r180.js';
for(const f of ['face-surface','hair-surface','expression','avatar-model','character'])await import((['expression','scene-layout'].includes(f)?'../public/':'./reference-rig/')+f+'.js');
const bytes=readFileSync(new URL('./reference-rig/parallel-avatar-v2.glb',import.meta.url));
await ParallelAvatarModel.prepare(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const gradient={addColorStop(){}},ctx=new Proxy({createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},{get:(o,k)=>o[k]||(()=>{})});
function withCanvas(fn){const before=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};try{return fn();}finally{globalThis.document=before;}}
function dispose(root){const materials=new Set(),textures=new Set();root.traverse(n=>{n.geometry?.dispose();for(const m of [].concat(n.material||[])){materials.add(m);for(const key of ['map','bumpMap'])if(m[key])textures.add(m[key]);}});textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());}

test('one-sided drawn hairstyles change the continuous silhouette rather than only hiding front locks',()=>{
 const H=ParallelHair,left={hairStyle:'long',hairSweep:'left',hairPart:0,hairWave:0},right={...left,hairSweep:'right'};
 for(const v of [.65,.85,1]){
  const l=H.hairPoint(.75,v,left),r=H.hairPoint(.75,v,right);
  assert(r[0]>l[0], 'the whole lower hair mass follows its selected sweep');
  assert(l[1]>r[1], 'the opposite shoulder has a shorter silhouette');
  const oppositeChange=H.hairPoint(.25,v,right)[1]-H.hairPoint(.25,v,left)[1];
  assert(Math.abs(oppositeChange-(l[1]-r[1]))<1e-7, 'both sweep directions use equivalent shoulder drape');
 }
 assert.deepEqual(H.hairPoint(.75,.30,left),H.hairPoint(.75,.30,right), 'sweep starts below the fitted crown');
});

test('eye scale, spacing and tilt use one analytic almond for the rendered face',()=>{
 const F=ParallelFaceSurface;
 for(const eyeScale of [.75,1,1.25])for(const eyeSpacing of [.88,1.12])for(const eyeTilt of [-.12,.12])for(const side of [-1,1]){
  const a={eyeScale,eyeSpacing,eyeTilt,faceWidth:1.12,jawWidth:.65},frame=F.eyeFrame(side,a);
  assert.equal(frame.centerX,side*.105*eyeSpacing);
  for(let i=0;i<=40;i++){
   const [x,y]=F.eyeOutline(i/40*Math.PI*2,side,a);
   assert(Math.abs(x)<=frame.width+1e-8);
   assert(Math.abs(y-side*x*eyeTilt)<=frame.height+1e-8);
   assert(Number.isFinite(F.eyeDepth(x,y,side,a)));
  }
 }
});

test('iris, pupil and tapered lids conform to the personalized face instead of floating on fixed planes',()=>withCanvas(()=>{
 const appearance={hairStyle:'long',hairSweep:'right',hairPart:.12,faceWidth:1.12,jawWidth:.65,chinLength:1.1,eyeScale:1.2,eyeSpacing:1.1,eyeTilt:.12},root=new T.Group(),person=ParallelCharacter.build(T,root,{appearance}),eyes=[];
 person.traverse(n=>{if(n.userData.feature==='artwork-eye')eyes.push(n);});
 assert.equal(eyes.length,2);
 for(const eye of eyes){const side=Math.sign(eye.position.x);for(const [tag,offset]of [['conforming-iris',.0035],['conforming-pupil',.0055],['conforming-cornea',.006],['tapered-upper-lid',.0027]]){
  let mesh;eye.traverse(n=>{if(n.userData.feature===tag)mesh=n;});assert(mesh,tag);const p=mesh.geometry.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i)+mesh.position.x,y=p.getY(i)+mesh.position.y,z=p.getZ(i)+mesh.position.z;assert(Math.abs(z-(ParallelFaceSurface.eyeDepth(x,y,side,appearance)+offset))<1e-6,tag+' remains on the curved eye');}
 }}
 dispose(root);
}));

test('smooth crown reflections and richer asymmetric hair stay within the existing mobile mesh budget',()=>withCanvas(()=>{
 for(const hairStyle of ['long','curly','short','bob','tied']){
  const root=new T.Group(),hair=ParallelHair.build(T,root,{hairStyle,hairSweep:'right'}),body=hair.children.find(n=>n.userData.feature==='hair-continuous-volume'),normals=body.geometry.attributes.normal;let triangles=0;
  for(let i=1;i<=160;i++)assert(Math.hypot(normals.getX(i)-normals.getX(0),normals.getY(i)-normals.getY(0),normals.getZ(i)-normals.getZ(0))<1e-7,'no pinwheel normal seams at the crown');
  hair.traverse(n=>{if(n.geometry)triangles+=(n.geometry.index?.count||n.geometry.attributes.position.count)/3;});
  assert(triangles<50000);assert(hair.children.length<=10);dispose(root);
 }
}));

test('side-parted forehead uses one continuous cap with no overlapping triangular fringe patches',()=>withCanvas(()=>{
 for(const hairStyle of ['long','bob','tied']){
  const root=new T.Group(),a={hairStyle,bangStyle:'side',hairSweep:'right'},hair=ParallelHair.build(T,root,a);
  assert(!hair.children.some(n=>['hair-swept-fringe','hair-parted-temple'].includes(n.userData.feature)));
  for(const u of [.4,.45,.5,.55,.6])for(const v of [.5,.75,1]){const p=ParallelHair.hairPoint(u,v,a),edge=ParallelHair.hairPoint(u,.42,a);assert(Math.hypot(...p.map((x,i)=>x-edge[i]))<1e-9,'unused front rows stay on the exact hairline instead of folding back across the cap');}
  dispose(root);
 }
}));
