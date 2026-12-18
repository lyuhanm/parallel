import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
import {build,contactVertices,sizes} from './prop-fixture.mjs';

const pos=node=>node.getWorldPosition(new T.Vector3());

test('pianists share a keyboard in pairs, with separate seats and contact at moving keys',async t=>{
  const {world,actors,update}=await build(t,'piano',['petite','tall','regular']);
  const pianos=world.children.filter(node=>node.userData.activityProp==='grand-piano');
  assert.equal(pianos.length,2);
  assert.ok(pos(pianos[1]).x-pos(pianos[0]).x>2.2);
  const keys=pianos[0].getObjectByName('white-keys');
  assert.equal(keys.count,52);
  const hit=new Set();
  // A first rAF timestamp can predate the scene initialisation slightly.
  update(-.01);
  for(let step=0;step<16;step++){
    update((step+.16)/3.25);
    const depressed=[];
    for(let j=0;j<keys.count;j++){
      const m=new T.Matrix4();keys.getMatrixAt(j,m);
      if(m.elements[13]<1.045){
        hit.add(j);depressed.push(keys.localToWorld(new T.Vector3().setFromMatrixPosition(m)));
      }
    }
    assert.equal(depressed.length,4);
    for(const {actor} of actors.slice(0,2)){
      const rig=actor.userData;
      assert.ok(rig.seated);
      for(const hand of rig.hands){
        const p=pos(hand);
        assert.ok(depressed.some(k=>Math.abs(p.x-k.x)<.035&&p.distanceTo(k)<.16));
      }
    }
  }
  assert.ok(hit.size>12);
});

test('brush tip stays on the framed landscape throughout a stroke',async t=>{
  const {world,actors,update}=await build(t,'paint',['petite']);
  const stand=world.children.find(node=>node.userData.activityProp==='easel');
  const brush=actors[0].actor.userData.tools.find(node=>node.userData.activityProp==='paint-brush');
  const points=[];
  for(let frame=0;frame<24;frame++){
    update(frame/12);
    const p=stand.worldToLocal(brush.localToWorld(new T.Vector3(0,.291,0)));
    assert.ok(Math.abs(p.z)<.006&&Math.abs(p.x)<.43&&p.y>1.19&&p.y<2.24);
    points.push(p.x);
  }
  assert.ok(Math.max(...points)-Math.min(...points)>.10);
});

for(const [motion,name] of [['bake','whisk'],['cook','mixing-spoon']]){
  test(motion+' keeps the utensil inside the vessel for the whole stirring arc',async t=>{
    const {actors,update}=await build(t,motion,['tall']);
    const tool=actors[0].actor.userData.tools.find(n=>n.userData.activityProp===name);
    const points=[];
    for(let n=0;n<30;n++){
      update(n/10);
      const p=tool.localToWorld(new T.Vector3(0,-.293,0));
      assert.ok(Math.abs(p.y-1.204)<.001&&Math.hypot(p.x,p.z-1.6)<.12);
      points.push(p.x);
    }
    assert.ok(Math.max(...points)-Math.min(...points)>.14);
  });
}

test('the keyboard clears sleeves, fingertips, skirts and the other pianist’s elbow',async t=>{
  const {world,actors,update}=await build(t,'piano',['tall','tall']);
  const piano=world.children.find(n=>n.userData.activityProp==='grand-piano');
  const front=pos(piano).z;
  for(const proportion of sizes){
    const arms=actors.map(({actor})=>{
      actor.userData.dress({proportion,top:'hoodie',bottom:'skirt'});
      update(0);world.updateMatrixWorld(true);
      contactVertices(actor,name=>name==='wear-skirt')(({y,z})=>{
        if(z-front>.622)assert.ok(y<.903,'skirt entered the case');
        if(z-front<.115)assert.ok(y>=.525,'skirt under the bench cushion');
      });
      return contactVertices(actor,(_,bone)=>/Arm$|Hand$/.test(bone));
    });
    for(let beat=0;beat<16;beat++){
      update((beat+.16)/3.25);world.updateMatrixWorld(true);
      let right=-Infinity,left=Infinity;
      arms.forEach((points,i)=>{
        let tip=Infinity;
        points(({x,y,z},bone)=>{
          if(i===0)right=Math.max(right,x);else left=Math.min(left,x);
          if(z-front>=.341){
            assert.ok(y>=1.067,bone+' crossed a white key');
            if(bone.endsWith('Hand'))tip=Math.min(tip,y);
          }
          if(z-front>=.505)assert.ok(y>=1.107,bone+' crossed a black key');
        });
        assert.ok(tip<1.076,'fingers floating above keys');
      });
      assert.ok(right<left,'duet sleeves overlap');
    }
  }
});

