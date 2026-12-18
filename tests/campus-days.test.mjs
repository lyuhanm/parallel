import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const client=file=>readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
const clock=client('life-core.js'), days=client('campus-days/index.js');

function setup(){
 let account,now=Date.parse('2026-03-07T15:10:00Z'),screen,updates=0,draws=0;
 const storage=new Map(),events=new EventTarget(),backdrop={hidden:true};
 const sandbox={
   Event,Date:class extends Date{static now(){return now}},v9lang:'en',v9Me:()=>account,backend:null,
   addEventListener:events.addEventListener.bind(events),dispatchEvent:events.dispatchEvent.bind(events),
   document:{addEventListener(){},querySelector(selector){return selector==='#modalBackdrop'?backdrop:screen}},
   localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},
   setTimeout(){},clearTimeout(){},setInterval(){},performance,
   state:{profile:{interests:['摄影','散步']}},
   openModal(){
     backdrop.hidden=false;
     const textarea={value:'',focus(){}};
     const canvas={isConnected:true,getContext:()=>({fillRect(){draws++}})};
     screen={
       isConnected:true,
       addEventListener(type,fn){this[type]=fn},
       set innerHTML(str){this.html=str;textarea.value=str.match(/<textarea[^>]*>([^<]*)<\/textarea>/)?.[1]||''},
       querySelector(sel){return sel==='textarea'?textarea:sel==='canvas'?canvas:null},
       replaceChildren(){this.html=''},closest(){}
     };
   },
   closeModal(){backdrop.hidden=true}
 };
 events.addEventListener('campus-day-change',()=>updates++);
 sandbox.window=sandbox;
 const context=vm.createContext(sandbox);
 vm.runInContext(clock,context);
 vm.runInContext(days,context);
 const api=sandbox.ParallelDays;
 const click=(cd,choice='')=>screen.click({preventDefault(){},stopPropagation(){},target:{closest:()=>({dataset:{cd,choice}})}});
 return {api,click,storage,sandbox,backdrop,
   get html(){return screen.html},get draws(){return draws},get updates(){return updates},
   now(ms){now=ms},advance(hours){now+=hours*3600000},
   local(){return JSON.parse(storage.get('parallel-days-v1/'+(account?'account/'+encodeURIComponent(account):'guest'))||'{}')},
   weather(sky){events.dispatchEvent(Object.assign(new Event('campus-weather'),{detail:{sky}}))},
   toggle(key,value){screen.change({target:{checked:value,dataset:{switch:key}}})},
   login(id){account=id;sandbox.backend=id?{authenticated:true,user:{id},life:{todayEvents:[]},sessions:[]}:null;api.onIdentity(id)}
 };
}

test('local plans are opt-in, bilingual, weather-aware and paint every slot',()=>{
 const u=setup();
 assert.equal(u.api.current(),null);
 u.api.open();
 assert.equal(u.storage.size,0);
 assert.match(u.html,/Local simulation/);
 assert.equal(u.html.match(/data-cd="slot"/g).length,8);
 assert.equal(u.html.match(/data-cd="date"/g).length,7);
 u.click('auto');
 assert.equal(u.api.current().task,'sleep');
 u.advance(1);u.weather('rain');
 assert.equal(u.api.current().sky,'rain');assert.equal(u.local().history[0].sky,'clear','past slot is immutable');
 assert.equal(u.local().history.length,1);
 assert.ok(u.draws>500);
 u.sandbox.v9lang='zh';
 u.click('date','2026-03-08');
 for(let i=0;i<8;i++){
   u.click('slot',String(i));assert.match(u.html,/计划预览.*雨天/);
   assert.doesNotMatch(u.html,/undefined|NaN/);
 }
 assert.ok(u.updates>0);
 u.click('auto');u.advance(26);assert.equal(u.api.current(),null);
 u.click('auto');u.advance(2);u.api.current();
 assert.ok(u.local().history.every(e=>e.i===0||e.time==='11:50'));
});

test('local replay catches up across daylight-saving time but never before opt-in',()=>{
 const u=setup();u.api.open();u.click('auto');u.advance(24);u.api.current();
 const records=u.local().history;
 assert.equal(records.length,9);assert.equal(records.at(-1).day,'2026-03-08');
 u.advance(24*12+15);u.api.current();const kept=u.local().history;
 assert.ok(kept.length<=56&&kept.length>=48);
 assert.equal(new Set(kept.map(e=>e.day)).size,7);
 u.click('tab','journal');assert.match(u.html,/Local diary/);
 u.click('play');assert.match(u.html,/Pause replay/);
 u.click('tab','settings');u.click('clear');assert.ok(u.local().history.length);
 u.click('clear');assert.deepEqual(u.local().history,[]);assert.equal(u.api.current(),null);
});

