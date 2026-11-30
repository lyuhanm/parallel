import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const safety=readFileSync(new URL('../public/safety.js',import.meta.url),'utf8'),v9=readFileSync(new URL('../public/v9.js',import.meta.url),'utf8');
const line=prefix=>v9.split('\n').find(s=>s.startsWith(prefix));
function fixture({reviewed=false,images=false,profile=false}={}){
 const timers=[],modals=[],calls=[],listeners={},storage=new Map(),backdrop={hidden:true};
 const c={backend:{authenticated:true,user:{id:'fictional-owner'},profile:{autoSocial:true,autoReply:true,aiConsent:{version:'2026-10-14.1',profile,images}},safety:{profileConsentReviewed:reviewed}},state:{profile:{onboardingVersion:9}},currentView:'world',esc:x=>String(x??''),setTimeout:fn=>{timers.push(fn);return timers.length;},sessionStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},window:{ParallelAuth:{user:{id:'fictional-owner'}}},ParallelV9:{language:'zh',t:zh=>zh,onLogin(){}},v9Chrome(){},showV15Peer(){},document:{querySelector:selector=>selector==='#modalBackdrop'?backdrop:null,createElement:()=>({dataset:{},setAttribute(){}}),addEventListener:(event,fn)=>{listeners[event]=fn;}},openModal:(title,html)=>{backdrop.hidden=false;modals.push({title,html});},closeModal:()=>{backdrop.hidden=true;},render(){},refreshBackend:async()=>{},FormData:class{constructor(form){this.values=form.values;}get(key){return this.values?.[key]??null;}},toast(){},api:async(path,data)=>{calls.push({path,data});if(path==='/api/account/consent'){const consent={version:data.version,profile:data.profile,images:data.images,updatedAt:123};c.backend.profile.aiConsent=consent;c.backend.safety.profileConsentReviewed=true;return consent;}return {};} };
 vm.createContext(c);vm.runInContext(safety,c);
 return {c,timers,modals,calls,listeners,backdrop};
}

test('photo-only owners see an unchecked profile choice once per session; images remain independent',()=>{
 const {c,timers,modals,backdrop}=fixture({images:true});assert.equal(timers.length,1);timers.shift()();
 assert.equal(modals.length,1);assert.match(modals[0].html,/<input name="profile" type="checkbox" >/);
 assert.match(modals[0].html,/<input name="images" type="checkbox" checked>/);assert(modals[0].html.includes('稍后决定'));
 backdrop.hidden=true;c.window.ParallelSafety.chrome();c.ParallelV9.onLogin();assert.equal(timers.length,0);assert.equal(modals.length,1);
});

test('an explicit previous decline is not repeatedly prompted, and a delayed prompt cannot follow an identity switch',()=>{
 const declined=fixture({reviewed:true});assert.equal(declined.timers.length,0);declined.c.ParallelV9.onLogin();assert.equal(declined.modals.length,0);
 const changed=fixture();changed.c.window.ParallelAuth.user={id:'another-fictional-owner'};changed.timers.shift()();assert.equal(changed.modals.length,0);
});

test('Decide later makes no consent request; saving preserves the independently chosen image permission',async()=>{
 const f=fixture({images:true});f.timers.shift()();let after;
 f.c.window.ParallelSafety.openConsent({after:approved=>{after=approved;}});
 await f.listeners.click({target:{closest:()=>({dataset:{safety:'consentLater'}})},preventDefault(){}});
 assert.equal(after,false);assert.equal(f.calls.length,0);assert.equal(f.c.backend.profile.aiConsent.profile,false);
 f.c.window.ParallelSafety.openConsent();const button={disabled:false},status={textContent:''},form={id:'safetyConsent',dataset:{owner:'fictional-owner'},classList:{contains:()=>false},values:{profile:'on',images:'on'},querySelector:selector=>selector==='button'?button:status};
 await f.listeners.submit({target:form,preventDefault(){},stopImmediatePropagation(){}});
 assert.equal(f.calls.length,1);assert.equal(f.calls[0].path,'/api/account/consent');assert.equal(f.calls[0].data.profile,true);assert.equal(f.calls[0].data.images,true);
 assert.equal(f.calls[0].data.expectedSubject,'fictional-owner');
 assert.equal(button.disabled,false);
});

test('a delayed save cannot close a new identity’s dialog, mutate its profile, or run the prior continuation',async()=>{
 const f=fixture();f.timers.shift()();let complete,continued=0;
 f.c.window.ParallelSafety.openConsent({after:()=>{continued++;}});
 f.c.api=async(path,data)=>{f.calls.push({path,data});return new Promise(resolve=>{complete=resolve;});};
 const status={textContent:''},form={id:'safetyConsent',dataset:{owner:'fictional-owner'},classList:{contains:()=>false},values:{profile:'on'},querySelector:selector=>selector==='button'?{disabled:false}:status};
 const save=f.listeners.submit({target:form,preventDefault(){},stopImmediatePropagation(){}});
 f.c.window.ParallelAuth.user={id:'fictional-owner-b'};f.c.window.ParallelAuth.epoch=2;f.c.backend={authenticated:true,user:{id:'fictional-owner-b'},profile:{autoSocial:true,autoReply:true,aiConsent:{version:'2026-10-14.1',profile:false,images:false}},safety:{profileConsentReviewed:false}};
 f.c.window.ParallelSafety.openConsent();const count=f.modals.length;
 complete({version:'2026-10-14.1',profile:true,images:false,updatedAt:456});await save;
 assert.equal(f.modals.length,count);assert.equal(f.backdrop.hidden,false);assert.equal(f.c.backend.profile.aiConsent.profile,false);assert.equal(continued,0);
});

