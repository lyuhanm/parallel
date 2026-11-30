import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import Life from '../lib/life-core.cjs';
import Random from '../lib/random-life.cjs';
import catalog from '../lib/catalog.json' with {type:'json'};
const queries=[],users=new Map();let records=[];
mock.module('../lib/db.mjs',{exports:{database:()=>({query:async(sql,args)=>{queries.push({sql,args});return {rows:records};}}),user:async uid=>users.get(uid)}});
const {buildFootprints,todayFootprints}=await import('../lib/footprints.mjs');
const now=Life.instant('2026-10-15',12*60),start=Life.instant('2026-10-15',0),home=Random.EVGR,library=catalog.places.find(p=>p.id==='green'),coho=catalog.places.find(p=>p.id==='coho');
const event=(id,place,origin,destination,startAt,endAt)=>({id,place,origin,destination,startAt,endAt,key:'study'});
test('today follows actual persisted movement; an unreachable destination never appears as visited',()=>{
 const current=event('still-walking','coho',library,coho,now-4000,now+3600000),done=event('library','green',home,library,start+8*3600000,start+10*3600000);
 const r=buildFootprints([done],{event:current}, {},{},now);assert.equal(r.day,'2026-10-15');assert(r.visits.some(v=>v.place==='green'));assert(!r.visits.some(v=>v.place==='coho'));assert.equal(r.route.features.length,2);const tail=r.route.features.at(-1).geometry.coordinates.at(-1);assert.notDeepEqual(tail,[coho.lng,coho.lat]);assert.deepEqual(tail,[r.position.lng,r.position.lat]);
});
test('cross-midnight routes are clipped and repeated visits remain ordered without duplicate consecutive places',()=>{
 const across=event('cross','green',home,library,start-60000,start+3600000),back=event('back','home',library,home,start+2*3600000,start+3*3600000),future=event('future','coho',home,coho,now+60000,now+3600000);
 const r=buildFootprints([across,across,back,future],{}, {},{},now);assert.equal(r.visits.filter(v=>v.place==='green').length,1);assert(r.visits.every(v=>v.at>=start&&v.at<=now));assert.equal(r.visits.at(-1).place,'evgr');assert(!r.visits.some(v=>v.place==='coho'));const a=Random.coordinates(across,start);assert.deepEqual(r.route.features[0].geometry.coordinates[0],[a.lng,a.lat]);assert.equal(r.route.features.length,2);
});
test('unknown old event destinations and malformed positions cannot fabricate map stops',()=>{
 const r=buildFootprints([{id:'old',place:'coho',startAt:start+1000,endAt:now},{id:'bad',place:'green',origin:{lat:NaN,lng:0},destination:library,startAt:start+1000,endAt:now}],{}, {},{},now);assert.equal(r.visits.length,0);assert.equal(r.route.features.length,0);
});
test('the private route uses session ownership and inactive avatars do not gain extrapolated footprints',async()=>{
 records=[];users.set('owner-a',{profile:{paused:true},life_enabled:true,life_state:{position:home,event:event('stopped','green',home,library,now-60000,now+3600000)},control:{}});
 const r=await todayFootprints('owner-a',now);assert.equal(r.visits.length,0);assert.deepEqual(r.position,home);assert.deepEqual(queries.at(-1).args,['owner-a',start,now]);assert(queries.at(-1).sql.includes('WHERE uid=$1'));
 const source=readFileSync(new URL('../src/index.mjs',import.meta.url),'utf8');assert(source.indexOf("app.use('/api',async")<source.indexOf("app.get('/api/diary/footprints'"));assert(source.includes('todayFootprints(req.identity.uid)'));
});
test('Stanford calendar follows both daylight-saving boundaries',()=>{for(const day of ['2026-03-08','2026-11-01']){const at=Life.instant(day,12*60),r=buildFootprints([],{}, {},{},at);assert.equal(r.day,day);}});
test('human takeover uses observed trail points and does not borrow a background plan',async()=>{
 const a={...library,at:now-90000,place:'green'},b={...coho,at:now-1000,place:'coho'},trail=[a,b];
 users.set('manual-owner',{profile:{},life_enabled:true,life_state:{position:library,event:event('unexecuted-plan','home',library,home,now-60000,now+3600000)},control:{mode:'human',activityKey:'walk',startedAt:now-100000,leaseUntil:now+60000,heartbeatUntil:now+60000,position:coho,trail}});
 const r=await todayFootprints('manual-owner',now);assert.deepEqual(r.visits.map(v=>v.place),['green','coho']);assert.equal(r.route.features.length,1);assert.deepEqual(r.route.features[0].geometry.coordinates,trail.map(p=>[p.lng,p.lat]));assert(!r.visits.some(v=>v.place==='evgr'));
});
test('a finished day snapshot clips at its own midnight and carries activity details, not the current position',()=>{
 const next=Life.instant('2026-10-16',600),midnight=Life.instant('2026-10-16',0),a=event('late-walk','green',home,library,midnight-60000,midnight+3600000),r=buildFootprints([a],{position:coho}, {},{},next,{day:'2026-10-15',uid:'owner'});
 assert.equal(r.day,'2026-10-15');assert.equal(r.asOf,midnight);assert.equal(r.position,null);assert(!r.visits.some(v=>v.place==='green'),'a destination reached tomorrow is not a visit today');const endpoint=Random.coordinates(a,midnight);assert.deepEqual(r.route.features[0].geometry.coordinates.at(-1),[endpoint.lng,endpoint.lat]);
});
test('multiple activities at one visit and a later return keep their actual people and separate times',()=>{
 const place={lat:library.lat,lng:library.lng},shared={...event('read','green',place,place,start+8*3600000,start+9*3600000),label:'一起自习',participants:['owner','friend'],source:'shared-activity'},solo={...shared,id:'read-on',participants:['owner'],startAt:start+9*3600000,endAt:start+10*3600000};
 const away=event('lunch','coho',coho,coho,start+10*3600000,start+11*3600000),back={...shared,id:'back',startAt:start+11*3600000,endAt:now};const r=buildFootprints([shared,solo,away,back],{}, {},{},now,{uid:'owner'});assert.deepEqual(r.visits.map(v=>v.place),['green','coho','green']);assert.equal(r.visits[0].activities.length,2);assert.deepEqual(r.visits[0].activities[0].participantIds,['friend']);assert.deepEqual(r.visits[0].activities[1].participantIds,[]);assert.equal(r.visits[2].activities[0].at,back.startAt);
});