test('only confirmed tags and opted-in outgoing messages are retained per account',()=>{
 const u=setup();u.api.note('I like photography and walking.');
 assert.equal(u.api.signals().length,0);
 u.click('save');assert.equal(u.api.signals().length,2);
 assert.doesNotMatch(JSON.stringify(u.local()),/photography and walking/);
 assert.equal(u.api.capture('I like reading'),0);
 u.login('a');assert.equal(u.backdrop.hidden,true);assert.equal(u.html,'');
 assert.equal(u.api.signals().length,0);
 u.api.note('我在备考');u.click('save');assert.equal(u.api.signals()[0].task,'study');
 assert.equal(u.api.capture('我喜欢音乐'),0);
 u.toggle('listening',true);
 for(const text of ['她说我喜欢音乐','你喜欢音乐吗','"I like reading"','I like reading?','He likes coffee'])assert.equal(u.api.capture(text),0);
 assert.equal(u.api.capture('我喜欢音乐'),1);
 assert.equal(u.api.capture("I don't like music"),1);
 assert.equal(u.api.signals().find(s=>s.task==='music').weight,-1);
 const id=u.api.signals()[0].id;
 u.click('pause',id);assert.equal(u.api.signals().length,1);
 u.click('delete',id);assert.equal(u.local().memory.length,1);
 u.toggle('useMemory',false);assert.equal(u.api.signals().length,0);assert.equal(u.api.capture('I am tired'),0);
 u.toggle('useMemory',true);
 assert.equal(u.api.capture('I agreed to play basketball tomorrow'),1);
 assert.equal(u.api.signals('2026-03-08').find(s=>s.kind==='promise').slot,4);
 u.click('tab','plan');u.click('date','2026-03-08');u.click('slot','4');
 assert.match(u.html,/Shoot some hoops/);
 assert.equal(u.api.capture('I canceled basketball tomorrow'),1);
 assert.equal(u.api.signals('2026-03-08').length,1);
 assert.doesNotMatch(JSON.stringify(u.local()),/我喜欢|I agreed|I canceled|我在备考/);
 u.sandbox.backend.user.id='b';assert.equal(u.api.capture('I love coffee'),0);
 u.login('b');assert.equal(u.api.signals().length,0);assert.equal(u.api.capture('I love coffee'),0);
 u.login('a');assert.equal(u.api.signals().length,1);
 u.login();assert.equal(u.api.signals().length,2);
});

test('activity ideas require selection and never persist message, identity or story text',()=>{
 const u=setup();u.login('a');
 u.sandbox.backend.life.todayEvents=[
   {source:'shared-activity',key:'walk',endAt:5,shareable:false},
   {source:'shared-activity',key:'music',endAt:5,private:true},
   {source:'shared-activity',key:'study',endAt:5,participants:['a','private_name'],reason:'private_reason'},
   {source:'shared-activity',key:'photo',endAt:Date.now()+1e12}
 ];
 u.sandbox.backend.sessions=[{type:'diary',activityKey:'art',note:'private_words'},{type:'diary',uid:'b',activityKey:'run'}];
 u.api.note('');assert.equal(u.html.match(/data-cd="idea"/g).length,2);
 assert.doesNotMatch(u.html,/private_/);assert.equal(u.api.signals().length,0);
 u.click('idea','music');assert.equal(u.api.signals().length,0);
 u.click('idea','study');assert.equal(u.api.signals()[0].origin,'story');
 assert.doesNotMatch(JSON.stringify(u.local()),/private_/);
});

test('corrupt and inaccessible local storage fall back safely',()=>{
 const u=setup();u.storage.set('parallel-days-v1/guest','{"history":[2],"memory":[null],"goal":"__proto__"}');
 u.api.open();assert.equal(u.api.signals().length,0);
 u.sandbox.localStorage.setItem=()=>{throw Error('quota')};
 u.click('auto');assert.match(u.html,/Storage unavailable/);
 assert.equal(u.api.signals('not-a-date').length,0);
});

test('manual changes are scoped to a date and explicit personal preferences win',()=>{
 const u=setup();u.api.note('我明天约好打篮球');u.click('save');
 u.click('tab','plan');u.click('date','2026-03-08');u.click('slot','4');
 assert.match(u.html,/Shoot some hoops/);
 const alternative=u.html.match(/data-cd="swap" data-choice="([a-z]+)"/)[1];
 u.click('swap',alternative);
 assert.equal(u.local().changes['2026-03-08']['4'],alternative);
 assert.equal(u.local().changes['2026-03-09'],undefined);
 u.click('unpin');assert.match(u.html,/Shoot some hoops/);
 u.click('tab','settings');u.toggle('tame',true);u.click('goal','learn');u.click('weather','clear');
 u.click('tab','plan');u.click('date','2026-03-08');u.click('slot','4');
 assert.doesNotMatch(u.html,/Shoot some hoops/);assert.match(u.html,/indoor preference/);
 u.click('tab','settings');u.toggle('tame',false);u.click('weather','snow');
 u.click('tab','plan');u.click('date','2026-03-08');u.click('slot','4');
 assert.match(u.html,/Weather has put an outdoor plan on hold/);
 assert.equal(u.local().goal,'learn');
});

test('restoring local memory never restores unreviewed words or another account',()=>{
 const u=setup();u.login('guest');u.api.note('I love photography');u.click('save');
 u.api.note('I like walking');u.login();assert.equal(u.api.signals().length,0);
 u.login('guest');assert.equal(u.api.signals().length,1);
 const [entry]=u.api.signals();assert.equal(entry.task,'camera');entry.task='walk';
 assert.equal(u.api.signals()[0].task,'camera');
 assert.doesNotMatch(JSON.stringify(u.local()),/photography|I like walking/);
});
