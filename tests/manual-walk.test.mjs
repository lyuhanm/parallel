import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import entries from '../lib/walk-entries.json' with {type:'json'};

// In-memory user rows only. No credentials, real accounts or live requests.
let now=Date.UTC(2026,9,14,21),row;
mock.method(Date,'now',()=>now);
async function query(sql,args){
 assert.equal(args[0],row.uid);
 if(sql.startsWith('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE'))return {rows:[structuredClone(row)]};
 if(sql.startsWith('UPDATE parallel_users SET control=$2'))row.control=args[1];
 else if(sql.startsWith('UPDATE parallel_users SET life_state=$2,control=$3'))row.life_state=args[1];
 else if(!sql.startsWith('INSERT INTO parallel_events'))throw Error('Unexpected fixture query: '+sql);
 return {rows:[],rowCount:1};
}
mock.module('../lib/db.mjs',{exports:{transaction:fn=>fn({query}),user:async()=>row,database:()=>({query}),addStory:async()=>{}}});
mock.module('../lib/engine.mjs',{exports:{ask:async()=>assert.fail('No model calls'),jsonOutput:JSON.parse}});
const {catalog,current,moveAvatar,setControl,Random}=await import('../lib/life.mjs');
const {publicAvatar,canMeet}=await import('../lib/community.mjs');
const door=Random.EVGR,path={lat:37.42628,lng:-122.157795};
const point=id=>{const {lat,lng}=catalog.places.find(p=>p.id===id);return {lat,lng};};
function setup(patch={}){
 row={uid:'walk-test',profile:{discoverable:true},life_enabled:true,autopilot:{enabled:true},
  control:{mode:'human',activityKey:'rest',place:'home',position:door,version:7,startedAt:now-1000,leaseUntil:now+3600000,heartbeatUntil:now+90000,...patch},
  life_state:{event:{id:'prior',key:'sleep',place:'home',startAt:now-60000,endAt:now+60000,
   residence:true,transit:true,chatting:true,participants:['another'],conversationId:'old',
   setting:'karaoke',origin:point('green'),destination:door}}};
}
const move=action=>moveAvatar(row.uid,{version:7,...action});

test('leaving the room uses the public path, drops stale AI state and keeps the same takeover',async()=>{
 setup({position:{lat:37.40012,lng:-122.18019}});
 const peer={...row,uid:'nearby',control:{...row.control,place:'evgr',position:path,activityKey:'walk'}};
 assert.equal(canMeet(row,peer),false);
 assert.deepEqual(publicAvatar(row).position,door);
 await assert.rejects(move({dx:1,dz:0}),{status:409});
 const {leaseUntil,heartbeatUntil}=row.control;
 const result=await move({transition:'exit'});
 assert.deepEqual(result,{movedAt:now,version:7,activityKey:'walk',position:path,place:'evgr'});
 assert.equal(row.control.leaseUntil,leaseUntil);assert.equal(row.control.heartbeatUntil,heartbeatUntil);
 const activity=current(row);
 assert.equal(activity.id,'human-'+row.control.startedAt);
 assert.equal(activity.key,'walk');assert.equal(activity.place,'evgr');
 for(const name of ['residence','transit','chatting','participants','conversationId','setting','origin','destination'])
  assert.equal(activity[name],undefined,name);
 assert.equal(canMeet(row,peer),true);
 assert.deepEqual(publicAvatar(row).position,path);
 now+=200;
 const home=await move({transition:'home'});
 assert.deepEqual(home,{movedAt:now,version:7,activityKey:'rest',position:door,place:'home'});
 assert.equal(publicAvatar(row).atHome,true);
 assert.equal(publicAvatar(row).place,'evgr');
 assert.equal(canMeet(row,peer),false);
 assert.ok(row.control.trail.every(p=>p.place==='evgr'));
});

test('public exits use the closest walkable entrance and walking updates landmarks beyond the old scene',async()=>{
 const green=point('green');
 setup({place:'green',activityKey:'study',position:green});
 const result=await move({transition:'exit'});
 assert.deepEqual(result,{movedAt:now,position:entries.green,place:'green',activityKey:'walk',version:7});
 now+=200;
 const step=await move({dx:3,dz:4});
 assert.deepEqual(step.position,{lng:entries.green.lng+3/88000,lat:entries.green.lat-4/111000});
 // Walk from the library to the residence without entering anyone's room.
 const {lat,lng}=step.position,dx=(door.lng-lng)*88000,dz=(lat-door.lat)*111000;
 const count=Math.ceil(Math.hypot(dx,dz)/12);
 for(let i=0;i<count;i++){
  now+=600;
  const next=await move({dx:dx/count,dz:dz/count});
  assert.notEqual(next.place,'home');
 }
 assert.equal(row.control.place,'evgr');
 assert.equal(row.control.trail.at(-1).place,'evgr');
 assert.equal(publicAvatar(row).atHome,false);
});

test('room access checks the authoritative position, including when requesting control again',async()=>{
 setup({place:'evgr',activityKey:'walk',position:{...door,lng:door.lng+35.01/88000}});
 await assert.rejects(move({transition:'home',position:door}),{status:400});
 await assert.rejects(setControl(row.uid,{enabled:true,control:{mode:'human',version:8,activityKey:'rest',place:'home',position:door}}),{status:400});
 assert.equal(row.control.place,'evgr');
 row.control.position={...door,lng:door.lng+35/88000};
 assert.equal((await move({transition:'home'})).place,'home');
});

test('the map may still choose a public landmark without accepting arbitrary coordinates',async()=>{
 setup();
 const target=point('green');
 const choice={mode:'human',version:8,activityKey:'walk',place:'green',position:target};
 const next=await setControl(row.uid,{enabled:true,control:choice});
 assert.equal(next.activity.place,'green');
 assert.deepEqual(next.activity.position,entries.green);
 assert.deepEqual(next.control.position,entries.green);
 now+=1000;
 const stale=await setControl(row.uid,{enabled:true,control:{...choice,version:9,position:door}});
 assert.deepEqual(stale.control.position,entries.green);
 assert.equal(stale.activity.place,'green');
 await assert.rejects(moveAvatar(row.uid,{version:9,transition:'home'}),{status:400});
});

test('movement and door transitions respect control revision, lease, limits and geographic bounds',async()=>{
 setup({place:'evgr',position:path,activityKey:'walk'});
 await assert.rejects(move({transition:'home',version:6}),{status:409});
 await assert.rejects(move({dx:1,dz:0,version:8}),{status:409});
 await assert.rejects(move({transition:'exit',dx:1,dz:0}),{status:400});
 await assert.rejects(move({transition:'teleport'}),{status:400});
 await assert.rejects(move({dx:9,dz:9}),{status:400});
 await assert.rejects(move({dx:NaN,dz:0}),{status:400});
 await move({dx:1,dz:0});now+=199;
 await assert.rejects(move({transition:'home'}),{status:429});
 await assert.rejects(move({dx:1,dz:0}),{status:429});
 now++;
 for(const [lat,lng,dx,dz] of [[37.35,-122.17,0,1],[37.51,-122.17,0,-1],[37.43,-122.24,-1,0],[37.43,-122.04,1,0]]){
  row.control.position={lat,lng};
  await assert.rejects(move({dx,dz}),{status:400});
  assert.deepEqual(row.control.position,{lat,lng});
 }
 for(const patch of [{mode:'schedule'},{leaseUntil:now},{heartbeatUntil:now}]){
  setup(patch);
  await assert.rejects(move({transition:'exit'}),{status:409});
 }
});
