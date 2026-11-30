import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const now=Date.UTC(2026,9,14,21),users=new Map(),writes=[],events=[];
mock.method(Date,'now',()=>now);
const make=(id,patch={})=>({uid:id,profile:{name:id,onboardingVersion:9,discoverable:true,autoSocial:true,paused:false,lifePreferences:{wakeMinute:0,sleepMinute:1439}},avatar:{avatarId:'fixture'},last_seen_at:new Date(now-60000),dormancy:{},life_enabled:false,autopilot:{enabled:false,aiSuspended:true},control:{mode:'schedule',version:2},life_state:{position:{lat:37.43,lng:-122.17}},...patch});
let tail=Promise.resolve();
async function query(sql,args=[]){writes.push({sql,args});const u=users.get(args[0]);
 if(sql.startsWith('SELECT * FROM parallel_runtime_users'))return {rows:u?[structuredClone(u)]:[]};
 if(sql.startsWith("UPDATE parallel_users SET profile=jsonb_set")){u.profile.paused=JSON.parse(args[1]);Object.assign(u.profile,args[7]||{});Object.assign(u,{life_enabled:args[2],autopilot:args[3],life_state:args[4],life_cursor:args[5],control:args[6]});}
 if(sql.startsWith('UPDATE parallel_users SET life_state')){u.life_state=args[1];u.control=args[2];}
 if(sql.startsWith('INSERT INTO parallel_events'))events.push(args);
 return {rows:[],rowCount:1};
}
mock.module('../lib/db.mjs',{exports:{database:()=>({query}),user:async uid=>users.get(uid),addStory:async()=>{},transaction:fn=>{const p=tail.then(()=>fn({query}));tail=p.catch(()=>{});return p;}}});
const {setAutonomy,autonomyState,repairConsentedAutonomy}=await import('../lib/autonomy.mjs');
const {current}=await import('../lib/life.mjs');
test('the missing onboarding start is distinct from the owner choosing Pause',()=>{
 const u=make('not-started');assert.equal(autonomyState(u),'not_started');assert.equal(current(u).source,'not-started');
 u.profile.paused=true;assert.equal(autonomyState(u),'paused');assert.equal(current(u).source,'paused');
 u.last_seen_at=new Date(now-31*86400000);assert.equal(autonomyState(u),'hibernating');
});
test('owner resume atomically clears the old pause and enables both cloud flags without resetting consent or budget suspension',async()=>{
 const u=make('resume');u.profile.paused=true;u.autopilot.pauseReason='owner';users.set(u.uid,u);
 await setAutonomy(u.uid,true);assert(u.life_enabled&&u.autopilot.enabled);assert.equal(u.profile.paused,false);assert.equal(u.autopilot.pauseReason,'');assert.equal(autonomyState(u),'starting');assert(u.autopilot.aiSuspended);assert(u.profile.autoSocial&&u.profile.discoverable);assert.equal(u.autopilot.generation,'');
});
test('repeated Start retains a live worker generation, position, and an active human takeover',async()=>{
 const u=make('already-running',{life_enabled:true,autopilot:{enabled:true,generation:'active-worker',runId:'active-run',engineVersion:20},control:{mode:'human',version:5,activityKey:'walk',place:'oval',position:{lat:37.43,lng:-122.17},startedAt:now-2000,leaseUntil:now+60000}});users.set(u.uid,u);
 await Promise.all([setAutonomy(u.uid,true),setAutonomy(u.uid,true)]);assert.equal(u.autopilot.generation,'active-worker');assert.equal(u.autopilot.runId,'active-run');assert.equal(u.control.mode,'human');assert.equal(u.control.version,5);
});
test('an explicit Resume also enables the combined preference without fabricating AI data consent',async()=>{
 const u=make('feature-resume');u.profile.autoSocial=false;u.profile.autoReply=false;users.set(u.uid,u);await setAutonomy(u.uid,true);assert(u.profile.autoSocial&&u.profile.autoReply);assert.equal(u.profile.autonomyPreferencesVersion,45);assert.equal(u.profile.aiConsent,undefined);
});
test('feature-off stops the worker without creating an owner pause, while an existing owner pause remains',async()=>{
 const privateUser=make('private-feature-off');privateUser.profile.discoverable=false;privateUser.life_enabled=true;privateUser.autopilot.enabled=true;users.set(privateUser.uid,privateUser);await setAutonomy(privateUser.uid,false,undefined,{preference:true});assert(!privateUser.life_enabled&&!privateUser.autopilot.enabled);assert.equal(privateUser.profile.paused,false);assert.equal(privateUser.autopilot.pauseReason,'preference');assert.equal(privateUser.profile.discoverable,false);
 const ownerPaused=make('owner-pause-preserved');ownerPaused.profile.paused=true;ownerPaused.autopilot.pauseReason='owner';users.set(ownerPaused.uid,ownerPaused);await setAutonomy(ownerPaused.uid,false,undefined,{preference:true});assert(ownerPaused.profile.paused);assert.equal(ownerPaused.autopilot.pauseReason,'owner');
});
test('Pause freezes the real position, retires the worker, and remains frozen on later reads',async()=>{
 const u=users.get('already-running'),at={...u.control.position};await setAutonomy(u.uid,false);assert(!u.life_enabled&&!u.autopilot.enabled);assert(u.profile.paused);assert.equal(u.autopilot.pauseReason,'owner');assert.equal(u.autopilot.generation,'');assert.equal(u.control.mode,'schedule');assert.equal(u.control.version,6);assert.deepEqual(current(u,now+3600000).position,at);assert.equal(autonomyState(u),'paused');assert(events.some(e=>e[1]==='human-'+(now-2000)));
});
test('incomplete setup and 30-day hibernation cannot be silently activated',async()=>{
 const incomplete=make('incomplete',{avatar:null}),dormant=make('dormant',{last_seen_at:new Date(now-31*86400000)});users.set(incomplete.uid,incomplete);users.set(dormant.uid,dormant);
 await assert.rejects(setAutonomy(incomplete.uid,true),e=>e.status===400);await assert.rejects(setAutonomy(dormant.uid,true),e=>e.status===409);assert(!incomplete.life_enabled&&!dormant.life_enabled);
});
test('offline repair is a single conditional update: no online requirement, no privacy expansion or history deletion',async()=>{
 await repairConsentedAutonomy();const sql=writes.at(-1).sql;
 for(const condition of ["profile->>'onboardingVersion'='9'","avatar IS NOT NULL","profile->>'discoverable'='true'","profile->>'autoSocial'='true'","COALESCE((profile->>'paused')::boolean,false)=false","COALESCE(autopilot->>'pauseReason','')<>'owner'","last_seen_at>now()-interval '30 days'","NOT (dormancy ? 'since')"])assert(sql.includes(condition),condition);
 assert(!sql.includes('online'));assert(!writes.some(x=>/DELETE|TRUNCATE|UPDATE parallel_messages|UPDATE parallel_friendships/.test(x.sql)));
});
test('finishing setup refreshes the server lifecycle instead of declaring a start from a checkbox',async()=>{
 const source=readFileSync(new URL('../public/v9.js',import.meta.url),'utf8'),calls=[],backend={life:{lifecycle:'not_started'}};
 const context={state:{profile:{}},backend,window:{},pushProfile:async()=>{calls.push('save-consent-and-setup');backend.life.lifecycle='starting';},refreshBackend:async()=>calls.push('read-server'),v20AdoptLifecycle:()=>calls.push('adopt-server'),closeModal(){},render(view){assert.equal(view,'world');},openV9Guide(){},v9onboard:3};vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('async function finishOnboarding'),source.indexOf('\nasync function toggleV20Autonomy')),context);await context.finishOnboarding();assert.equal(context.state.profile.onboardingVersion,9);assert.deepEqual(calls,['save-consent-and-setup','read-server','adopt-server']);assert.equal(context.v9onboard,0);
});
test('a checked chat permission cannot conceal a saved pause: the profile offers Resume directly',()=>{
 const source=readFileSync(new URL('../public/v9.js',import.meta.url),'utf8'),context={v9Me:()=>null,backend:{life:{lifecycle:'paused'},profile:{paused:true},autopilot:{enabled:false}},lifeManual:()=>false,tr:(_zh,en)=>en};vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('function v20LifeState'),source.indexOf('\nfunction v9Chrome')),context);
 const notice=context.v20ResumeNotice();assert(notice.includes('Resume autonomy'));assert(!notice.includes('Start autonomy'));assert(!notice.includes('Living autonomously'));context.backend.life.lifecycle='running';assert.equal(context.v20ResumeNotice(),'');
});
