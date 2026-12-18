import test from 'node:test';
import assert from 'node:assert/strict';
import {footpaths,stroll,walkerField} from '../public/campus-pixel/map.js';

// Synthetic footpaths, independent of user state or campus geometry.
const width=380,height=520;
const lines=[];
for(let x=-1300;x<=1300;x+=94){
 for(let y=-700;y<=700;y+=117)lines.push([[x,y],[x+65,y+8],[x+99,y+26]]);
}
const paths=footpaths([['path',lines]]);
const project=(left,zoom=1)=> ([x,y])=>[width/2+(x-left)*zoom,height/2+y*zoom];
const inView=frame=>frame.filter(p=>p.inside);

test('panning, zooming to minimum scale and releasing preserve all visible walkers',()=>{
 const sample=walkerField(paths);
 let previous=sample(0,project(0),width,height);
 assert.ok(inView(previous).length>=3);
 for(const [offset,scale,t] of [[93,1,.05],[93,1,.09],[93,.47,.15],[91,.47,9]]){
   const point=project(offset,scale);
   const next=sample(t,point,width,height,true);
   assert.ok(inView(next).length);
   assert.equal(new Set(next.map(w=>w.route)).size,next.length);
   for(const {route} of previous){
     const [x,y]=point(stroll(route.path,t*route.pace).xy);
     if(x<0||y<0||x>=width||y>=height)continue;
     const item=next.find(p=>p.route===route);
     assert.ok(item,'a visible route was replaced');
     assert.deepEqual([item.x,item.y],[x,y]);
   }
   previous=next;
 }
});

test('newly exposed areas populate mid-gesture, route identities survive a round trip',()=>{
 const sample=walkerField(paths);
 const initial=sample(0,project(0),width,height);
 const far=sample(.1,project(1050),width,height,true);
 assert.ok(inView(far).length);
 assert.ok(far.every(w=>!initial.some(v=>v.route===w.route)));
 const home=sample(.15,project(0),width,height,true);
 for(const {route} of inView(initial)){
   assert.ok(home.some(p=>p.route===route),'a familiar walker was missing on return');
 }
 assert.ok(inView(home).length);
});
