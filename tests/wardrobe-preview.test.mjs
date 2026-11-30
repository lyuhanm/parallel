import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const code=readFileSync(new URL('../public/wardrobe-preview.js',import.meta.url),'utf8');
function stage(){
 const s={hidden:false},node={isConnected:true,dataset:{},attributes:{},cleared:0,setAttribute(k,v){this.attributes[k]=v;},replaceChildren(){this.cleared++;},closest(selector){return selector==='[hidden]'?(s.hidden?s:null):s;}};
 s.node=node;s.buttons=['face','full','upper','lower','shoes'].map(mode=>({dataset:{mode},attributes:{},setAttribute(k,v){this.attributes[k]=v;},closest:()=>s}));s.querySelector=()=>node;s.querySelectorAll=selector=>selector==='.v9-outfit-preview'?[node]:s.buttons;return s;
}
function handle(){return {calls:[],disposed:0,camera(mode){this.calls.push(mode);},dispose(){this.disposed=1;}};}
function controls(mount){const context={AbortController,ParallelScene:{mount}};vm.runInNewContext(code,context);return context.ParallelWardrobePreview;}
test('closing a wardrobe modal cannot redirect the page camera into its hidden preview',async()=>{
 const page=stage(),modal=stage(),handles=[],c=controls(async()=>{const h=handle();handles.push(h);return h;});
 await c.mount(page.node,{});c.select(page.buttons[0]);await c.mount(modal.node,{});c.select(modal.buttons[2]);modal.hidden=true;c.disposeWithin(modal);
 assert(c.select(page.buttons[3]));assert.equal(handles[0].calls.at(-1),'lower');assert.equal(page.node.dataset.previewCamera,'lower');assert.equal(page.buttons[3].attributes['aria-pressed'],'true');assert.equal(page.buttons[0].attributes['aria-pressed'],'false');assert.equal(handles[1].disposed,1);assert(!c.select(modal.buttons[4]));assert.equal(handles[1].calls.at(-1),'upper');
});
test('camera taps during loading are applied when the scene is ready, without another tap',async()=>{
 let complete;const s=stage(),h=handle(),c=controls(()=>new Promise(resolve=>complete=resolve)),pending=c.mount(s.node,{});c.select(s.buttons[0]);c.select(s.buttons[4]);assert.equal(s.node.attributes['aria-busy'],'true');complete(h);await pending;assert.deepEqual(h.calls,['shoes']);assert.equal(s.node.dataset.previewState,'ready');assert.equal(s.node.attributes['aria-busy'],'false');
});
test('rapid outfit previews cancel old builds so a late completion cannot replace the latest model',async()=>{
 const builds=[],s=stage(),c=controls((_node,options)=>new Promise(resolve=>builds.push({options,resolve})));const a=c.mount(s.node,{wardrobe:{bottom:'skirt'}}),b=c.mount(s.node,{wardrobe:{bottom:'trousers'}},'lower');assert(builds[0].options.signal.aborted);assert(!builds[1].options.signal.aborted);const old=handle(),latest=handle();builds[1].resolve(latest);await b;builds[0].resolve(old);await a;c.select(s.buttons[4]);assert.equal(old.disposed,1);assert.deepEqual(old.calls,[]);assert.deepEqual(latest.calls,['lower','shoes']);
});
test('closing or replacing a modal while the renderer loads cancels it and releases late handles',async()=>{
 let complete,signal;const s=stage(),c=controls((_node,options)=>{signal=options.signal;return new Promise(resolve=>complete=resolve);}),p=c.mount(s.node,{}),h=handle();c.disposeWithin(s);s.hidden=true;complete(h);await p;assert(signal.aborted);assert.equal(h.disposed,1);assert.equal(s.node.dataset.previewState,'disposed');assert.equal(s.node.cleared,1);
});
test('an independently reopened modal has its own full-body camera, while the page retains its choice',async()=>{
 const page=stage(),first=stage(),second=stage(),c=controls(async()=>handle());await c.mount(page.node,{});c.select(page.buttons[4]);await c.mount(first.node,{});c.select(first.buttons[0]);c.disposeWithin(first);await c.mount(second.node,{});assert.equal(second.node.dataset.previewCamera,'full');assert.equal(page.node.dataset.previewCamera,'shoes');
});