test('a draft is never restored into another identity’s chat after the return-to-chat fetch',async()=>{
 const f=fixture();f.timers.shift()();let finishChat,continued=0;const draft={value:'Private draft from A'};
 f.c.document.querySelector=selector=>selector==='#modalBackdrop'?f.backdrop:selector==='#v9ChatForm input'?draft:null;
 f.c.window.ParallelSafety.openConsent({chatId:'fictional-chat-a',after:()=>{continued++;}});
 f.c.openV9Chat=async()=>new Promise(resolve=>{finishChat=resolve;});
 const later=f.listeners.click({target:{closest:()=>({dataset:{safety:'consentLater'}})},preventDefault(){}});
 f.c.window.ParallelAuth.user={id:'fictional-owner-b'};f.c.window.ParallelAuth.epoch=3;f.c.backend.user.id='fictional-owner-b';f.c.v9chat={id:'fictional-chat-b'};draft.value='Draft from B';
 finishChat();await later;assert.equal(draft.value,'Draft from B');assert.equal(continued,0);
});

test('the confirmed consent response survives a stale or failed optional status refresh without reopening the prompt',async()=>{
 const f=fixture();f.timers.shift()();let continued;
 f.c.window.ParallelSafety.openConsent({after:approved=>{continued=approved;}});
 f.c.refreshBackend=async()=>{f.c.backend.profile.aiConsent={version:'2026-10-14.1',profile:false,images:false,updatedAt:1};};
 const form={id:'safetyConsent',dataset:{owner:'fictional-owner'},classList:{contains:()=>false},values:{profile:'on'},querySelector:selector=>selector==='button'?{disabled:false}:{textContent:''}};
 await f.listeners.submit({target:form,preventDefault(){},stopImmediatePropagation(){}});
 assert.equal(f.c.backend.profile.aiConsent.profile,true);assert.equal(continued,true);assert.equal(f.c.window.ParallelSafety.needsProfileConsent(),false);
});

test('a consent form belonging to a prior identity cannot grant data permission to the current identity',async()=>{
 const f=fixture(),button={disabled:false},status={textContent:''};f.c.window.ParallelAuth.user={id:'other-owner'};
 const form={id:'safetyConsent',dataset:{owner:'fictional-owner'},classList:{contains:()=>false},values:{profile:'on'},querySelector:selector=>selector==='button'?button:status};
 await f.listeners.submit({target:form,preventDefault(){},stopImmediatePropagation(){}});
 assert.equal(f.calls.length,0);assert(status.textContent.includes('账号已切换'));
});

test('chat distinguishes owner action from peer action and never offers a button to grant a peer permission',()=>{
 const c={tr:zh=>zh,v9chat:{id:'fictional-chat'},document:{createElement:()=>({dataset:{}})}};vm.createContext(c);
 vm.runInContext(line('function v42ReplyLabel(')+'\n'+line('function v46WriteReplyStatus('),c);
 const node={children:[],set textContent(value){this.text=value;this.children=[];},append(value){this.children.push(value);}};
 c.v46WriteReplyStatus(node,{state:'consent_required',reason:'sender_consent'},'');assert(node.text.includes('你自己的'));assert.equal(node.children[0].dataset.safety,'consent');assert.equal(node.children[0].dataset.consentChat,'fictional-chat');
 c.v46WriteReplyStatus(node,{state:'not_authorized',reason:'recipient_consent'},'');assert(node.text.includes('对方本人'));assert.equal(node.children.length,0);
});

test('the first explicit autonomous start or encounter waits for the owner choice and proceeds only after approval',async()=>{
 for(const action of ['toggleV20Autonomy','meetV9Peer']){
  let pending=true,options;const paths=[],c={window:{ParallelSafety:{needsProfileConsent:()=>pending,openConsent:value=>{options=value;}}},v9busy:false,state:{profile:{animeAvatar:'fictional',onboardingVersion:9}},v20LifeState:()=> 'not_started',api:async(path)=>{paths.push(path);return {id:'fictional-chat'};},refreshBackend:async()=>{},v20AdoptLifecycle(){},render(){},refreshCommunity:async()=>{},openV9Chat:async()=>{},openOnboarding(){}};
  vm.createContext(c);vm.runInContext(line(action==='toggleV20Autonomy'?'async function toggleV20Autonomy(':'async function meetV9Peer('),c);
  await c[action]('peer');assert.equal(paths.length,0);assert.equal(options.intro,true);
  await options.after(false);assert.equal(paths.length,0);
  pending=false;await options.after(true);assert.equal(paths.length,1);
 }
});
