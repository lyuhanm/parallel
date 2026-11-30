import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
const users=new Map(),events=[],interrupted=[];
const query=async(sql,args=[])=>{
 if(sql.startsWith('SELECT * FROM parallel_runtime_users'))return {rows:[users.get(args[0])],rowCount:1};
 if(sql.startsWith('UPDATE parallel_users SET life_state=')){const u=users.get(args[0]);u.life_state=args[1];u.control=args[2];}
 if(sql.startsWith('INSERT INTO parallel_events')){assert(/^[-0-9]+$/.test(String(args[3]))&&/^[-0-9]+$/.test(String(args[4])),'Postgres bigint timestamps must not contain decimal fractions');events.push(args[2]);}
 if(sql.startsWith('UPDATE parallel_dialogues'))interrupted.push(args[0]);
 return {rows:[],rowCount:1};
};
mock.module('../lib/db.mjs',{exports:{database:()=>({query}),user:async id=>users.get(id),transaction:fn=>fn({query}),addStory:async()=>{}}});
const {Random,Life,catalog,collectLife,current}=await import('../lib/life.mjs');
const p={language:'en',lifePreferences:{wakeMinute:540,sleepMinute:30}},home=Random.home(catalog.places),dish=catalog.places.find(p=>p.id==='dish');
test('walk home begins early enough for the distance, then waits indoors until the exact wake time',()=>{
 const evening=Life.instant('2026-10-13',1380),leave=Random.returnBy(evening,p,dish,catalog.places);
 const returning=Random.choose(leave,p,{position:dish},'far-away',catalog.places);
 assert.equal(returning.source,'routine-return');assert.deepEqual(Random.coordinates(returning,leave),{lat:dish.lat,lng:dish.lng});
 assert.equal(returning.endAt,Life.instant('2026-10-14',20));
 const windDown=Random.choose(returning.endAt,p,{position:home},'arrived',catalog.places);assert.equal(windDown.source,'routine-wind-down');assert.equal(windDown.place,'home');assert.equal(windDown.endAt,Life.instant('2026-10-14',30));
 const sleeping=Random.choose(windDown.endAt,p,{position:home},'bedtime',catalog.places);assert.equal(sleeping.key,'sleep');assert.equal(sleeping.endAt,Life.instant('2026-10-14',540));assert.deepEqual(Random.coordinates(sleeping,sleeping.endAt-1),{lat:home.lat,lng:home.lng});
 assert(!Random.night(sleeping.endAt,p));assert.notEqual(Random.choose(sleeping.endAt,p,{position:home},'wake',catalog.places).key,'sleep');
});
test('turning on autonomy too late walks home rather than teleporting or declaring sleep outdoors',()=>{
 const late=Life.instant('2026-10-14',45),e=Random.choose(late,p,{position:dish},'late',catalog.places);assert.equal(e.key,'walk');assert.equal(e.place,'evgr');assert.equal(e.source,'routine-return');assert(Random.travelMs(Random.coordinates(e,late+1000),home)>60000);
 const atHome=Random.choose(e.endAt,p,{position:Random.coordinates(e,e.endAt)},'home',catalog.places);assert.equal(atHome.key,'sleep');assert.equal(atHome.place,'home');
});
test('daytime sleep and the daylight-saving transition keep the avatar indoors without a 24-hour-clock shortcut',()=>{
 for(const profile of [p,{lifePreferences:{wakeMinute:960,sleepMinute:480}}]){
  const start=Life.instant('2026-10-31',0);let now=start,previous={position:home};
  for(let i=0;i<220&&now<Life.instant('2026-11-03',0);i++){
   const e=Random.choose(now,profile,previous,'dst-'+i,catalog.places);assert(e.endAt>now);
   if(Random.night(now,profile)){assert.equal(e.key,'sleep');assert.equal(e.place,'home');assert.deepEqual(Random.coordinates(e,now),{lat:home.lat,lng:home.lng});}
   previous={position:Random.coordinates(e,e.endAt),event:e};now=e.endAt;
  }
  assert(now>=Life.instant('2026-11-03',0));
 }
});
test('cloud collection interrupts a long conversation for the walk home, even without a browser',async()=>{
 const bedtime=Life.instant('2026-10-14',30),now=Random.returnBy(bedtime-3600000,p,dish,catalog.places),u={uid:'routine-offline-fixture',profile:p,control:{mode:'schedule'},life_enabled:true,life_state:{event:{id:'old-shared',key:'social',place:'dish',source:'shared-activity',chatting:true,participants:['me','other'],origin:dish,destination:dish,startAt:now-60000,endAt:bedtime+600000}},autopilot:{enabled:true}};users.set(u.uid,u);
 await collectLife(u.uid,now);assert.equal(current(u,now).source,'routine-return');assert.equal(current(u,now).key,'walk');assert(interrupted.includes(u.uid));assert.equal(events.at(-1).endAt,now);assert.deepEqual(current(u,now).position,{lat:dish.lat,lng:dish.lng});
 await collectLife(u.uid,bedtime);assert.equal(current(u,bedtime).key,'sleep');assert.equal(current(u,bedtime).place,'home');
 await collectLife(u.uid,Life.instant('2026-10-14',539));assert.equal(current(u,Life.instant('2026-10-14',539)).key,'sleep');
});
test('an expired overnight sleep is backfilled from wake time instead of extending sleep through the whole day',async()=>{
 const sleepAt=Life.instant('2026-10-14',30),wakeAt=Life.instant('2026-10-14',540),u={uid:'wake-catchup-fixture',profile:p,control:{mode:'schedule'},life_enabled:true,life_state:{event:Random.choose(sleepAt,p,{position:home},'catchup',catalog.places)}};users.set(u.uid,u);
 await collectLife(u.uid,Life.instant('2026-10-14',840));assert.equal(events.find(e=>e.id==='routine-catchup').endAt,wakeAt);assert(u.life_state.event.startAt>=wakeAt);assert(!Random.night(u.life_state.event.startAt,p));
});

