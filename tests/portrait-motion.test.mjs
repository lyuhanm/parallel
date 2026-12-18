import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
import * as T from '../public/vendor/three-r180.js';
import {stock} from '../public/portrait3d/scene-kit.js';
import {walkerAppearance} from '../public/portrait3d/identity.js';
import {makeEyeMotion} from '../public/portrait3d/eyes.js';
import {build,contactVertices,sizes} from './prop-fixture.mjs';
import '../public/expression.js';

const pos=node=>node.getWorldPosition(new T.Vector3());

test('the soft tip covers the ink in each stock atlas and leaves fitted textures alone',async t=>{
  t.mock.method(globalThis,'fetch',async url=>new Response(readFileSync(url)));
  const open=new T.MeshStandardMaterial();
  t.after(()=>open.dispose());
  for(let i=0;i<7;i++){
    const {face,glb}=await stock({appearance:walkerAppearance(i)});
    const bytes=Buffer.from(glb),size=bytes.readUInt32LE(12);
    const scene=JSON.parse(bytes.subarray(20,20+size));
    const view=scene.bufferViews[scene.images[0].bufferView],offset=28+size+view.byteOffset;
    const green=await sharp(bytes.subarray(offset,offset+view.byteLength)).extractChannel(1).raw().toBuffer();
    const row=Math.round(face.stockNoseY);
    // Detect both arms of the old stroke against this character's own skin.
    for(const [x,y] of [[512,row],[492,row-27]])
      assert.ok(green[y*1024+452]-green[y*1024+x]>10);
    const eyes=makeEyeMotion({THREE:T,open,closed:open},face);
    const shader={...T.ShaderLib.standard,uniforms:{}};
    eyes.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.stockNoseY.value,face.stockNoseY);
    eyes.dispose();
  }
});

test('walking plants the supporting shoe, then comes to rest even if movement is blocked',async t=>{
  const {actors}=await build(t,'walk',sizes);
  for(const [i,{actor}] of actors.entries()){
    const rig=actor.userData;
    rig.dress({top:'hoodie',bottom:'skirt',proportion:sizes[i],shoeStyle:'sneakers'});
    const soles=contactVertices(actor,name=>name==='wear-sneakers');
    rig.animate(0,false,'idle');
    const rest=rig.feet.map(pos),lift=[0,0];
    let last;
    for(let frame=1;frame<=160;frame++){
      if(frame<=120)actor.position.z+=1.6/60;
      rig.animate(frame/60,true,'walk');
      actor.updateMatrixWorld(true);
      const frameFeet=rig.feet.map(pos);
      for(let j=0;j<2;j++)lift[j]=Math.max(lift[j],frameFeet[j].y-rest[j].y);
      if(frame>=45&&frame<=120){
        const slip=frameFeet.map((point,j)=>point.distanceTo(last[j]));
        assert.ok(Math.min(...slip)<.015,sizes[i]+' lost both contacts');
      }
      last=frameFeet;
      if(frame%3===0){
        let floor=Infinity;
        soles(p=>{floor=Math.min(floor,p.y);});
        assert.ok(Math.abs(floor)<.001,sizes[i]+' sole height '+floor);
      }
    }
    assert.ok(lift.every(y=>y>.07));
    for(const [j,foot] of rig.feet.entries()){
      assert.ok(Math.abs(pos(foot).y-rest[j].y)<1e-5);
      assert.ok(Math.abs(pos(foot).z-actor.position.z)<1e-5);
    }
  }
});

test('gaze changes lead the head, lip movements pause, and sleep closes the eyes and mouth',async t=>{
  const {actors:[{actor}]}=await build(t,'idle',['regular']);
  const rig=actor.userData,material=actor.getObjectByName('Body').material;
  const shader={...T.ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  const {eyeMotion,lipSeam,eyeSmile}=shader.uniforms;
  assert.ok(shader.uniforms.stockNoseY.value < -110); // Unmarked, fitted face.
  assert.ok(shader.fragmentShader.indexOf('float fromY') < shader.fragmentShader.indexOf('vec2 cornea'));
  assert.match(shader.fragmentShader,/float cornerLift/);
  rig.animate(0,false,'idle');
  const eye=eyeMotion.value.y,head=rig.head.parent.rotation.y,smile=eyeSmile.value;
  rig.gaze=.18;
  rig.animate(1/60,false,'idle');
  assert.ok(eyeMotion.value.y-eye>.11);
  assert.ok(Math.abs(rig.head.parent.rotation.y-head)<.035);
  let open=0,closed=1;
  for(let i=2;i<115;i++){
    rig.talking=true;
    rig.animate(i/30,false,'social');
    if(i>20){
      open=Math.max(open,lipSeam.value.w);
      closed=Math.min(closed,lipSeam.value.w);
    }
  }
  assert.ok(open>.38&&closed<.02);
  assert.ok(rig.head.parent.rotation.y-head>.09);
  assert.ok(eyeSmile.value>smile+.09);
  rig.animate(4,false,'sleep');
  assert.equal(lipSeam.value.w,0);
  assert.equal(eyeMotion.value.x,1);
});
