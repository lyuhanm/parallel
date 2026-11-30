import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
const now=Date.UTC(2026,9,13,21,0,0);mock.method(Date,'now',()=>now);const u={uid:'offline-user-fixture',profile:{aiConsent:{version:'2026-10-14.1',profile:true,images:true},name:'Offline',autoSocial:true,discoverable:true},control:{mode:'schedule'},life_enabled:true,autopilot:{enabled:true,generation:'offline-generation'},life_state:{event:{id:'in-progress',key:'walk',place:'oval',startAt:now-60000,endAt:now+3600000,source:'ai-decision',destination:{lat:37.43,lng:-122.169}}}};
// The fixture has no browser, online flag, heartbeat, or frontend request.
const query=async(sql,args=[])=>{if(sql.startsWith('UPDATE parallel_users SET life_state')){u.life_state=args[1];u.control=args[2];}return {rows:sql.startsWith('SELECT * FROM parallel_runtime_users')?[u]:[],rowCount:1};};
mock.module('../lib/db.mjs',{exports:{database:()=>({query}),user:async()=>u,transaction:fn=>fn({query}),stories:async()=>[],addStory:async()=>{}}});
mock.module('../lib/budget.mjs',{exports:{MODEL:'fixture',budget:async()=>({canRequest:true}),reserve:async()=>{throw Error('No model call should be needed during an existing activity');},settle:async()=>{},failedCharge:async()=>{},textCost:()=>({})}});
const encounters=[];
mock.module('../lib/community.mjs',{exports:{nearby:async()=>[{id:'nearby-offline-user',human:false,autonomous:true,autoSocial:true}],worldAvatars:async()=>[],peerExchange:async(...args)=>{encounters.push(args);return {};},peerReply:async()=>{},meetings:async()=>[],activeDialoguePeer:async()=>null}});
mock.module('../lib/diary.mjs',{exports:{closeDay:async()=>{}}});
const {lifeTick,lifeDelay}=await import('../lib/engine.mjs');
test('offline cloud wake checks nearby peers DURING a current activity and schedules the next minute',async()=>{const result=await lifeTick(u.uid,u.autopilot.generation);assert.equal(encounters.length,1);assert.equal(encounters[0][2].peerId,'nearby-offline-user');assert.equal(result.delayMs,60000);assert(result.active);});
test('a stopped generation or human takeover prevents autonomous contact',async()=>{const before=encounters.length;assert.deepEqual(await lifeTick(u.uid,'old-generation'),{active:false});u.control={mode:'human',leaseUntil:Date.now()+60000};assert.equal((await lifeTick(u.uid,u.autopilot.generation)).delayMs,30000);assert.equal(encounters.length,before);assert.equal(lifeDelay(u),30000);});

test('revoked profile permission prevents all new automatic exchanges while free cloud life keeps waking',async()=>{u.control={mode:'schedule'};u.profile.aiConsent.profile=false;const before=encounters.length,result=await lifeTick(u.uid,u.autopilot.generation);assert(result.active);assert.equal(result.delayMs,60000);assert.equal(encounters.length,before);u.profile.aiConsent.profile=true;});
