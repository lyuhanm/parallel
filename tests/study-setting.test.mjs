import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three-r180.js';
import {floorAt} from '../public/portrait3d/scene-kit.js';
import {room} from './setting-fixture.mjs';

const L=globalThis.ParallelSceneLayout;

// Inspect the individual supports and books in their real instance matrices.
function boxes(world,textured=false){
  const out=[],matrix=new T.Matrix4();
  for(const batch of world.children){
    if(!batch.isInstancedMesh||batch.geometry.type!=='BoxGeometry'||!!batch.material.map!==textured)continue;
    batch.geometry.computeBoundingBox();
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);
      out.push(batch.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(batch.matrixWorld)));
    }
  }
  return out;
}

test('the chalkboard faces every occupied desk and disappears from outside the cutaway',async t=>{
  const {world,seats}=await room(t,'class',5);
  const board=world.getObjectByName('classroom-chalkboard');
  assert.ok(board?.material.map);
  for(const {x,z} of seats){
    const ray=new T.Raycaster(new T.Vector3(x,1.73,z),new T.Vector3(0,0,1));
    const [hit]=ray.intersectObject(board);
    assert.ok(hit&&hit.distance>1.35,'board must be in front of the desk');
    ray.set(new T.Vector3(x,1.73,8),new T.Vector3(0,0,-1));
    assert.equal(ray.intersectObject(board).length,0);
  }
  const supports=boxes(world).filter(b=>Math.abs(b.min.y+.02)<1e-5);
  const desks=world.children.filter(n=>n.name==='spare-desktop');
  assert.ok(desks.length);
  for(const desk of desks){
    const top=new T.Box3().setFromObject(desk);
    const legs=supports.filter(b=>b.min.x>=top.min.x&&b.max.x<=top.max.x);
    assert.equal(legs.filter(b=>b.min.z>top.min.z&&Math.abs(b.max.y-top.min.y)<1e-5).length,4);
    assert.equal(legs.filter(b=>b.max.z<top.min.z&&b.max.y>.39).length,4);
  }
});

test('each library volume stands on a shelf and clears the one above it',async t=>{
  const {world}=await room(t,'study');
  const books=boxes(world,true),shelves=boxes(world);
  assert.ok(books.length>100);
  for(const book of books){
    const center=book.getCenter(new T.Vector3());
    const row=shelves.filter(b=>b.min.x<center.x&&b.max.x>center.x&&b.min.z<center.z&&b.max.z>center.z);
    assert.ok(row.some(b=>Math.abs(b.max.y-book.min.y)<1e-5),'unsupported book');
    assert.ok(row.every(b=>b.max.y<=book.min.y+1e-5||b.min.y>book.max.y),'shelf crosses spine');
  }
});

for(const key of ['class','study','coding','puzzle'])for(const count of [1,5]){
  test(key+' leaves space for '+count+' seats, their desks and the center aisle',async t=>{
    const {world,obstacles,seats}=await room(t,key,count);
    const surface=floorAt(T,world);
    assert.ok(obstacles.length);
    for(const {x,z} of seats){
      assert.ok(L.free({x,z},obstacles,L.WALK_RADIUS));
      for(const dx of [-.2,.2])assert.ok(Math.abs(surface(x+dx,z+.25)-(key==='class'?-.02:-.01))<1e-6);
      const width=count>1?1.12:1.75;
      for(const b of obstacles){
        assert.ok(Math.abs(x-b.x)>(width+b.width)/2||Math.abs(z+.85-b.z)>(.95+b.depth)/2);
      }
    }
    const end=L.move({x:0,z:1.2},{x:0,z:-4},obstacles,L.WALK_RADIUS);
    assert.ok(end.z< -2.7);
  });
}
