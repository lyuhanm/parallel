import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/life-scene.js',import.meta.url),'utf8').replace("import('./vendor/three-r180.js')",'mockLoad()');
test('closing a preview during the actual scene import prevents WebGL allocation or late DOM attachment',async()=>{let done,allocations=0;const scope={mockLoad:()=>new Promise(resolve=>done=resolve)};vm.runInNewContext(source,scope);const controller=new AbortController(),node={isConnected:true,innerHTML:''},pending=scope.ParallelScene.mount(node,{language:'en',signal:controller.signal});controller.abort();node.innerHTML='new dialog content';done({WebGLRenderer:class{constructor(){allocations++;}}});const h=await pending;assert.equal(allocations,0);assert.equal(node.innerHTML,'new dialog content');h.dispose();});
test('an already cancelled preview does not even request its 3D module',async()=>{let loads=0;const scope={mockLoad:()=>{loads++;return Promise.resolve({});}};vm.runInNewContext(source,scope);const c=new AbortController();c.abort();const node={isConnected:true,innerHTML:'retained'};await scope.ParallelScene.mount(node,{signal:c.signal});assert.equal(loads,0);assert.equal(node.innerHTML,'retained');});

import * as Three from '../public/vendor/three-r180.js';

test('failure while building a set releases the WebGL context and scene resources exactly once',async()=>{
  const released=[];
  class Renderer {
    domElement={style:{}};
    shadowMap={};
    setPixelRatio(){}
    setClearColor(){}
    dispose(){released.push('renderer');}
    forceContextLoss(){released.push('context');}
  }
  class Reflection {
    fromScene(){return {texture:{},dispose(){released.push('reflection');}};}
    dispose(){}
  }
  const scope={
    AbortController,devicePixelRatio:1,console:{warn(){}},
    mockLoad:async()=>({...Three,WebGLRenderer:Renderer,PMREMGenerator:Reflection}),
    loadCast:async()=>({prepare:async()=>({dispose(){released.push('cast');}})}),
    ParallelActivityScene:{resolve:()=>({kind:'idle'})},
    ParallelEnvironment:{build(T,world,h){
      h.box(1,1,1,h.material('#eeeeee'),0,0,0).geometry.addEventListener('dispose',()=>released.push('box'));
      throw Error('set unavailable');
    }},
    ParallelLife:{cover:()=>'/fixture.webp'}
  };
  vm.runInNewContext(source.replace("import('./portrait3d/scene-kit.js')",'loadCast()'),scope);
  const node={isConnected:true,dataset:{rendered:'true'},innerHTML:''};
  const handle=await scope.ParallelScene.mount(node,{preview:true});
  handle.dispose();
  assert.match(node.innerHTML,/scene-fallback/);
  assert.equal(node.dataset.rendered,undefined);
  assert.equal(scope.ParallelScene.at(node),undefined);
  assert.deepEqual(released,['cast','box','reflection','renderer','context']);
});
