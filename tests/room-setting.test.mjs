import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
import {build,contactVertices,sizes} from './prop-fixture.mjs';
import '../public/scene-layout.js';
import '../public/environment.js';

const L=globalThis.ParallelSceneLayout;
const {standing,bounds,desk}=L.ROOM;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' should touch '+b);
const grid=object=>Array.from({length:9},(_,i)=>({
  object:object||['lamp','books','plant','mug'][i%4],
  x:(i%3-1)*1.7,z:(Math.floor(i/3)-1)*1.7
}));

async function room(t,options={},actors=[]){
  const fixture=await build(t,'idle',actors);
  const {h,world}=fixture,solids=[];
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},
    {get:(o,k)=>o[k]??(()=>{})});
  document.createElement=()=>({getContext:()=>ctx});
  h.solid=(x,z,width,depth)=>solids.push({x,z,width,depth});
  h.sphere=(r,...tail)=>h.mesh(new T.SphereGeometry(r,8,6),...tail);
  // softBox expands each side of the face by half the bevel.
  h.roundedBox=(w,height,d,...tail)=>{
    const bevel=Math.min(.045,w/5,height/3,d/5);
    return h.box(w+bevel,height+bevel,d,...tail);
  };
  const set=ParallelEnvironment.build(T,world,h,{environment:'room',...options});
  world.updateMatrixWorld(true);
  return {...fixture,set,solids};
}

test('a full room grid leaves the walkway, foot of the bed and desk approach open',async t=>{
  const cases=[grid(),grid('plant'),Array.from({length:12},()=>({object:'plant',x:0,z:0}))];
  for(const roomDecor of cases)await t.test(roomDecor[0].object+' × '+roomDecor.length,async t=>{
    const saved=structuredClone(roomDecor);
    const {solids}=await room(t,{roomDecor,manual:true,position:{}});
    assert.deepEqual(roomDecor,saved);
    const items=solids.slice(-roomDecor.length);
    assert.equal(items.length,roomDecor.length);
    for(const [i,a] of items.entries()){
      assert.ok(Math.abs(a.width-(roomDecor[i].object==='plant'?1.152:.59))<1e-6);
      for(const b of solids.slice(0,solids.indexOf(a))){
        assert.ok(Math.abs(a.x-b.x)>(a.width+b.width)/2||Math.abs(a.z-b.z)>(a.depth+b.depth)/2,
          'overlapping footprints '+JSON.stringify([a,b]));
      }
    }
    const r=L.WALK_RADIUS;
    assert.ok(L.free(standing,solids,r,bounds));
    assert.ok(L.move(standing,{x:0,z:-6},solids,r,bounds).z< -3.32);
    for(const [from,to] of [[standing,{x:standing.x,z:2.7}],
      [{x:standing.x,z:2.7},{x:.62,z:2.7}],
      [{x:standing.x,z:-2.45},{x:2.28,z:-2.45}]]){
      const end=L.move(from,{x:to.x-from.x,z:to.z-from.z},solids,r,bounds);
      close(end.x,to.x);close(end.z,to.z);
    }
  });
});

test('safe positions stay put and every mug, lamp and book stack sits on its stand',async t=>{
  const roomDecor=[{object:'mug',x:-3.4,z:-1},{object:'lamp',x:2.85,z:1},{object:'books',x:2.45,z:2.12}];
  const {world,solids}=await room(t,{roomDecor,manual:true,position:{}});
  for(const [i,{x,z}] of roomDecor.entries()){
    const pos=solids.at(i-roomDecor.length);
    close(pos.x,x);close(pos.z,z);
    // Raycast in both directions to include the instanced cabinet top and
    // the underside of the separate item resting on it.
    const surface=direction=>{
      const ray=new T.Raycaster(new T.Vector3(x,.72-direction*.01,z),new T.Vector3(0,direction,0));
      return ray.intersectObjects(world.children,false)[0].point.y;
    };
    close(surface(-1),.72);close(surface(1),.72);
  }
});

