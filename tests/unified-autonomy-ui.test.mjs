import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const v9=readFileSync(new URL('../public/v9.js',import.meta.url),'utf8');
const safety=readFileSync(new URL('../public/safety.js',import.meta.url),'utf8');
const privacy=readFileSync(new URL('../public/privacy.html',import.meta.url),'utf8');
const lineStarting=prefix=>v9.split('\n').find(line=>line.startsWith(prefix));

function profileFields(profile,language='zh'){
 const context={state:{profile},tr:(zh,en)=>language==='en'?en:zh,esc:value=>String(value??''),v10TimeField:()=>'',Life:{bounds:()=>({wake:480,sleep:0})}};
 vm.createContext(context);vm.runInContext(lineStarting('function v9ProfileFields()'),context);
 return context.v9ProfileFields();
}

test('one default-on checkbox covers personalized replies and autonomous social life in both languages',()=>{
 for(const language of ['zh','en'])for(const profile of [{},{autoSocial:true},{autoReply:true},{autoSocial:true,autoReply:true}]){
  const html=profileFields(profile,language),checks=[...html.matchAll(/<input name="([^"]+)" type="checkbox"([^>]*)>/g)];
  assert.deepEqual(checks.map(m=>m[1]),['discoverable','shareFriendProfile','autoSocial']);
  assert(checks[2][2].includes('checked'));
  assert(!checks[0][2].includes('checked'),'public map discovery is still independently chosen');
  assert(!checks[1][2].includes('checked'),'friend profile sharing is still independently chosen');
  assert(html.includes(language==='en'?'reply in my style':'按我的性格自动回复消息'));
  assert(html.includes(language==='en'?'explicit profile permission':'本人确认资料授权'));
 }
});

test('saved manual opt-out remains unchecked and does not change independent visibility choices',()=>{
 for(const preference of [{autoSocial:false,autoReply:false},{autoSocial:false,autoReply:true},{autoSocial:true,autoReply:false}]){
  const html=profileFields({...preference,discoverable:true,shareFriendProfile:true});
  assert.match(html,/<input name="autoSocial" type="checkbox" >/);
  assert.match(html,/<input name="discoverable" type="checkbox" checked>/);
  assert.match(html,/<input name="shareFriendProfile" type="checkbox" checked>/);
 }
});

test('saving the combined choice sends both flags together and never grants AI data permission',async()=>{
 for(const enabled of [true,false]){
  let listener,written;
  const inputs=new Map(Object.entries({name:'Fictional Alex',bio:'I enjoy relaxed conversations.',interests:'Music, books',gender:'undisclosed',wakeHour:'08',wakeMinute:'00',sleepHour:'00',sleepMinute:'00',...(enabled?{autoSocial:'on'}:{})}));
  const profile={autoSocial:!enabled,autoReply:!enabled,aiConsent:{version:'2026-10-14.1',profile:false,images:false}},before=structuredClone(profile.aiConsent),button={disabled:false},status={textContent:''};
  const context={document:{addEventListener:(event,fn)=>{if(event==='submit')listener=fn;}},FormData:class{get(key){return inputs.get(key)??null;}},state:{profile},v9lang:'zh',v9onboard:0,window:{},tr:zh=>zh,pushProfile:async()=>{written=structuredClone(profile);},refreshBackend:async()=>{},v20AdoptLifecycle(){},save(){},v20LifeState:()=> 'running',v9busy:false,toast(){},$:()=>status};
  vm.createContext(context);vm.runInContext(lineStarting("document.addEventListener('submit',async e=>"),context);
  const form={id:'v9ProfileForm',dataset:{},querySelector:selector=>selector==='button.primary'?button:status};
  await listener({target:form,preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(written.autoSocial,enabled);assert.equal(written.autoReply,enabled);
  assert.equal(written.autonomyPreferencesVersion,45);
  assert.equal(written.discoverable,false);assert.equal(written.shareFriendProfile,false);
  assert.deepEqual(written.aiConsent,before);assert.equal(button.disabled,false);
 }
});

test('onboarding opts new profiles into the combined feature while retaining a just-saved manual-off choice',async()=>{
 for(const existing of [{},{autoSocial:true,autoReply:true},{autoSocial:false,autoReply:false}]){
  let written;const context={state:{profile:{...existing}},pushProfile:async()=>{written=structuredClone(context.state.profile);},refreshBackend:async()=>{},v20AdoptLifecycle(){},closeModal(){},render(){},openV9Guide(){},window:{},v9onboard:3};
  vm.createContext(context);vm.runInContext(lineStarting('async function finishOnboarding('),context);
  await context.finishOnboarding(false);
  assert.equal(written.onboardingVersion,9);assert.equal(written.autonomyPreferencesVersion,45);
  assert.equal(written.autoSocial,existing.autoSocial!==false);
  assert.equal(written.autoReply,written.autoSocial);
 }
});

test('account summary follows the combined choice while AI data permission remains separate',async()=>{
 const settings=safety.split('\n').find(line=>line.startsWith(' async function settings()'));
 for(const profile of [{autoSocial:true,autoReply:true},{autoSocial:false,autoReply:false}]){
  let body='';const context={backend:{profile},state:{profile:{}},openModal:(title,html)=>{body=html;},t:zh=>zh,safe:x=>x,allowed:()=>true,policy:()=>''};
  vm.createContext(context);vm.runInContext(settings,context);await context.settings();
  assert(body.includes('自主生活与 AI 自动回复：'));
  assert(body.includes(profile.autoSocial?'已开启':'已关闭，可在我的分身中开启'));
 }
 assert(!privacy.includes('关闭漫游不关闭消息回复'));
 assert(privacy.includes('取消并保存后会保持关闭'));
 assert(privacy.includes('资料个性化与图片处理，两项默认关闭'));
 const consentForm=safety.split('\n').find(line=>line.startsWith(' function consentForm('));
 assert(consentForm.includes("allowed('profile')?'checked':''"));
 assert(consentForm.includes("allowed('images')?'checked':''"));
});
