import {ENGINE_VERSION} from '../lib/version.mjs';
import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
const now=Date.UTC(2026,9,14,18,0,0);mock.method(Date,'now',()=>now);
let meta=null,tail=Promise.resolve(),starts=[],failStart=false,pauseBeforeClaim=null;const people=[];
const query=async(sql,args=[])=>{
 if(sql.startsWith('SELECT value'))return {rows:meta?[{value:JSON.stringify(meta)}]:[]};
 if(sql.startsWith('INSERT INTO parallel_meta')||sql.startsWith('UPDATE parallel_meta SET value')){meta=JSON.parse(args[0]);return {rows:[],rowCount:1};}
 if(sql.startsWith('SELECT uid,autopilot')){const rows=people.filter(x=>x.autopilot.enabled&&x.life_enabled&&!x.profile.paused&&((x.autopilot.engineVersion||0)<ENGINE_VERSION||(x.autopilot.nextTickAt||0)+180000<now)).map(x=>structuredClone(x));if(pauseBeforeClaim){people.find(x=>x.uid===pauseBeforeClaim).profile.paused=true;pauseBeforeClaim=null;}return {rows};}
 if(sql.startsWith('UPDATE parallel_users')){const p=people.find(x=>x.uid===args[0]),claim=sql.includes('RETURNING uid');if(p&&(p.autopilot.generation||'')===args[2]&&(!claim||(p.autopilot.enabled&&p.life_enabled&&!p.profile.paused))){Object.assign(p.autopilot,JSON.parse(args[1]));return {rows:[{uid:p.uid}],rowCount:1};}return {rows:[],rowCount:0};}
 if(sql.startsWith('DELETE FROM parallel_meta')&&meta?.generation===args[0])meta=null;
 return {rows:[],rowCount:1};
};
mock.module('../lib/db.mjs',{exports:{database:()=>({query}),user:async uid=>people.find(p=>p.uid===uid),addStory:async()=>{},transaction:fn=>{const p=tail.then(()=>fn({query}));tail=p.catch(()=>{});return p;}}});
mock.module('workflow/api',{exports:{start:async(fn,args)=>{starts.push({name:fn.name,args});if(failStart&&fn.name==='cloudLife')throw Error('temporary dispatch failure');return {runId:'fixture-run'};}}});
mock.module('../workflows/world.mjs',{exports:{worldSupervisor:async function worldSupervisor(){}}});
mock.module('../workflows/life.mjs',{exports:{cloudJob:async()=>{},cloudLife:async function cloudLife(){}}});
const {ensureWorldScheduler,superviseWorld}=await import('../lib/scheduler.mjs');
test('concurrent app starts create only one cloud supervisor, without a browser heartbeat',async()=>{await Promise.all([ensureWorldScheduler(),ensureWorldScheduler(),ensureWorldScheduler()]);assert.equal(starts.filter(x=>x.name==='worldSupervisor').length,1);assert(meta.generation);});
test('the autonomous supervisor repairs stalled opted-in tasks while leaving sleeping, paused and disabled users alone',async()=>{
 people.push(...[['stalled',true,true,false,now-240001],['sleeping',true,true,false,now+3600000],['paused',true,true,true,now-240001],['disabled',false,true,false,now-240001]].map(([uid,enabled,life_enabled,paused,nextTickAt])=>({uid,life_enabled,profile:{paused},autopilot:{enabled,generation:'old-'+uid,engineVersion:ENGINE_VERSION,nextTickAt}})));
 assert(await superviseWorld(meta.generation));assert.deepEqual(starts.filter(x=>x.name==='cloudLife').map(x=>x.args[0]),['stalled']);assert.notEqual(people[0].autopilot.generation,'old-stalled');assert.equal(meta.nextTickAt,now+60000);
 const count=starts.length;assert(!await superviseWorld('retired-supervisor'));assert.equal(starts.length,count);
});
test('a first run with no generation can start, and a temporary dispatch failure retries without losing owner intent',async()=>{
 const u={uid:'first-start',life_enabled:true,profile:{paused:false},autopilot:{enabled:true,engineVersion:0,nextTickAt:0}};people.push(u);failStart=true;await superviseWorld(meta.generation);assert(u.autopilot.enabled&&u.life_enabled);assert.equal(u.autopilot.engineVersion,0);assert.equal(u.autopilot.generation,'');
 failStart=false;await superviseWorld(meta.generation);assert.equal(u.autopilot.engineVersion,ENGINE_VERSION);assert(u.autopilot.generation);assert.equal(starts.filter(x=>x.name==='cloudLife'&&x.args[0]===u.uid).length,2);
});
test('a pause arriving after worker selection prevents the stale start claim',async()=>{
 people.push({uid:'pause-race',life_enabled:true,profile:{paused:false},autopilot:{enabled:true,engineVersion:0,nextTickAt:0,generation:''}});pauseBeforeClaim='pause-race';await superviseWorld(meta.generation);assert.equal(starts.filter(x=>x.name==='cloudLife'&&x.args[0]==='pause-race').length,0);assert(people.at(-1).profile.paused);assert.equal(people.at(-1).autopilot.generation,'');
});
