import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
import {floorAt} from '../public/portrait3d/scene-kit.js';
import {build,contactVertices} from './prop-fixture.mjs';
import '../public/environment.js';

test('the backboard, horizontal rim and hanging net line up on the half court',async t=>{
  const {world,h}=await build(t,'idle',[]);
  h.sphere=(r,...args)=>h.mesh(new T.SphereGeometry(r,8,6),...args);
  ParallelEnvironment.build(T,world,h,{environment:'court',motion:'basketball'});
  const court=world.getObjectByName('basketball-court'),rim=world.getObjectByName('basket-rim');
  const net=world.getObjectByName('basket-net'),board=world.getObjectByName('backboard');
  for(const part of [net,rim,board])assert.equal(part.position.x,court.position.x);
  assert.equal(net.position.z,rim.position.z);
  assert.ok(Math.abs(net.position.y+net.geometry.parameters.height/2-rim.position.y)<1e-6);
  assert.ok(Math.abs(net.geometry.parameters.radiusTop-rim.geometry.parameters.radius)<.01);
  assert.ok(Math.abs(rim.getWorldDirection(new T.Vector3()).y)>.99);
  assert.ok(board.position.z+board.geometry.parameters.depth/2<rim.position.z-rim.geometry.parameters.radius);
  const surface=floorAt(T,world);
  for(const x of [-3,0,2.7])assert.ok(Math.abs(surface(x,1.2)-.0325)<1e-6);
});

for(const activityKey of ['tennis','badminton']){
  test(activityKey+' practice keeps five players on court with a clear view over the net',async t=>{
    const {world,actors,h}=await build(t,'idle',['tall','tall','regular','petite','tall']);
    actors.forEach(({actor},i)=>{
      actor.position.set((i-2)*1.26,0,1.2);
      actor.rotation.y=(2-i)*.20;
    });
    const props=ParallelActivityProps.build(T,world,h,actors,{motion:'racket',activityKey},{});
    const net=world.getObjectByName('court-net'),bounds=new T.Box3().setFromObject(net);
    const floor=floorAt(T,world),tennis=activityKey==='tennis';
    assert.ok(tennis?bounds.min.y<.12:bounds.min.y>.75);
    assert.ok(tennis?bounds.max.y<1.2:bounds.max.y>1.5);
    // Tennis divides the service boxes up to the net. Badminton leaves
    // the short service area open and divides the courts behind it.
    const lines=world.getObjectByName('court-lines');
    const stripe=dz=>new T.Raycaster(new T.Vector3(0,1,net.position.z+dz),new T.Vector3(0,-1,0))
      .intersectObject(lines).length>0;
    for(const side of [-1,1]){
      assert.equal(stripe(side),tennis);
      assert.equal(stripe(side*5),!tennis);
    }
    const players=actors.map(({actor})=>{
      const {x,z}=actor.position;
      for(const dx of [-.25,.25])assert.ok(Math.abs(floor(x+dx,z)-.0475)<1e-6);
      const forward=actor.getWorldDirection(new T.Vector3());
      const hitX=x+(net.position.z-z)*forward.x/forward.z;
      assert.ok(net.position.z>z&&hitX>bounds.min.x&&hitX<bounds.max.x);
      const rim=actor.userData.tools[0].children.find(part=>part.geometry.type==='TorusGeometry');
      assert.ok(tennis?rim.geometry.parameters.radius>.14:rim.geometry.parameters.radius<.12);
      return {actor,rim};
    });
    const neighbour=actors[1].actor;
    neighbour.userData.play('wave');
    const waving=contactVertices(neighbour,(_,bone)=>/Right.*(Arm|Hand)$/.test(bone));
    // Sweep a whole cycle. Check the rim in each player's own frame even
    // when the outer players turn inwards to chat with their neighbours.
    const point=new T.Vector3(),inverse=new T.Matrix4();
    for(let n=0;n<40;n++){
      const time=n/40*2*Math.PI/2.8;
      for(const {actor} of actors)actor.userData.animate(time,false,'sport',true);
      props.update(time);
      neighbour.userData.gesture(time);
      world.updateMatrixWorld(true);
      const frame=players[0].rim,{radius,tube}=frame.geometry.parameters;
      inverse.copy(frame.matrixWorld).invert();
      waving(p=>{
        const {x,y,z}=p.applyMatrix4(inverse);
        const distance=Math.hypot(Math.max(0,Math.hypot(x,y)-radius),z)-tube;
        assert.ok(distance>.02,'wave intersects adjacent racket');
      });
      for(const {actor,rim} of players){
        inverse.copy(actor.matrixWorld).invert();
        const rig=actor.userData;
        const positions=rim.geometry.attributes.position;
        for(let j=0;j<positions.count;j++){
          point.fromBufferAttribute(positions,j).applyMatrix4(rim.matrixWorld);
          assert.ok(point.z<net.position.z-.5);
          point.applyMatrix4(inverse);
          if(point.y>rig.headY-.33)assert.ok(point.x>.175,'racket crossed the face');
        }
      }
    }
  });
}
