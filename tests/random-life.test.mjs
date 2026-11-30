import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Life,Random,current,cleanProfile,catalog} from '../lib/life.mjs';
import {canMeet,publicAvatar} from '../lib/community.mjs';
const noon=Life.instant('2026-10-13',840);
function fixture(uid,overrides={}){return {uid,profile:{name:uid,discoverable:true,autoSocial:true,language:'en'},control:{mode:'schedule'},avatar:{image:'fixture-image',appearance:{hairStyle:'long'}},life_state:{event:{id:uid,key:'walk',place:'oval',startAt:noon-60000,endAt:noon+60000,destination:{lat:37.43017,lng:-122.16926}}},...overrides};}
test('spontaneous activity pool has variety and never creates an advance day plan',()=>{
 const choices=Array.from({length:100},(_,i)=>Random.choose(noon,{curiosity:90},{},'seed-'+i,catalog.places));assert(new Set(choices.map(x=>x.key)).size>=15);assert(choices.every(x=>x.startAt===noon&&x.endAt>noon&&x.endAt<=noon+Random.travelMs(x.origin,x.destination)+75*60000));
});
test('confirmed sleep habits take priority over novelty',()=>{
 const midnight=Life.instant('2026-11-02',0),event=Random.choose(midnight,{lifePreferences:{wakeMinute:420,sleepMinute:1320}},{},'night',catalog.places);assert.equal(event.key,'sleep');assert.equal(event.endAt,Life.instant('2026-11-02',420));
});
test('recent repeats are less likely and hunger changes choices without a fixed meal time',()=>{
 const base=Random.candidates(noon,{}, {hunger:10},[]),hungry=Random.candidates(noon,{}, {hunger:95},['walk']);assert(hungry.find(x=>x.key==='meal').weight>base.find(x=>x.key==='meal').weight);assert(hungry.find(x=>x.key==='walk').weight<base.find(x=>x.key==='walk').weight);
});
test('gender is never derived from a photo; public permissions default off',()=>{
 const p=cleanProfile({photo:'fixture',gender:'model-guessed',discoverable:'true',autoSocial:'true'});assert.equal(p.gender,'undisclosed');assert.equal(p.pronouns,'name');assert.equal(p.discoverable,false);assert.equal(p.autoSocial,false);const confirmed=cleanProfile({gender:'female',pronouns:'she'});assert.equal(confirmed.gender,'female');assert.equal(confirmed.pronouns,'she');
});
test('a private home or either disabled encounter prevents a real-user meeting',()=>{
 const a=fixture('fixture-user-a'),b=fixture('fixture-user-b');assert(canMeet(a,b,noon));assert(!canMeet(a,{...b,profile:{...b.profile,discoverable:false}},noon));assert(!canMeet(a,{...b,life_state:{event:{...b.life_state.event,place:'home'}}},noon));assert(!canMeet(a,a,noon));
});
test('avatars beyond the encounter radius do not appear as nearby',()=>{
 const a=fixture('fixture-user-a'),b=fixture('fixture-user-b');b.life_state.event.destination.lat+=.002;assert(!canMeet(a,b,noon));
});
test('public avatar data excludes source questionnaires, original chat and identity fields',()=>{
 const u=fixture('fixture-user-a');Object.assign(u.profile,{questionnaire:{answers:Array(10).fill(2)},importSummary:'private fixture',bio:'private fixture',gender:'female',email:'fixture@example.invalid'});const pub=publicAvatar(u);for(const k of ['questionnaire','importSummary','bio','gender','email'])assert(!(k in pub));
});
test('virtual movement interpolates in wall time and stays at the destination once arrived',()=>{
 const e={startAt:noon,origin:{lat:37.430,lng:-122.169},destination:{lat:37.431,lng:-122.170},key:'walk'};assert.deepEqual(Random.coordinates(e,noon),e.origin);assert.deepEqual(Random.coordinates(e,noon+3600000),e.destination);
});
test('late-night and daytime sleep routines remain selectable and cross midnight correctly',()=>{
 const p=cleanProfile({lifePreferences:{wakeMinute:645,sleepMinute:135}});
 assert.equal(Life.bounds(p).sleep,135);assert(!Random.night(Life.instant('2026-10-13',30),p));assert(Random.night(Life.instant('2026-10-13',180),p));
 assert.equal(Random.choose(Life.instant('2026-10-13',180),p,{},'late-night',catalog.places).endAt,Life.instant('2026-10-13',645));
 const shift=cleanProfile({lifePreferences:{wakeMinute:960,sleepMinute:480}});assert(Random.night(Life.instant('2026-10-13',720),shift));assert(!Random.night(Life.instant('2026-10-13',1380),shift));
 assert.throws(()=>cleanProfile({lifePreferences:{wakeMinute:300,sleepMinute:300}}));
});
