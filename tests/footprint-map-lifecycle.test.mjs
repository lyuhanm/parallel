import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/footprints.js',import.meta.url),'utf8');

test('story status redraws preserve a loading or ready route map and its selected day',()=>{
 let current,removed=0,resized=0,refreshed=0;
 const node=()=>({isConnected:true,replaceWith(other){this.isConnected=false;current=other;other.isConnected=true;}});current=node();
 const original=current,v={node:current,map:{resize(){resized++;}},selected:2};
 const c={currentView:'stories',sync:()=> 'owner',view:()=>v,release(){removed++;v.node=null;v.map=null;},render(){current.isConnected=false;current=node();},document:{getElementById:()=>current},paint(){},mountMap(){},refresh(){refreshed++;}};
 vm.createContext(c);vm.runInContext(source.slice(source.indexOf(' const oldRender=render;'),source.indexOf(' const oldIdentity=')),c);
 for(let i=0;i<6;i++)c.render('stories');
 assert.equal(current,original);assert.equal(v.selected,2);assert.equal(removed,0);assert.equal(resized,6);assert.equal(refreshed,6);
 c.render('world');assert.equal(removed,1);
});

test('one pending route mount survives another refresh and shows the route on style.load before all resources finish',async()=>{
 let resolveStyle,created=0,releases=0;
 const updates=[],handlers=new Map(),node={isConnected:true,clientWidth:400,querySelector:()=>null};
 const v={id:'today',ticket:0,map:null,node:null};
 class MapFixture{constructor(options){created++;this.options=options;}on(name,fn){handlers.set(name,fn);}addControl(){}}
 const c={document:{getElementById:()=>node},mapLibrary:{Map:MapFixture,AttributionControl:class{},NavigationControl:class{}},ParallelMapSources:{loadStyle:()=>new Promise(r=>resolveStyle=r),request(){}},owner:'owner',v9Me:()=> 'owner',t:z=>z,
  release(v){releases++;v.ticket++;v.map=null;v.node=null;v.mounting=false;v.ready=false;v.styleReady=false;},watchRouteDeadline(){},updateMap(_v,fit){updates.push(fit);},fallbackRoute(){assert.fail('unexpected fallback');},performance:{now:()=>0},Promise,
 };
 vm.createContext(c);vm.runInContext(source.slice(source.indexOf(' async function mountMap'),source.indexOf(' async function refresh')),c);
 const first=c.mountMap(v);await c.mountMap(v);assert.equal(releases,1);assert.equal(v.mounting,true);resolveStyle({version:8,layers:[]});await first;
 assert.equal(created,1);assert.equal(v.mounting,false);assert.equal(v.styleReady,false);handlers.get('style.load')();assert.equal(v.styleReady,true);assert.equal(updates.at(-1),true,'route is fitted before waiting for final map load');assert.equal(v.map.options.pixelRatio,1);
});

test('a route map restored within the readiness throttle becomes visible without waiting for another frame',async()=>{
 const handlers=new Map(),node={isConnected:true,clientWidth:400,querySelector:()=>null},v={id:'today',ticket:0};let deadlines=0;
 class MapFixture{on(name,fn){handlers.set(name,fn);}addControl(){}resize(){}triggerRepaint(){handlers.get('render')?.();}queryRenderedFeatures(){return [{sourceLayer:'building',geometry:{type:'Polygon'}}];}}
 const c={document:{getElementById:()=>node},mapLibrary:{Map:MapFixture,AttributionControl:class{},NavigationControl:class{}},ParallelMapSources:{loadStyle:async()=>({version:8,layers:[]}),request(){}},owner:'owner',v9Me:()=> 'owner',t:z=>z,
  release(v){v.ticket++;v.map=null;v.node=null;v.mounting=false;v.ready=false;v.styleReady=false;},watchRouteDeadline(){deadlines++;},clearTimeout(){},status(){},updateMap(){},fallbackRoute(){assert.fail('unexpected fallback');},performance:{now:()=>0},Promise,
 };
 vm.createContext(c);vm.runInContext(source.slice(source.indexOf(' async function mountMap'),source.indexOf(' async function refresh')),c);await c.mountMap(v);
 handlers.get('style.load')();handlers.get('render')();assert.equal(v.ready,true);handlers.get('webglcontextlost')();assert.equal(v.ready,false);handlers.get('render')();assert.equal(v.ready,false);handlers.get('webglcontextrestored')();assert.equal(v.ready,true);assert.equal(deadlines,2);
});

test('a route map rechecks geography after a settled pan and can recover the new viewport',async()=>{
 const handlers=new Map(),timers=new Map(),node={isConnected:true,clientWidth:400,querySelector:()=>null},v={id:'today',ticket:0};let deadlines=0,now=0,next=0,features=[{sourceLayer:'building',geometry:{type:'Polygon'}}];
 class MapFixture{on(name,fn){handlers.set(name,fn);}addControl(){}queryRenderedFeatures(){return features;}}
 const c={document:{getElementById:()=>node},mapLibrary:{Map:MapFixture,AttributionControl:class{},NavigationControl:class{}},ParallelMapSources:{loadStyle:async()=>({version:8,layers:[]}),request(){}},owner:'owner',v9Me:()=> 'owner',t:z=>z,
  release(v){v.ticket++;v.map=null;v.node=null;v.mounting=false;v.ready=false;v.styleReady=false;},watchRouteDeadline(){deadlines++;},routeForeground:()=>true,setTimeout(fn){timers.set(++next,fn);return next;},clearTimeout(id){timers.delete(id);},status(){},updateMap(){},fallbackRoute(){assert.fail('unexpected fallback');},performance:{now:()=>now},Promise,
 };
 vm.createContext(c);vm.runInContext(source.slice(source.indexOf(' async function mountMap'),source.indexOf(' async function refresh')),c);await c.mountMap(v);handlers.get('style.load')();handlers.get('render')();assert.equal(v.ready,true);
 features=[];handlers.get('moveend')();assert.equal(v.ready,true);now=600;const check=timers.values().next().value;timers.clear();check();assert.equal(v.ready,false);assert.equal(deadlines,2);
 features=[{sourceLayer:'water',geometry:{type:'Polygon'}}];now=1600;v.checkReady();assert.equal(v.ready,true);
});
