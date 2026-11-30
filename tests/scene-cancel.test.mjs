import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/life-scene.js',import.meta.url),'utf8').replace("import('./vendor/three-r180.js')",'mockLoad()');
test('closing a preview during the actual scene import prevents WebGL allocation or late DOM attachment',async()=>{let done,allocations=0;const scope={mockLoad:()=>new Promise(resolve=>done=resolve)};vm.runInNewContext(source,scope);const controller=new AbortController(),node={isConnected:true,innerHTML:''},pending=scope.ParallelScene.mount(node,{language:'en',signal:controller.signal});controller.abort();node.innerHTML='new dialog content';done({WebGLRenderer:class{constructor(){allocations++;}}});const h=await pending;assert.equal(allocations,0);assert.equal(node.innerHTML,'new dialog content');h.dispose();});
test('an already cancelled preview does not even request its 3D module',async()=>{let loads=0;const scope={mockLoad:()=>{loads++;return Promise.resolve({});}};vm.runInNewContext(source,scope);const c=new AbortController();c.abort();const node={isConnected:true,innerHTML:'retained'};await scope.ParallelScene.mount(node,{signal:c.signal});assert.equal(loads,0);assert.equal(node.innerHTML,'retained');});