test('framed decor and keepsakes use separate wall positions away from the door and window',async t=>{
  const {world,set}=await room(t,{manual:true,position:{},roomDecor:grid('poster'),
    mementos:['First','Second','Third'].map(title=>({title}))});
  const frames=world.children.filter(o=>o.geometry?.type==='BoxGeometry'&&o.position.z< -4.84&&
    o.geometry.parameters.width>.85&&o.geometry.parameters.width<.90);
  assert.equal(frames.length,12);
  const door=world.children.find(o=>o.position.x===standing.x&&o.position.z===-4.36);
  const mat=world.children.find(o=>o.position.x===standing.x&&o.position.z===-3.77);
  for(const z of [-5.1,2]){
    set.view({position:{x:0,z}});
    assert.ok([...frames,door].every(o=>o.visible===(z>0)));
    assert.ok(mat.visible);
  }
  const boxes=frames.map(frame=>new T.Box3().setFromObject(frame));
  for(const [i,b] of boxes.entries()){
    assert.ok(b.min.x>standing.x+.87&&b.max.x<2.3);
    for(const other of boxes.slice(0,i))assert.ok(!b.intersectsBox(other));
  }
});

test('the journal desk rests on its legs and the chair back has two supports',async t=>{
  const {world}=await room(t,{kind:'journal'});
  const boxes=world.children.filter(o=>o.geometry?.type==='BoxGeometry'&&o.position.x>2.9&&o.position.x<4.3)
    .map(o=>new T.Box3().setFromObject(o));
  const top=boxes.find(b=>b.containsPoint(new T.Vector3(desk.x,1.05,-3.5)));
  close(top.max.y,1.08);
  const legs=boxes.filter(b=>b.min.y<0&&b.max.y>.9&&b.intersectsBox(top.clone().expandByScalar(.001)));
  assert.equal(legs.length,2);
  for(const leg of legs){close(leg.max.y,top.min.y);close(leg.min.y,-.02);}
  const back=boxes.find(b=>b.containsPoint(new T.Vector3(desk.x,.78,desk.z+.3)));
  const posts=boxes.filter(b=>b.min.y<0&&b.intersectsBox(back));
  assert.equal(posts.length,2);
  for(const post of posts)close(post.min.y,-.02);
  const seat=boxes.find(b=>b.containsPoint(new T.Vector3(desk.x,.51,desk.z)));
  close(Math.round(seat.max.y*100)/100,desk.seatTop);
});

test('the quilt covers the sleeping body and boots across proportions while leaving the face open',async t=>{
  const {actors:[{actor}],world,set}=await room(t,{kind:'sleep'},['regular']);
  const quilt=world.getObjectByName('EVGR quilt'),rig=actor.userData;
  const high=new Map();
  for(const proportion of sizes)for(const bottom of ['skirt','trousers','shorts']){
    rig.dress({proportion,top:'hoodie',bottom,shoeStyle:'boots'});
    rig.lie(L.BED);
    set.bedPillow.position.z=rig.support.pillowZ;
    rig.animate(.61,false,'sleep');
    world.updateMatrixWorld(true);
    const {min,max}=new T.Box3().setFromObject(quilt);
    close(min.y,L.BED.surface);
    assert.ok(min.z>rig.support.pillowZ+.25&&max.z<L.BED.z+L.BED.depth/2);
    contactVertices(actor,()=>true)(p=>{
      if(p.z<min.z||p.y<L.BED.surface)return;
      const key=Math.round(p.x*50)+','+Math.round(p.z*50);
      if(!high.has(key)||p.y>high.get(key).y)high.set(key,p.clone());
    });
  }
  const ray=new T.Raycaster();
  assert.ok(high.size>200);
  for(const p of high.values()){
    ray.set(new T.Vector3(p.x,2,p.z),new T.Vector3(0,-1,0));
    const hit=ray.intersectObject(quilt,false)[0];
    assert.ok(hit&&hit.point.y>p.y,'clothing outside the quilt at '+p.toArray());
  }
});
