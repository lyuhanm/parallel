import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
import {floorAt,groundLevel} from '../public/portrait3d/scene-kit.js';
import {room} from './setting-fixture.mjs';

test('the sail moves inside the lit screen, in front of the opaque housing',async t=>{
  const {world,set}=await room(t,'movie');
  const bounds=name=>new T.Box3().setFromObject(world.getObjectByName(name));
  const frame=bounds('screen-housing'),screen=bounds('projection');
  assert.ok(frame.max.z<screen.min.z&&frame.max.x>screen.max.x&&frame.min.y<screen.min.y);
  const path=new T.Box3();
  for(let time=0;time<=70;time+=.5){
    set.animate(time);
    path.union(bounds('screen-sail'));
  }
  assert.ok(path.max.x-path.min.x>2);
  assert.ok(path.min.x>screen.min.x&&path.max.x<screen.max.x);
  assert.ok(path.min.y>screen.min.y&&path.max.y<screen.max.y);
  assert.ok(path.min.z>screen.max.z&&path.max.z-screen.max.z<.01);
});

test('windowsills cut away only on the camera side and return on orbit',async t=>{
  const {world,set}=await room(t,'class');
  const rear=world.children.filter(n=>n.position.z===-4.76&&n.position.y===.94);
  const left=world.children.filter(n=>n.position.x===-5.78&&n.position.y===.94);
  assert.ok(rear.length&&left.length);
  for(const [x,z,back,side] of [[0,7,true,true],[-8,1,true,false],[0,-7,false,true],[-9,-9,false,false],[0,1,true,true]]){
    set.view({position:{x,z}});
    for(const s of rear)assert.equal(s.visible,back);
    for(const s of left)assert.equal(s.visible,side);
  }
});

test('staggered rows give each participant a clear sight line and floor space',()=>{
  for(const key of ['study','class','puzzle','coding','cook','bake','art','pottery','guitar','cafe','yoga','dance','karaoke','party','shopping']){
    const {environment,motion}=ParallelActivityScene.resolve({key});
    for(const count of [4,5]){
      const slots=Array.from({length:count},(_,i)=>ParallelSceneLayout.activitySlot(i,count,environment,motion));
      const rows=new Set(slots.map(s=>s.z));
      assert.equal(rows.size,2,key);
      for(const [i,a] of slots.entries())for(const b of slots.slice(i+1)){
        if(a.z===b.z)assert.ok(Math.abs(a.x-b.x)>1.9,key+' side clearance');
        else {
          assert.ok(Math.abs(a.x-b.x)>.9,key+' faces line up');
          assert.ok(Math.abs(a.z-b.z)>2.55,key+' row clearance');
        }
      }
    }
  }
});

for(const key of ['yoga','dance']){
  test(key+' has the right floor and foot shadow, including the mat bevel',async t=>{
    const {h,world,actors,set,activity,seats}=await room(t,key,1,['regular']);
    const {x,z}=seats[0];
    actors[0].actor.position.set(x,0,z);
    // softBox extends its outline by half a bevel on each edge.
    h.roundedBox=(w,height,d,...args)=>{
      const bevel=Math.min(.045,w/5,height/3,d/5);
      return h.box(w+bevel,height+bevel,d,...args);
    };
    ParallelActivityProps.build(T,world,h,actors,activity,set);
    const mat=world.getObjectByName('yoga-mat');
    assert.equal(!!mat,key==='yoga');
    const floor=floorAt(T,world);
    const board=floor(x+.8,z);
    assert.ok(Math.abs(board+.02)<1e-6);
    if(mat)assert.ok(Math.abs(new T.Box3().setFromObject(mat).min.y-board)<1e-6);
    for(const dx of [-.16,.16]){
      const y=floor(x+dx,z);
      assert.ok(Math.abs(y-(mat?.02:-.02))<1e-6);
      const lift=groundLevel(activity.environment,activity.motion)-y;
      assert.ok(lift>0&&lift<.005);
    }
  });
}

test('the projected courtyard stays within the wall edges when orbiting outside the room',async t=>{
  const {world,set}=await room(t,'piano');
  const panes=world.children.filter(m=>m.name==='window-view');
  assert.equal(panes.length,4);
  const eye=new T.Vector3();
  for(const p of [[8,5,6],[-2,9,17],[3,1,-8],[6,3,0],[0,2,0]]){
    eye.set(...p);
    set.view({position:eye});
    world.updateMatrixWorld(true);
    for(const pane of panes.filter(n=>n.visible)){
      // Project the four corners onto their supporting wall. If a corner
      // sticks out, the sky is visible at the edge of a cutaway.
      const normal=new T.Vector3(0,0,1).applyQuaternion(pane.quaternion);
      const wallZ=Math.abs(normal.x)>.5?-5.9:normal.z>0?-4.9:-4.98;
      for(let i=0;i<4;i++){
        const vertex=new T.Vector3().fromBufferAttribute(pane.geometry.attributes.position,i);
        const d=vertex.applyMatrix4(pane.matrixWorld).sub(eye);
        const ratio=(wallZ-eye.dot(normal))/d.dot(normal);
        assert.ok(ratio>0&&ratio<1);
        const hit=d.multiplyScalar(ratio).add(eye);
        const side=hit.x*normal.z-hit.z*normal.x;
        assert.ok(Math.abs(Math.abs(side)-pane.geometry.parameters.width/2)<1e-5);
      }
    }
  }
});