test('an explicit no-outings habit returns home earlier than bedtime without treating unrelated prose as a restriction',()=>{const profile={...p,bio:'\u665a\u4e0a\u5341\u4e00\u70b9\u540e\u4e0d\u518d\u51fa\u95e8\u3002'};assert.equal(Random.homeBy(profile),1380);const homeTime=Life.instant('2026-10-13',1380);assert.equal(Random.choose(homeTime,profile,{position:home},'curfew',catalog.places).source,'routine-wind-down');assert.equal(Random.choose(homeTime,profile,{position:dish},'curfew-late',catalog.places).source,'routine-return');assert.equal(Random.homeBy({...p,bio:"I stay home after 11 pm."}),1380);assert.equal(Random.homeBy({...p,bio:"I watch films at 11 pm."}),30);assert.equal(Random.homeBy({...p,bio:'\u665a\u4e0a23:15\u540e\u7559\u5728\u5bbf\u820d'}),1395);assert(!Random.atHomeTime(Life.instant('2026-10-14',540),profile));});

test('previously saved fractional walking timestamps are safely archived as integer milliseconds without losing the activity',async()=>{const now=Life.instant('2026-10-14',40),u={uid:'legacy-fractional-fixture',profile:p,control:{mode:'schedule'},life_enabled:true,life_state:{event:{id:'old-fractional-walk',key:'walk',place:'evgr',source:'routine-return',residence:true,startAt:now-20*60000+.21,endAt:now-10*60000+.74,origin:home,destination:home}}};users.set(u.uid,u);await collectLife(u.uid,now);const record=events.find(e=>e.id==='old-fractional-walk');assert(record);assert(Number.isSafeInteger(record.startAt));assert(Number.isSafeInteger(record.endAt));assert.equal(record.endAt,Math.round(now-10*60000+.74));assert.equal(current(u,now).key,'sleep');const next=Random.choose(now+.345,p,{position:dish},'integer-clock',catalog.places);assert(Number.isSafeInteger(next.startAt)&&Number.isSafeInteger(next.endAt));assert(Number.isSafeInteger(Random.activityEnd(now,p,12.12345*60000,catalog.places,home)));});
