import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import * as Meals from '../lib/meals.mjs';
import {encounterOverlay,finishChat,holdUntil} from '../lib/activity-hold.mjs';

const users=new Map(),records=new Map();
async function query(sql,a=[]){
 if(sql.startsWith('SELECT * FROM parallel_runtime_users'))return {rows:[users.get(a[0])],rowCount:1};
 if(sql.startsWith('UPDATE parallel_users SET life_state=$2')){const u=users.get(a[0]);u.life_state=a[1];u.control=a[2]||u.control;}
 if(sql.startsWith('INSERT INTO parallel_events'))records.set(a[0]+'|'+a[1],a[2]);
 return {rows:[],rowCount:0};
}
mock.module('../lib/db.mjs',{exports:{database:()=>({query}),transaction:fn=>fn({query}),user:async id=>users.get(id),addStory:async()=>{}}});
const {Life,Random,catalog,collectLife,nextEvent,current}=await import('../lib/life.mjs');
const profile={language:'en',lifePreferences:{wakeMinute:420,sleepMinute:1380}},home=Random.home(catalog.places),day='2026-10-14',minute=60000;
function fixture(uid,p=profile,date=day){const start=Life.instant(date,420),u={uid,profile:p,control:{mode:'schedule'},life_enabled:true,autopilot:{enabled:true},life_state:{position:home,needs:{energy:80,hunger:25,social:55}}};u.life_state.event=nextEvent(u,start,u.life_state,uid);users.set(uid,u);return u;}

test('daily meal draws cover the requested windows and durations, vary by owner/day and keep breakfast optional',()=>{
 const lunch=new Set(),dinner=new Set(),duration=new Set();let breakfasts=0;
 for(let i=0;i<150;i++){const slots=Meals.schedule('meal-fixture-'+i,day,profile,catalog.places);for(const slot of ['lunch','dinner']){const m=slots.find(x=>x.slot===slot);assert(m);const c=Life.clock(m.targetAt),value=c.hour*60+c.minute;assert(value>=Meals.WINDOWS[slot][0]&&value<Meals.WINDOWS[slot][1]);assert(m.minutes>=20&&m.minutes<=120);(slot==='lunch'?lunch:dinner).add(value);duration.add(m.minutes);}if(slots.some(x=>x.slot==='breakfast'))breakfasts++;}
 assert(lunch.size>70&&dinner.size>70&&duration.size>70);assert(breakfasts>20&&breakfasts<130);
 const a=Meals.schedule('meal-stable',day,profile,catalog.places);assert.deepEqual(a,Meals.schedule('meal-stable',day,{...profile,language:'zh'},catalog.places));assert.notDeepEqual(a,Meals.schedule('meal-stable','2026-10-15',profile,catalog.places));
});

test('eating time excludes the walk, accumulates once, and completes only after twenty real minutes',()=>{
 const m=Meals.schedule('meal-travel',day,profile,catalog.places).find(x=>x.slot==='lunch'),origin=home,start=m.targetAt-Random.travelMs(origin,m.destination),e=Meals.eventFor(m,profile,{},start,origin);
 assert.equal(e.meal.arrivalAt,m.targetAt);assert(e.endAt-e.meal.arrivalAt>=20*minute&&e.endAt-e.meal.arrivalAt<=120*minute);
 assert.equal(Meals.track({},e,e.meal.arrivalAt-1).meals,undefined);
 let s=Meals.track({},e,e.meal.arrivalAt+19*minute);assert.equal(s.meals[m.id].done,false);s=Meals.track(s,e,e.meal.arrivalAt+20*minute);assert(s.meals[m.id].done);const before=s.meals[m.id].eatenMs;assert.equal(Meals.track(s,e,e.meal.arrivalAt+20*minute).meals[m.id].eatenMs,before);
});

