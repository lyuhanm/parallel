import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=name=>readFileSync(new URL('../public/'+name+'.js',import.meta.url),'utf8');
function between(text,from,to){
 const start=text.indexOf(from),end=text.indexOf(to,start);
 assert.ok(start>=0&&end>start);
 return text.slice(start,end);
}
function dialogs(){
 const listeners=[],document={body:{style:{}},addEventListener(type,callback){if(type==='keydown')listeners.push(callback);}};
 const button=(shown=true)=>({tabIndex:0,isConnected:true,matches:()=>false,getClientRects:()=>shown?[{}]:[],focus(){document.activeElement=this;}});
 const trigger=button(),close=button(),last=button(),backdrop={hidden:true};
 const modal={setAttribute(){},querySelector:()=>close};
 let full=true;
 const map={classList:{remove(){full=false;}}};
 const c={document,modalBeforeFocus:null,hydrateIcons(){},renderMap(){},getComputedStyle:()=>({visibility:'visible'}),
   $:s=>s==='#modalBackdrop'?backdrop:s==='#modal'?modal:s==='.map-fullscreen'&&full?map:null,
   $$:()=>[close,last,button(false)]};
 vm.createContext(c);
 const app=source('app');
 vm.runInContext(between(app,'function openModal(','function storyDialogue('),c);
 vm.runInContext(between(app,"document.addEventListener('keydown',","document.addEventListener('pointerdown',"),c);
 vm.runInContext(source('upgrade').split('\n').find(line=>line.startsWith("document.addEventListener('keydown',")),c);
 trigger.focus();
 return {c,trigger,close,last,backdrop,modal,document,full:()=>full,
  key(key,shiftKey=false){
   const event={key,shiftKey,preventDefault(){this.defaultPrevented=true;}};
   for(const fn of listeners)fn(event);
  }};
}
test('closing a detail on the fullscreen map releases just one layer and preserves the original focus',()=>{
 const f=dialogs();
 f.c.openModal('Person','');
 f.modal.scrollTop=120;
 f.c.openModal('Avatar','');
 assert.equal(f.modal.scrollTop,0);
 f.key('Escape');
 assert.ok(f.backdrop.hidden&&f.full());
 assert.equal(f.document.body.style.overflow,'hidden');
 assert.equal(f.document.activeElement,f.trigger);
 f.key('Escape');
 assert.equal(f.full(),false);
 assert.equal(f.document.body.style.overflow,'');
});
test('Tab stays inside a dialog when its final control is hidden',()=>{
 const f=dialogs();
 f.c.openModal('Consent','');
 f.key('Tab',true);
 assert.equal(f.document.activeElement,f.last);
 f.key('Tab');
 assert.equal(f.document.activeElement,f.close);
});
test('an incomplete progress response or newer skill cannot break the avatar editor',()=>{
 const js=source('experience'),c={v9Me:()=>true,t:zh=>zh,button:()=>''};
 vm.createContext(c);
 vm.runInContext(between(js,'const names=','const phase=')+between(js,'function knownSkills(','function tools('),c);
 c.data={growth:{}};
 assert.match(c.overview(),/暂无成长记录/);
 c.data.growth.skills=[null,{id:'future',level:1},{id:'learning',level:100},{id:'creative',level:2,days:3,minutes:45}];
 assert.match(c.overview(),/创作/);
 assert.doesNotMatch(c.overview(),/undefined/);
});