test('the guitar clears the lap and sleeves while fingers contact the strings',async t=>{
  const {world,actors:[{actor}],update}=await build(t,'guitar',['regular']);
  const guitar=world.children.find(n=>n.userData.activityProp==='guitar');
  const rim=guitar.children[0].geometry.parameters.shapes.getPoints(12);
  const inv=new T.Matrix4();
  for(const proportion of sizes){
    actor.userData.dress({proportion,top:'hoodie',bottom:'skirt'});
    const body=contactVertices(actor,(name,b)=>/Arm$|Hand$/.test(b)||name==='wear-skirt');
    for(let i=0;i<18;i++){
      update(i/9);world.updateMatrixWorld(true);
      inv.copy(guitar.matrixWorld).invert();
      let pick=Infinity,fret=Infinity;
      body((p,bone)=>{
        const {x,y,z}=p.applyMatrix4(inv);
        if(z>-.072&&z<.063&&Math.abs(x)<.25&&y>-.34&&y<.27){
          let inside=false;
          for(let j=1;j<rim.length;j++){
            const a=rim[j-1],b=rim[j];
            if((a.y>y)!==(b.y>y)&&x<a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y))inside=!inside;
          }
          assert.ok(!inside,bone+' entered the soundbox');
        }
        assert.ok(Math.max(Math.abs(x)-.0405,.122-y,y-.762,.025-z,z-.069)>=0,bone+' crossed the neck');
        const distance=Math.max(Math.abs(x)-.028,Math.abs(z-.082));
        if(bone==='RightHand'&&Math.abs(y)<.15)pick=Math.min(pick,distance);
        if(bone==='LeftHand'&&y>.27&&y<.72)fret=Math.min(fret,distance);
      });
      assert.ok(fret<.005&&pick<.035,'guitar outside playing range');
    }
  }
});

test('the singer holds the microphone by its surface, including after a turn',async t=>{
  const {world,actors:[{actor}],update}=await build(t,'sing',['regular']);
  const mic=actor.userData.tools.find(n=>n.userData.activityProp==='microphone');
  const inv=new T.Matrix4();
  for(const proportion of sizes){
    actor.userData.dress({proportion,top:'hoodie'});
    const points=contactVertices(actor,(_,bone)=>['RightHand','Head','RightLowerArm'].includes(bone));
    for(let i=0;i<12;i++){
      actor.rotation.y=.46*Math.sin(i);
      update(i/3);world.updateMatrixWorld(true);
      inv.copy(mic.matrixWorld).invert();
      let grip=Infinity;
      points((p,bone)=>{
        const {x,y,z}=p.applyMatrix4(inv);
        const shell=Math.max(Math.abs(y+.019)-.119,Math.hypot(x,z)-.024-(y+.138)/.238*.007);
        assert.ok(shell>=0&&Math.hypot(x,z,(y-.145)/1.17)>=.056,bone+' inside microphone');
        if(bone==='RightHand')grip=Math.min(grip,shell);
      });
      assert.ok(grip<.003,'loose microphone');
      const grille=actor.worldToLocal(mic.localToWorld(new T.Vector3(0,.145,0)));
      assert.ok(Math.abs(grille.x)<.04&&Math.abs(grille.z-.30)<.01,'microphone lost alignment');
    }
  }
});

