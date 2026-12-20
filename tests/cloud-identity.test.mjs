import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/client-auth.mjs',import.meta.url),'utf8').replace(/^import .*;\n/,'');
const flush=()=>new Promise(r=>setImmediate(r));
function fixture(){const sessions=[],auth={getSession:()=>new Promise((resolve,reject)=>sessions.push({resolve,reject})),signOut:async()=>{}},events={},storage=new Map(),c={location:{origin:'http://fixture.test'},createAuthClient:()=>auth,window:{},document:{querySelector:()=>({textContent:'',setAttribute(){},prepend(){}}),addEventListener(type,fn){(events[type]??=[]).push(fn);}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},defaults:{profile:{name:'Guest'},version:1},state:{version:1,profile:{}},structuredClone,backend:null,refreshBackend:async()=>{},render(){},currentView:'world',aiPending:false,restoreGeneratedAvatar:async()=>{},save(){},lifeState:()=>({control:{}}),lifeNow:()=>({}),lifeStatus:()=>'',collectLifeRecords(){},renderAvatar:()=>'',updateAiPanel(){},openAiHelp(){},openStory(){},Event:class{constructor(type){this.type=type;}},openModal(){},closeModal(){},toast(){},api:async()=>({}),esc:String};c.window.addEventListener=()=>{};c.window.dispatchEvent=()=>{};vm.createContext(c);vm.runInContext(source,c);return {c,auth,sessions,events};}
test('temporary auth errors keep an established identity; a confirmed empty fresh session clears it',async()=>{const {c,sessions}=fixture();sessions[0].resolve({data:{user:{id:'owner',name:'Owner'}}});await flush();assert.equal(c.window.ParallelAuth.user.id,'owner');const reconnect=c.window.ParallelAuth.sync();sessions[1].resolve({error:{status:503}});await assert.rejects(reconnect);assert.equal(c.window.ParallelAuth.user.id,'owner');const expired=c.window.ParallelAuth.sync();sessions[2].resolve({data:null});await expired;assert.equal(c.window.ParallelAuth.user,null);});
test('an old in-flight get-session cannot sign an owner back in after Sign out',async()=>{const {c,sessions,events}=fixture();sessions[0].resolve({data:{user:{id:'owner',name:'Owner'}}});await flush();const pending=c.window.ParallelAuth.sync();await events.click[0]({target:{closest:()=>({id:'',dataset:{cloud:'logout'}})},preventDefault(){},stopImmediatePropagation(){}});sessions[1].resolve({data:{user:{id:'owner',name:'Owner'}}});await pending;assert.equal(c.window.ParallelAuth.user,null);});
test('a delayed runtime recovery adopts the signed-in owner profile instead of keeping guest paused defaults',async()=>{const {c,sessions}=fixture();sessions[0].resolve({data:{user:{id:'owner',name:'Owner'}}});await flush();assert.equal(c.state.profile.name,'Owner');c.backend={authenticated:true,user:{id:'owner'},profile:{name:'Restored Owner',paused:false},life:{enabled:true},lifeControl:{mode:'schedule',version:4},avatar:{}};await c.refreshBackend();assert.equal(c.state.profile.name,'Restored Owner');assert.equal(c.state.life.enabled,true);assert.equal(c.state.paused,false);});

function accountClick(handler,button){
 return handler({target:{closest:()=>button},preventDefault(){},stopImmediatePropagation(){}});
}
for(const kind of ['provider','offline']){
 test('sign-out '+kind+' error never shows success or discards the owner and allows a retry',async()=>{
  const {c,auth,sessions,events}=fixture(),messages=[];
  c.toast=message=>messages.push(message);
  sessions[0].resolve({data:{user:{id:'owner',name:'Owner'}}});
  await flush();
  const button={dataset:{cloud:'logout'}};
  auth.signOut=async()=>{
   if(kind==='offline')throw Error('offline');
   return {error:{status:503}};
  };
  await accountClick(events.click[0],button);
  assert.equal(c.window.ParallelAuth.user.id,'owner');
  assert.equal(button.disabled,false);
  assert.match(messages[0],/try again/i);
  auth.signOut=async()=>({data:{success:true}});
  await accountClick(events.click[0],button);
  assert.equal(c.window.ParallelAuth.user,null);
  assert.equal(messages.at(-1),'You are signed out.');
 });
}
test('a second sign-out click does not issue another request while the first is pending',async()=>{
 const {c,auth,sessions,events}=fixture();
 sessions[0].resolve({data:{user:{id:'owner',name:'Owner'}}});await flush();
 let finish,calls=0;
 auth.signOut=()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
 const button={dataset:{cloud:'logout'}},pending=accountClick(events.click[0],button);
 const duplicate=accountClick(events.click[0],{dataset:{cloud:'logout'}});
 assert.equal(calls,1);assert.equal(button.disabled,true);
 finish({data:{success:true}});await Promise.all([pending,duplicate]);
 assert.equal(c.window.ParallelAuth.user,null);
});
