import {test,mock} from 'node:test';import assert from 'node:assert/strict';
const now=Date.UTC(2026,9,14,19),at={lat:37.424,lng:-122.17};mock.method(Date,'now',()=>now);
let archived=0;const u={uid:'fixture-meeting-hold',profile:{language:'en'},control:{mode:'schedule'},life_enabled:true,autopilot:{enabled:true},last_seen_at:new Date(now),life_state:{event:{id:'long-study',key:'study',place:'green',source:'ai-decision',startAt:now-30*60000,endAt:now-60000,origin:at,destination:at}}};
async function query(sql,args=[]){let rows=[];if(sql.startsWith('SELECT * FROM parallel_runtime_users'))rows=[u];else if(sql.startsWith('SELECT place,at FROM parallel_meetings'))rows=[{place:'green',at:now+5*60000}];else if(sql.startsWith('UPDATE parallel_users SET life_state=$2'))u.life_state=args[1];else if(sql.startsWith('INSERT INTO parallel_events'))archived++;return {rows,rowCount:rows.length};}
mock.module('../lib/db.mjs',{exports:{database:()=>({query}),transaction:fn=>fn({query}),user:async()=>u,addStory:async()=>{}}});
const {collectLife}=await import('../lib/life.mjs');
test('an approaching agreed meetup extends the current activity instead of creating a one-minute filler',async()=>{await collectLife(u.uid,now);assert.equal(u.life_state.event.id,'long-study');assert(u.life_state.event.endAt>now);assert.equal(archived,0);});

test('waiting for a participant with a longer commitment keeps the current activity rather than making a short filler',async()=>{u.life_state.event.endAt=now-60000;u.life_state.pendingTogether={startAt:now+4*60000,event:{id:'accepted-together'}};await collectLife(u.uid,now);assert.equal(u.life_state.event.id,'long-study');assert.equal(u.life_state.event.endAt,now+4*60000);assert.equal(archived,0);});