test('twenty offline avatars each finish lunch and dinner in their windows, without any model or browser',async()=>{
 for(let i=0;i<20;i++){const u=fixture('all-day-meals-'+i),start=Life.instant(day,420),end=Life.instant(day,1380);for(let t=start;t<=end;t+=minute)await collectLife(u.uid,t);
  for(const slot of ['lunch','dinner']){const m=u.life_state.meals?.[day+'-'+slot];assert(m?.done,u.uid+' missing '+slot);const c=Life.clock(m.at),at=c.hour*60+c.minute;assert(at>=Meals.WINDOWS[slot][0]&&at<Meals.WINDOWS[slot][1],u.uid+' '+slot+' at '+at);assert(m.eatenMs>=20*minute);}
  const meals=[...records].filter(([key])=>key.startsWith(u.uid+'|')).map(([,e])=>e).filter(e=>e.source==='daily-meal');for(const e of meals){const eating=e.endAt-e.meal.arrivalAt;assert(eating>=20*minute&&eating<=120*minute,u.uid+' eating duration '+eating);}
 }
});

test('a long offline catch-up remembers completed meals on both days instead of rerolling or duplicating them',async()=>{
 const u=fixture('meal-catch-up',profile,'2026-10-31');await collectLife(u.uid,Life.instant('2026-11-01',1380));
 for(const date of ['2026-10-31','2026-11-01'])for(const slot of ['lunch','dinner'])assert(u.life_state.meals?.[date+'-'+slot]?.done,date+' '+slot);
 const count=records.size;await collectLife(u.uid,Life.instant('2026-11-01',1380));assert.equal(records.size,count);
});

test('a chat overlay keeps the actual meal, ledger identity and full meal duration even after silence',()=>{
 const m=Meals.schedule('meal-overlay',day,profile,catalog.places).find(x=>x.slot==='lunch'),e=Meals.eventFor(m,profile,{},m.targetAt,m.destination),chat=encounterOverlay(e,{id:'chat',source:'shared-activity',key:'social',chatting:true,endAt:e.endAt+90*minute},e.startAt+minute);
 assert.equal(chat.key,'meal');assert.equal(chat.meal.id,m.id);assert.equal(chat.endAt,e.endAt);assert.equal(finishChat(chat,e.startAt+2*minute).endAt,e.endAt);assert(holdUntil(chat)>=e.startAt+20*minute);
});

test('a genuine accepted shared lunch counts toward the meal requirement without inventing a second meal',()=>{
 const start=Life.instant(day,740),at=catalog.places.find(p=>p.id==='coho'),event={id:'accepted-meal',key:'meal',source:'shared-activity',startAt:start,endAt:start+30*minute,origin:at,destination:at};
 const s=Meals.track({},event,start+25*minute);assert(s.meals[day+'-lunch'].done);assert(!Meals.pending('shared-lunch',profile,s,start+25*minute,catalog.places).some(m=>m.slot==='lunch'));
});

test('owner pause and active human control retain authority over mandatory meal automation',async()=>{
 const u=fixture('meal-owner-control'),m=Meals.schedule(u.uid,day,profile,catalog.places).find(x=>x.slot==='lunch'),before=JSON.stringify(u.life_state);u.profile={...profile,paused:true};await collectLife(u.uid,m.targetAt);assert.equal(JSON.stringify(u.life_state),before);u.profile=profile;u.control={mode:'human',activityKey:'walk',place:'oval',position:home,startedAt:m.targetAt-minute,leaseUntil:m.targetAt+minute};await collectLife(u.uid,m.targetAt);assert.equal(current(u,m.targetAt).controller,'human');assert.notEqual(u.life_state.event.source,'daily-meal');
});

test('early home habits keep dinner private, and the draw leaves enough awake time to eat',()=>{
 const p={language:'zh',bio:'I stay home after 6 pm.',lifePreferences:{wakeMinute:420,sleepMinute:1200}},m=Meals.schedule('early-dinner',day,p,catalog.places).find(x=>x.slot==='dinner');assert(m);const e=Meals.eventFor(m,p,{},m.targetAt,m.destination);assert(e.endAt<=Life.instant(day,1200));if(m.targetAt>=Life.instant(day,1080))assert.equal(m.place,'home');
});
