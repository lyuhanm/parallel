import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
import {build,contactVertices,sizes} from './prop-fixture.mjs';

test('piano cuffs clear the key fronts and each fingertip follows its own descending key',async t=>{
  const {actors,world,update}=await build(t,'piano',['petite','regular','tall']);
  const pianos=world.children.filter(n=>n.userData.activityProp==='grand-piano');
  // The duet and solo keyboards have different pitches. Measure the actual
  // instances, including the tilt of each key as it drops.
  const keyboards=pianos.map(piano=>{
    const keys=piano.getObjectByName('white-keys'),m=new T.Matrix4();
    keys.getMatrixAt(0,m);
    const first=m.elements[12],rest=m.elements[13],height=m.elements[5];
    keys.getMatrixAt(1,m);
    const pitch=m.elements[12]-first;
    const poses=Array.from({length:keys.count},()=>({local:new T.Matrix4(),pressed:false}));
    return {keys,poses,first,rest,height,pitch,inverse:new T.Matrix4()};
  });
  // The torso sway and the melody have different periods. Later repeats
  // bring the second player's hoodie closest to the front of the keyboard.
  const beats=[218.16,345.91,0,.06,.64,.72,.77,.83,.91,1.93,8.84,13.78];
  // Both players sustain bass and melody together at this phase.
  const sustained=Array.from({length:8},(_,i)=>2*i+.3);
  for(const proportion of sizes){
    const arms=actors.map(({actor})=>{
      actor.userData.dress({proportion,top:'hoodie'});
      return contactVertices(actor,(_,bone)=>/Arm$|Hand$/.test(bone));
    });
    for(const beat of [...beats,...sustained]){
      update(beat/3.25);
      world.updateMatrixWorld(true);
      for(const {keys,poses,inverse,rest} of keyboards){
        inverse.copy(keys.matrixWorld).invert();
        poses.forEach((pose,k)=>{
          keys.getMatrixAt(k,pose.local);
          pose.pressed=pose.local.elements[13]<rest-.004;
          pose.local.invert();
        });
      }
      arms.forEach((points,i)=>{
        const {poses,first,height,pitch,inverse}=keyboards[Math.floor(i/2)];
        const contacts=new Set();
        points((p,bone)=>{
          p.applyMatrix4(inverse);
          const k=Math.round((p.x-first)/pitch),pose=poses[k];
          if(!pose)return;
          p.applyMatrix4(pose.local);
          if(Math.abs(p.x)>.5||Math.abs(p.z)>.5)return;
          const gap=(p.y-.5)*height;
          assert.ok(gap>=0,proportion+' '+bone+' entered key '+k+' at beat '+beat);
          if(pose.pressed&&gap<.002&&bone.endsWith('Hand'))contacts.add(bone);
        });
        if(sustained.includes(beat))assert.equal(contacts.size,2,proportion+' missed key at beat '+beat);
      });
    }
  }
});
