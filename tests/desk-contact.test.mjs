import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
import {desktop} from '../public/portrait3d/desktop.js';
import {build,contactVertices,sizes} from './prop-fixture.mjs';

for(const motion of ['read','type','write','puzzle']){
  test(motion+' keeps cuffs above the front edge during a wave and a seated sway',async t=>{
    const {world,h,actors:[item]}=await build(t,'idle',['regular']);
    const {actor}=item,rig=actor.userData;
    rig.floorAt=()=>-.02;
    rig.activityMotion=motion;
    actor.rotation.y=motion==='write'?Math.PI:0;
    rig.sit();
    // Include the bevel on the physical book, laptop or puzzle tray. The
    // printed surface starts farther back, leaving the front edge exposed.
    h.roundedBox=(w,height,d,...args)=>{
      const bevel=Math.min(.045,w/5,height/3,d/5);
      return h.box(w+bevel,height+bevel,d,...args);
    };
    const update=desktop(T,world,h,item,{motion});
    const desk=world.children.at(-1);
    world.updateMatrixWorld(true);
    const surfaces=desk.children.filter(n=>n.isMesh&&n.position.x===0&&n.position.y<1.2)
      .map(n=>new T.Box3().setFromObject(n));
    assert.ok(surfaces.length>=2);
    const inverse=desk.matrixWorld.clone().invert(),elbow=new T.Vector3();
    for(const proportion of sizes){
      rig.dress({proportion,top:'hoodie',bottom:'skirt',shoeStyle:'boots'});
      const arms=contactVertices(actor,(_,bone)=>/Arm$|Hand$/.test(bone));
      const legs=contactVertices(actor,(name,bone)=>/Leg$|Foot$/.test(bone)||name==='wear-skirt');
      let nearest=Infinity,previous;
      for(const time of [0,.15,1.72,3.77,4.7,6,6.001,6.02,6.2,6.55,7.55,8.2,8.249,8.25,9.2,9.85,10.4,10.95]){
        if(time===6)rig.play('wave');
        if(time===9.2)rig.play('dance');
        rig.animate(time,false,'study',true);
        update(time);rig.gesture(time);world.updateMatrixWorld(true);
        const detail=[motion,proportion,time].join(' ');
        const waving=motion==='write'||motion==='puzzle'?1:0;
        rig.elbows[waving].getWorldPosition(elbow);
        if(time===6.001||time===8.25)assert.ok(elbow.distanceTo(previous)<.003,detail+' elbow jumped');
        if(time===6||time===8.249)previous=elbow.clone();
        arms(({x,y,z},bone)=>{
          for(const {min,max} of surfaces){
            if(x<min.x||x>max.x||z<min.z||z>max.z)continue;
            assert.ok(y>=max.y,detail+' '+bone+' entered desk object');
            if(bone.endsWith('Hand'))nearest=Math.min(nearest,y-max.y);
          }
        });
        const soles={LeftFoot:Infinity,RightFoot:Infinity};
        legs((p,bone)=>{
          const {x,y,z}=p.applyMatrix4(inverse);
          if(z>.375)assert.ok(y<.92&&Math.abs(x)<.418,detail+' crossed desk or legs');
          if(bone.endsWith('Foot'))soles[bone]=Math.min(soles[bone],y);
        });
        for(const y of Object.values(soles))assert.ok(Math.abs(y+.02)<.001,detail+' shoe left floor');
      }
      assert.ok(nearest<.008,motion+' '+proportion+' fingers floating');
    }
  });
}

for(const motion of ['cook','bake']){
  test(motion+' keeps the stirring handle against the fingers and the other hand outside the rim',async t=>{
    const {world,actors:[{actor}],update}=await build(t,motion,['regular']);
    const rig=actor.userData,tool=rig.tools[0],inverse=new T.Matrix4();
    rig.floorAt=()=>-.02;
    for(const proportion of sizes){
      rig.dress({proportion,top:'hoodie'});
      const visit=contactVertices(actor,(_,bone)=>/Hand$|LowerArm$/.test(bone));
      rig.play('dance');
      for(let i=0;i<32;i++){
        const time=i/10;
        update(time);rig.gesture(time);world.updateMatrixWorld(true);
        inverse.copy(tool.matrixWorld).invert();
        let gap=Infinity;
        visit((p,bone)=>{
          const edge=Math.hypot(Math.hypot(p.x,p.z-1.6)-.216,p.y-1.266)-.011;
          assert.ok(edge>=0,proportion+' '+bone+' crossed the rim');
          const {x,y,z}=p.applyMatrix4(inverse),r=Math.hypot(x,z);
          const handle=Math.max(r-.016-.004*y/.197,Math.abs(y)-.0985);
          const collar=Math.max(r-.018-.002*(y+.079)/.036,Math.abs(y+.079)-.018);
          assert.ok(Math.min(handle,collar)>=0,proportion+' '+bone+' inside the stirring handle');
          if(bone==='RightHand')gap=Math.min(gap,handle);
        });
        assert.ok(gap<.004,proportion+' lost grip');
        const tip=tool.localToWorld(new T.Vector3(0,-.293,0));
        assert.ok(Math.abs(tip.y-1.204)<.001,proportion+' utensil left the food');
      }
    }
  });
}