test('the raised pottery wheel clears knees and skirts, with both hands tracing the clay surface',async t=>{
  const {actors,world,update}=await build(t,'pottery',['regular']);
  const {actor}=actors[0],rig=actor.userData;
  let vase;
  world.traverse(n=>{if(n.userData.activityProp==='thrown-vase')vase=n;});
  const centre=pos(vase),profile=vase.geometry.parameters.points;
  for(const proportion of sizes){
    rig.dress({proportion,bottom:'skirt',top:'hoodie'});
    update(0);world.updateMatrixWorld(true);
    const legs=contactVertices(actor,name=>name==='wear-skirt'||name==='wear-sneakers');
    legs(p=>{
      assert.ok(p.y<centre.y-.18,'hem must clear the underside of the support');
      assert.ok(Math.hypot(p.x-centre.x,p.z-centre.z-.352)>.226,'pedestal clear of shoes');
    });
    for(const knee of rig.knees)assert.ok(pos(knee).distanceTo(centre)>.40);
    const hands=contactVertices(actor,(_,bone)=>bone.endsWith('Hand'));
    const heights=[];
    for(let i=0;i<36;i++){
      update(i/9);world.updateMatrixWorld(true);
      const gap={LeftHand:Infinity,RightHand:Infinity};
      hands((p,bone)=>{
        p.sub(centre);
        if(p.y<=0||p.y>=.342)return;
        const hi=profile.findIndex(pt=>pt.y>=p.y),a=profile[hi-1],b=profile[hi];
        const radius=T.MathUtils.lerp(a.x,b.x,(p.y-a.y)/(b.y-a.y));
        gap[bone]=Math.min(gap[bone],Math.hypot(p.x,p.z)-radius);
      });
      for(const d of Object.values(gap))assert.ok(d>=0&&d<.024,proportion+' clay gap '+d);
      heights.push(pos(rig.hands[0]).y);
    }
    assert.ok(Math.max(...heights)-Math.min(...heights)>.12);
  }
});

for(const motion of ['cook','bake']){
  test(motion+' keeps the supporting fingers outside the bowl and close to the rim or handle',async t=>{
    const {actors,world,update}=await build(t,motion,['regular']);
    const {actor}=actors[0];
    for(const proportion of sizes){
      actor.userData.dress({proportion});
      const fingers=contactVertices(actor,(_,bone)=>bone==='LeftHand');
      for(let i=0;i<24;i++){
        update(i/8);world.updateMatrixWorld(true);
        let gap=Infinity;
        fingers(({x,y,z})=>{
          const wall=Math.max(Math.hypot(x,z-1.6)-.227,y-1.277);
          assert.ok(wall>=0,'fingers entered the bowl');
          const handle=Math.hypot(Math.hypot(x-.221,z-1.6)-.057,y-1.219)-.014;
          gap=Math.min(gap,motion==='cook'?handle:wall);
        });
        assert.ok(gap>=0&&gap<.02,proportion+' support gap '+gap);
      }
    }
  });
}

test('the palette rests on the supporting hand without cutting through the sleeve or fingers',async t=>{
  const {actors,world,update}=await build(t,'paint',['regular']);
  const {actor}=actors[0];
  const palette=actor.userData.tools.find(n=>n.userData.activityProp==='palette');
  const plate=palette.getObjectByProperty('type','Mesh'),inverse=new T.Matrix4();
  for(const proportion of sizes){
    actor.userData.dress({proportion,top:'hoodie'});
    const arm=contactVertices(actor,(_,bone)=>bone==='RightHand'||bone==='RightLowerArm');
    for(let i=0;i<16;i++){
      update(i/6);world.updateMatrixWorld(true);
      inverse.copy(plate.matrixWorld).invert();
      let gap=Infinity;
      arm((p,bone)=>{
        p.applyMatrix4(inverse);
        const d=Math.max(Math.hypot(p.x,p.z)-.174,Math.abs(p.y)-.012);
        assert.ok(d>=0,bone+' crossed the palette');
        if(bone==='RightHand')gap=Math.min(gap,d);
      });
      assert.ok(gap<.01,'palette is floating');
    }
  }
});
