import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
import {desktop,tableReach} from '../public/portrait3d/desktop.js';
import {build,contactVertices,sizes} from './prop-fixture.mjs';
import '../public/scene-layout.js';

test('seated fabric clears the cushion, and repeated sitting never changes the standing mesh',async t=>{
  const {actors:[{actor}]}=await build(t,'idle',['regular']);
  const rig=actor.userData;
  for(const bottom of ['skirt','trousers','shorts'])for(const proportion of sizes){
    rig.stand();
    rig.dress({bottom,proportion});
    const garment=actor.getObjectByName('wear-'+bottom);
    const attr=garment.geometry.attributes.position;
    const start=attr.array.slice();
    for(let pass=0;pass<2;pass++){
      rig.sit();
      actor.updateMatrixWorld(true);
      let min=Infinity;
      contactVertices(actor,n=>n===garment.name)(p=>{
        if(Math.abs(p.z-actor.position.z)<.25 && Math.abs(p.x)<.27)min=Math.min(min,p.y);
      });
      assert.ok(min>=rig.seatTop-.001&&min<rig.seatTop+.012,bottom+' '+proportion+' seat contact '+min);
      rig.stand();
      assert.deepEqual(attr.array,start);
    }
  }
});

for(const [motion,level] of [['read',1.164],['write',1.164],['type',1.122],['puzzle',1.129]]){
  test(motion+' fingertips clear the working surface while reaching, waving and changing height',async t=>{
    const {world,h,actors:[item]}=await build(t,'idle',['regular']);
    const {actor}=item,rig=actor.userData;
    actor.rotation.y=motion==='write'?Math.PI:.24;
    rig.sit();rig.activityMotion=motion;
    const move=desktop(T,world,h,item,{motion});
    const inv=new T.Matrix4();
    for(const proportion of sizes){
      rig.dress({proportion,top:'hoodie',bottom:'skirt'});
      const visit=contactVertices(actor,(_,bone)=>/Hand$|LowerArm$/.test(bone));
      let nearest=Infinity;
      rig.play('wave');
      for(const time of [0,.1,.18,.27,.49,1.15,1.84,2.03,2.17,2.36,3.65,4.71]){
        rig.animate(time,false,'study',true);
        move(time);rig.gesture(time);world.updateMatrixWorld(true);
        inv.copy(actor.matrixWorld).invert();
        visit((p,bone)=>{
          const y=p.y;
          p.applyMatrix4(inv);
          if(p.z<.39||Math.abs(p.x)>.29)return;
          assert.ok(y>level-.008,motion+' '+proportion+' '+bone+' below desk object at '+time+': '+y);
          if(bone.endsWith('Hand'))nearest=Math.min(nearest,y-level);
        });
      }
      assert.ok(nearest<.045,'hands too far from '+motion+' surface');
    }
  });
}

test('an oriented reach keeps both segment lengths at any seat yaw',async t=>{
  const {actors:[{actor}]}=await build(t,'idle',['regular']);
  const rig=actor.userData,reach=tableReach(T,actor);
  const point=node=>node.getWorldPosition(new T.Vector3());
  for(const proportion of sizes){
    rig.dress({proportion});rig.sit();
    for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
      actor.rotation.y=yaw;
      for(const i of [0,1]){
        const chain=[rig.arms[i],rig.elbows[i],rig.wrists[i]];
        const lengths=()=>chain.slice(1).map((n,k)=>point(n).distanceTo(point(chain[k])));
        const before=lengths(),dx=i?.2:-.2;
        reach(i,dx,1.08,.45);
        assert.ok(lengths().every((l,k)=>Math.abs(l-before[k])<1e-6));
        const p=actor.worldToLocal(point(rig.hands[i]));
        assert.ok(Math.hypot(p.x-dx,p.z-.45)<.001);
      }
    }
  }
});

test('walking parties fit the path and cannot slide companions into each other or a post',()=>{
  const {pathSlot,groupStep,free}=ParallelSceneLayout;
  for(let count=1;count<=5;count++){
    const actors=Array.from({length:count},(_,i)=>({actor:{position:pathSlot(i,count)}}));
    const start=actors.map(({actor})=>({...actor.position}));
    const post=[{x:.74,z:2.15,width:.15,depth:.15}];
    for(let frame=0;frame<90;frame++){
      const d=groupStep(actors,{x:.002,z:.015},post);
      for(const {actor:{position:p}} of actors){
        p.x+=d.x;p.z+=d.z;
        assert.ok(free(p,post)&&Math.abs(p.x)+.42<1.575);
      }
    }
    actors.forEach(({actor:{position:p}},i)=>{
      const origin=actors[0].actor.position;
      assert.ok(Math.abs(p.x-origin.x-start[i].x+start[0].x)<1e-6);
      assert.ok(Math.abs(p.z-origin.z-start[i].z+start[0].z)<1e-6);
    });
  }
});
