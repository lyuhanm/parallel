import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const code=readFileSync(new URL('../public/v9.js',import.meta.url),'utf8'),line=code.split('\n').find(x=>x.startsWith('mountLifeScene=async function'));
test('a cloud scene refresh keeps the selected camera while a separately opened scene starts at its own default',async()=>{const modal={isConnected:true,dataset:{cameraMode:'face'}},page={isConnected:true,dataset:{}},calls=[];let selected=modal;
 const context={disposeLifeScene(){},$:()=>selected,sceneGeneration:1,lifeNow:()=>({id:'activity',key:'walk',place:'oval'}),backend:{life:{scene:{eventId:'activity',kind:'walk',place:'oval',environment:'garden',participants:[]}},profile:{wardrobe:{}}},lifeManual:()=>false,Life:{TYPES:{walk:{scene:'walk'}}},v9Label:()=>'',state:{profile:{name:'Fixture',avatarMeta:{appearance:{}}}},v9lang:'en',queueV9Move(){},ParallelScene:{mount:async container=>({dispose(){},camera(mode){calls.push(mode);container.dataset.cameraMode=mode;}})}};vm.createContext(context);vm.runInContext(line,context);await context.mountLifeScene('#lifeModalScene');assert.equal(calls.at(-1),'face');context.backend.life.scene.place='coho';await context.mountLifeScene('#lifeModalScene');assert.equal(calls.at(-1),'face');selected=page;await context.mountLifeScene('#lifeScene');assert.equal(calls.at(-1),'near');assert.equal(modal.dataset.cameraMode,'face');});

import * as T from '../public/vendor/three-r180.js';
import '../public/scene-layout.js';

// Exercise the scene's actual orbit, projection and wheel handler, without
// requiring a GPU. The same camera is reused when the container is resized.
const scene=readFileSync(new URL('../public/life-scene.js',import.meta.url),'utf8');
const orbit=scene.slice(scene.indexOf('const groupBounds='),scene.indexOf('container.replaceChildren(renderer.domElement'));
const wheel=scene.slice(scene.indexOf('const onWheel='),scene.indexOf('const keys=new Set()'));
function cameraRig(environment,motion,positions,activityProps={}){
  const actors=positions.map(({x,z})=>{
    const actor=new T.Group(),head=new T.Group();
    actor.position.set(x,0,z);head.position.y=2.22;actor.add(head);
    actor.userData={height:2.48,headY:2.22,baseY:0,hip:1.1,head,seated:environment==='room'};
    return {actor};
  });
  const handle={},camera=new T.PerspectiveCamera(42,1,.1,100);
  vm.runInNewContext(orbit+wheel+'\nhandle.wheel=onWheel;',{
    T,performance,camera,handle,actors,actor:actors[0].actor,options:{motion},
    set:{environment,indoor:true},names:{},container:{dataset:{}},roam:null,activityProps,reclined:false
  });
  return {
    camera,
    resize(aspect,mode='wide'){
      camera.aspect=aspect;camera.updateProjectionMatrix();handle.cameraSet(mode);
    },
    scroll(deltaY){handle.wheel({deltaY,preventDefault(){}});},
    project(x,y,z){camera.updateMatrixWorld();return new T.Vector3(x,y,z).project(camera);}
  };
}

test('the surroundings view keeps the journal desk and the entire ensemble in portrait and landscape',()=>{
  const desk=ParallelSceneLayout.ROOM.desk;
  const journal=cameraRig('room','write',[desk]);
  const seats=Array.from({length:5},(_,i)=>({x:(i-2)*1.26,z:1.2}));
  const group=cameraRig('karaoke','sing',seats);
  const inFrame=({x,y,z})=>assert.ok(Math.abs(x)<.98&&Math.abs(y)<.98&&z>0&&z<1,`outside frame at ${x}, ${y}, ${z}`);
  for(const ratio of [310/450,16/9,9/16]){
    journal.resize(ratio);group.resize(ratio);
    inFrame(journal.project(desk.x,1.72,desk.z));
    inFrame(journal.project(desk.x,1.16,desk.z-.65));
    group.scroll(1);
    for(const {x,z} of seats){
      for(const dx of [-.48,.48]){
        inFrame(group.project(x+dx,2.65,z));inFrame(group.project(x+dx,0,z));
      }
    }
  }
});

test('face mode clears raised props and a zoom-in wheel tick moves towards the face',()=>{
  for(const motion of ['sing','photo']){
    const view=cameraRig(motion==='sing'?'karaoke':'garden',motion,[{x:0,z:1.2}]);
    view.resize(310/450,'face');
    const face=new T.Vector3(0,2.168,1.2);
    const before=view.camera.position.distanceTo(face);
    const eye=view.project(0,2.22,1.36);
    const prop=motion==='sing'?view.project(0,2.18,1.50):view.project(0,2.17,1.62);
    assert.ok(eye.y-prop.y>.12,'prop blocks the eyes');
    view.scroll(-1);
    const delta=before-view.camera.position.distanceTo(face);
    assert.ok(delta>0&&delta<.02,'wheel moved in the wrong direction or jumped');
  }
});

test('the outside shoulders and feet stay in view in both staggered rows',()=>{
  for(const [room,motion] of [['classroom','write'],['music-room','guitar'],['yoga-studio','stretch']]){
    for(const count of [4,5]){
      const seats=Array.from({length:count},(_,i)=>ParallelSceneLayout.activitySlot(i,count,room,motion));
      const view=cameraRig(room,motion,seats);
      for(const ratio of [310/450,16/9,9/16])for(const mode of ['near','wide']){
        view.resize(ratio,mode);
        if(room==='classroom')for(const {x,z} of seats)for(const dx of [-.58,.58]){
          const corner=view.project(x+dx,1.08,z+1.325);
          assert.ok(Math.abs(corner.x)<.98&&Math.abs(corner.y)<.98,'desk corner clipped');
        }
        for(const {x,z} of seats)for(const dx of [-.48,.48])for(const y of [0,2.65]){
          const p=view.project(x+dx,y,z);
          assert.ok(Math.abs(p.x)<.98&&Math.abs(p.y)<.98&&p.z>0&&p.z<1,
            [room,count,mode,ratio,p.x,p.y].join(' '));
        }
      }
    }
  }
});

import {build} from './prop-fixture.mjs';
test('piano ensemble framing includes every grand, including the unpaired one',async t=>{
  const {world,actors,props}=await build(t,'piano',['petite','regular','tall','regular','regular']);
  const view=cameraRig('music-room','piano',actors.map(a=>a.actor.position),props);
  const grands=world.children.filter(n=>n.userData.activityProp==='grand-piano');
  assert.equal(grands.length,3);
  for(const ratio of [310/450,16/9,9/16])for(const mode of ['near','wide']){
    view.resize(ratio,mode);
    for(const grand of grands){
      const {min,max}=new T.Box3().setFromObject(grand);
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
        const p=view.project(x,y,z);
        assert.ok(Math.abs(p.x)<.98&&Math.abs(p.y)<.98&&p.z>0&&p.z<1,
          [mode,ratio,p.x,p.y].join(' '));
      }
    }
  }
});
