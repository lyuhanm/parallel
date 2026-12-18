import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {look,metres,ll,footpaths,stroll,motionFor} from '../public/campus-pixel/map.js';
import {oblique,ground} from '../public/campus-pixel/terrain.js';

test('pixel and street projections agree at Stanford landmarks in either camera',()=>{
 const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const places=JSON.parse(source.split('const places=')[1].split('];')[0]+']');
 for(const id of ['quad','hoover','white','green','lake','evgr','stadium','coho']){
   const p=places.find(p=>p.id===id);assert.ok(p);
   for(const flat of [true,false]){
     const recovered=ll(ground(oblique(metres(p),flat),flat));
     assert.ok(Math.abs(recovered.lat-p.lat)+Math.abs(recovered.lng-p.lng)<1e-8);
   }
 }
});
test('the same visible hair, glasses and selected wardrobe colours are used on the map',()=>{
 const p=look({hairStyle:'tied',hairColor:'#987342',skinColor:'#de9a73',eyeColor:'#703346',glasses:true},
   {top:'sweater',bottom:'skirt',color:'#c38a53',bottomColor:'#525767',shoeStyle:'boots',shoes:'#383832'});
 assert.equal(p.style,'high_pony');assert.equal(p.hair,'#987342');assert.equal(p.glasses,true);
 assert.equal(p.eyes,'#703346');assert.equal(p.skin,'#de9a73');assert.equal(p.top,'sweater');
 assert.equal(p.shirt,'#c38a53');assert.equal(p.pants,'#525767');assert.equal(p.shoes,'#383832');assert.equal(p.bottom,'skirt');
 assert.equal(look({hairStyle:'bob'}).style,'bob');
 assert.equal(look({hairStyle:'curly'}).style,'curls');
 assert.deepEqual(look(null,{color:'url(invalid)'}),look());
});
test('public campus base contains just terrain and decorative paths, including continuous return walks',()=>{
 const scene=JSON.parse(readFileSync(new URL('../public/campus-pixel/campus.json',import.meta.url),'utf8'));
 assert.deepEqual(Object.keys(scene).sort(),['attribution','shapes','trees']);assert.match(scene.attribution,/OpenStreetMap/);
 const paths=footpaths(scene.shapes);
 assert.ok(paths.length>100);
 for(const p of paths){
   assert.ok(Number.isInteger(p.seed));
   const t=14.531;
   const a=stroll(p,t),b=stroll(p,t+.1);
   assert.ok([...a.xy,...a.toward].every(Number.isFinite));
   assert.ok(Math.hypot(a.xy[0]-b.xy[0],a.xy[1]-b.xy[1])<.101);
 }
});
test('in-motion characters follow app coordinates and dormant people never resume their route',()=>{
 const start={lng:-122.17,lat:37.42},end={lng:-122.16,lat:37.424};
 const p={activityKey:'walk',position:start,motion:{origin:start,destination:end,startAt:10}};
 const midway={lng:-122.165,lat:37.422};
 const walker=motionFor(p,15,(m,t)=>{assert.equal(m.key,'walk');assert.equal(t,15);return midway;});
 assert.equal(walker.action,'walk');assert.deepEqual(walker.pos,midway);
 assert.equal(motionFor(p,45,()=>end).action,'stand');
 for(const flag of ['atHome','paused']){
   const standing=motionFor({...p,[flag]:true},15,()=>assert.fail('Inactive route followed'));
   assert.deepEqual(standing.pos,start);assert.equal(standing.action,'stand');
 }
});
