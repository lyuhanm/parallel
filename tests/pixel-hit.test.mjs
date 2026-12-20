import test from 'node:test';
import assert from 'node:assert/strict';
import {mapGesture,peerPoint} from '../public/campus-pixel/map.js';

test('a drag stays cancelled after returning to the same person and the next click works',()=>{
 const press=mapGesture();
 press.begin([200,220],false,false);
 assert.equal(press.move([201,221]),false);
 assert.equal(press.suppress(1),false);
 assert.equal(press.move([217,229]),true);
 assert.equal(press.move([200,220]),true);
 assert.equal(press.suppress(1),true);
 assert.equal(press.suppress(0),false,'keyboard activation remains usable');
 press.begin([200,220],false,false);
 assert.equal(press.suppress(1),false);
});

test('slight touch drift is a tap, pinching and cancelled touches are not',()=>{
 const press=mapGesture();
 press.begin([90,120],true,false);
 assert.equal(press.move([95,124]),false);
 assert.equal(press.suppress(1),false);
 press.begin([84,145],true,true);
 assert.equal(press.suppress(1),true);
 press.begin([91,120],true,false);
 assert.equal(press.move([91,132]),true);
 assert.equal(press.suppress(1),true);
 press.begin([91,120],true,false);
 press.cancel();
 assert.equal(press.suppress(1),true);
});

test('a group at White Plaza keeps the plaza and Old Union clickable in both projections',()=>{
 for(const [x,y] of [[18,-108],[36,-76]]){
   const size=73,people=[],pins=[[0,0],[x,y]];
   for(let i=0;i<4;i++){
     const [u,v]=peerPoint(0,0,size,people,pins);
     assert.ok(people.every(([a,b])=>Math.abs(u-a)>size*.64||Math.abs(v-b)>size));
     for(const [a,b] of pins){
       assert.ok(Math.abs(u-a)>size*.32+8||b<v-size-8||b>v+8,'person covers pin');
       assert.ok(Math.abs(u-a)>36+8||b<v-size-30||b>v-size+8,'name covers pin');
     }
     people.push([u,v]);
   }
   assert.deepEqual(peerPoint(0,0,size,[],[[0,0]]),[0,-12]);
   assert.deepEqual(peerPoint(200,200,size,people,pins),[200,200]);
 }
});
