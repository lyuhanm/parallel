import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textCost, period, TEXT_RESERVE, LIMIT } from '../lib/budget.mjs';
import { cleanProfile, Life, current, activeHuman, decisionEnd } from '../lib/life.mjs';
test('conservative reservation covers model maximum with cache write and long context rates',()=>{
  assert.equal(textCost({input_tokens:1050000,output_tokens:600}).booked,TEXT_RESERVE);
  assert(TEXT_RESERVE<LIMIT);
  assert.throws(()=>textCost({input_tokens:1050001,output_tokens:1}));
  assert.throws(()=>textCost({input_tokens:1,output_tokens:601}));
  assert.throws(()=>textCost({input_tokens:1,output_tokens:-1}));
  assert.throws(()=>textCost({}));
});
test('cached usage cannot make conservative accounting negative',()=>{
  const cost=textCost({input_tokens:100,output_tokens:10,input_tokens_details:{cached_tokens:10000}});
  assert.equal(cost.booked,17500);assert.equal(cost.estimated,6000);
});
test('weekly period rolls at Stanford Monday midnight across DST',()=>{
  const sunday=Life.instant('2026-11-01',1439),monday=Life.instant('2026-11-02',0);
  assert.equal(period(sunday).start,'2026-10-26');assert.equal(period(monday).start,'2026-11-02');
  assert.equal(period(sunday).resetsAt,new Date(monday).toISOString());
});
test('source photos and arbitrary fields never enter profile storage',()=>{
  const p=cleanProfile({name:'test',photo:'secret-photo',animeAvatar:'image',key:'secret-key',paused:true});
  assert(!('photo'in p));assert(!('animeAvatar'in p));assert(!('key'in p));assert(p.paused);
});
test('profiles default to English and retain an explicit Chinese preference',()=>{
  assert.equal(cleanProfile({}).language,'en');
  assert.equal(cleanProfile({language:'en'}).language,'en');
  assert.equal(cleanProfile({language:'zh'}).language,'zh');
});
test('malformed routines cannot poison the real-time clock',()=>{
  assert.throws(()=>cleanProfile({lifePreferences:{wakeMinute:'not-time',sleepMinute:1300}}));
  assert.throws(()=>cleanProfile({lifePreferences:{wakeMinute:450,sleepMinute:1500}}));
  assert.throws(()=>cleanProfile({extro:'not-number'}));
});
test('questionnaire answers become actual personality and habit labels for the model',()=>{
  const p=cleanProfile({questionnaire:{answers:Array(10).fill(0)},personality:{summary:'untrusted supplied interpretation'}});
  assert.equal(Object.keys(p.personality.preferences).length,10);
  assert(p.personality.groups['性格'].length>0);assert(p.personality.groups['交流方式'].length>0);assert(p.personality.groups['生活习惯'].length>0);
  assert.notEqual(p.personality.summary,'untrusted supplied interpretation');
  assert.throws(()=>cleanProfile({questionnaire:{answers:[0]}}));
  assert.throws(()=>cleanProfile({questionnaire:{answers:Array(10).fill(-1)}}));
});
test('active human lease wins over cloud AI activity and expires in real time',()=>{
  const now=Life.instant('2026-10-13',840),u={profile:{},control:{mode:'human',activityKey:'meal',startedAt:now,leaseUntil:now+60000},life_state:{event:{id:'fixture',key:'sport',place:'aoerc',startAt:now,endAt:now+300000,source:'ai-decision',destination:{lat:37.42446,lng:-122.17964}}}};
  assert.equal(current(u,now).key,'meal');assert(activeHuman(u,now));assert(!activeHuman(u,now+60001));assert.equal(current(u,now+60001).key,'sport');
});
test('AI decision cannot survive its expiry',()=>{
  const now=Life.instant('2026-10-13',840),u={profile:{},control:{},life_state:{event:{key:'travel',place:'paloalto',startAt:now-60000,endAt:now-1,source:'ai-decision'}}};
  assert.notEqual(current(u,now).source,'ai-decision');assert(current(u,now).endAt>now);
});
test('a short walking transition does not truncate a new thirty-minute life decision',()=>{
  const now=Life.instant('2026-10-13',973),u={profile:{},control:{},autopilot:{}};
  assert.equal(decisionEnd(u,now,30*60000),now+30*60000);
  const bedtime=Life.instant('2026-10-13',1345);
  assert(decisionEnd(u,bedtime,30*60000)<Life.instant('2026-10-13',1350),'reserve time to return to EVGR instead of filling the evening until bedtime');
});
test('taking control expires when an offline browser stops its heartbeat',()=>{
 const now=Date.now(),u={control:{mode:'human',leaseUntil:now+3600000,heartbeatUntil:now+90000}};assert(activeHuman(u,now));assert(!activeHuman(u,now+90001));
});
test('creative activity names survive status rendering rather than becoming a fixed category label',()=>{
 const now=Date.now(),u={uid:'fixture',profile:{},control:{},life_state:{event:{id:'custom',key:'social',label:'Trading improvised film endings',en:'Trading improvised film endings',place:'coho',reason:'Trying a playful storytelling challenge',startAt:now,endAt:now+60000,destination:{lat:37.42,lng:-122.17},source:'ai-decision'}}};assert.equal(current(u,now).label,'Trading improvised film endings');
});
test('a travelling avatar walks before reaching an indoor destination',()=>{
 const now=Date.now(),u={uid:'traveller',profile:{language:'en'},control:{},life_state:{event:{id:'journey',key:'study',label:'Reading poetry',en:'Reading poetry',place:'green',startAt:now,endAt:now+3600000,origin:{lat:37.43,lng:-122.17},destination:{lat:37.427,lng:-122.167},source:'ai-decision'}}};
 assert.equal(current(u,now).key,'walk');assert(current(u,now).transit);assert.equal(current(u,now+600000).key,'study');assert.equal(current(u,now+600000).label,'Reading poetry');
});
