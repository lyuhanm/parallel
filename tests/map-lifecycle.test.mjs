import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../public/web-app.js',import.meta.url),'utf8');
const setup=source.slice(0,source.indexOf('\nscreenPoint=function'));
const renderWrapper=source.slice(source.indexOf('\nrender=function(view=currentView)'),source.indexOf('\nfunction updateInstallLabel'));
function harness(){
 let current=null,now=0,timer=0,removed=0,resized=0,created=0;
 const timers=new Map(),intervals=new Map(),maps=[],box={width:400,height:500,top:0,bottom:500},shell={dataset:{},classList:{toggle(){}},getBoundingClientRect:()=>box};
 const tile=()=>({isConnected:true,clientWidth:400,dataset:{},style:{},getBoundingClientRect:()=>box,replaceChildren(){},replaceWith(other){this.isConnected=false;current=other;other.isConnected=true;}});
 current=tile();
 class MapFixture{constructor(options){created++;this.options=options;this.handlers=new Map();this.touchZoomRotate={disableRotation(){}};this.features=[];maps.push(this);}on(name,fn){this.handlers.set(name,fn);}addControl(){}getCanvas(){return {getBoundingClientRect:()=>box};}getStyle(){return {layers:[{id:'roads'}]};}queryRenderedFeatures(){return this.features;}getZoom(){return 16;}getCenter(){return {lng:-122.17,lat:37.43};}resize(){resized++;}jumpTo(){}triggerRepaint(){this.handlers.get('render')?.();}remove(){removed++;}}
 const gl={Map:MapFixture,AttributionControl:class{},ScaleControl:class{}};
 const c={ParallelMapSources:{style:'local-style',loadStyle:async()=>({version:8,layers:[]}),request(){}},screenPoint(){},renderMap(){c.drawTiles();},render(view){c.currentView=view;current.isConnected=false;current=tile();c.renderMap();},currentView:'world',mapMode:'street',mapCenter:{lat:37.43,lng:-122.17},mapZoom:16,innerHeight:800,devicePixelRatio:3,
  $:selector=>selector==='#mapTiles'?current:selector==='#campusMap'?shell:null,$$:()=>[],document:{hidden:false,baseURI:'https://fixture.invalid/'},performance:{now:()=>now},console,URL,Promise,
  setTimeout(fn){timers.set(++timer,fn);return timer;},clearTimeout(id){timers.delete(id);},setInterval(fn){intervals.set(++timer,fn);return timer;},clearInterval(id){intervals.delete(id);},updateInstallLabel(){},positionMapMarkers(){},drawTiles(){c.ensureVectorMap();},gl,
 };
 vm.createContext(c);vm.runInContext(setup,c);vm.runInContext('mapLibraryPromise=Promise.resolve(gl);setMapNotice=()=>{};',c);
 return {c,maps,timers,intervals,box,gl,tile:()=>current,get created(){return created;},get removed(){return removed;},get resized(){return resized;},advance(ms=1000){now+=ms;const pending=[...timers.values()];timers.clear();for(const fn of pending)fn();for(const fn of [...intervals.values()])fn();},clock(ms){now=ms;}};
}

test('cloud page redraws retain one working map canvas, worker and tile cache',async()=>{
 const h=harness();await h.c.ensureVectorMap();assert.equal(h.created,1);const original=h.tile(),map=h.maps[0];
 vm.runInContext(renderWrapper,h.c);
 for(let i=0;i<8;i++)h.c.render('world');
 assert.equal(h.tile(),original);assert.equal(h.created,1);assert.equal(h.removed,0);assert(h.resized>=8);
 h.c.render('stories');assert.equal(h.removed,1);assert.equal(vm.runInContext('vectorMap',h.c),null);assert.equal(map.options.pixelRatio,1.5,'mobile map avoids a 3x GPU surface');
});

test('hidden or offscreen loading does not consume the visible map connection deadline',()=>{
 const h=harness();let fallbacks=0;h.c.fallback=()=>fallbacks++;h.c.tiles=h.tile();
 vm.runInContext('vectorContainer=tiles;fallbackMap=fallback;watchMapDeadline(tiles,mapGeneration);',h.c);
 h.c.document.hidden=true;for(let i=0;i<100;i++)h.advance();assert.equal(fallbacks,0);
 h.c.document.hidden=false;h.box.top=1200;h.box.bottom=1700;for(let i=0;i<20;i++)h.advance();assert.equal(fallbacks,0);
 h.box.top=0;h.box.bottom=500;for(let i=0;i<11;i++)h.advance();assert.equal(fallbacks,0);h.advance();assert.equal(fallbacks,1);
});

test('an offscreen map keeps its observed container through cloud redraws and mounts when scrolled into view',async()=>{
 const h=harness(),observers=[];h.box.top=1400;h.box.bottom=1900;
 h.c.IntersectionObserver=class{constructor(fn){this.fn=fn;observers.push(this);}observe(node){this.node=node;}disconnect(){}};
 vm.runInContext(renderWrapper,h.c);await h.c.ensureVectorMap();const original=h.tile();assert.equal(h.created,0);
 for(let i=0;i<4;i++)h.c.render('world');assert.equal(h.tile(),original);assert.equal(observers.length,1);assert.equal(observers[0].node,original);
 h.box.top=0;h.box.bottom=500;observers[0].fn([{isIntersecting:true}]);await new Promise(r=>setImmediate(r));assert.equal(h.created,1);assert.equal(h.tile(),original);
});

test('rendered road geometry becomes ready without waiting for all glyphs, and context restoration recovers it',async()=>{
 const h=harness();await h.c.ensureVectorMap();const map=h.maps[0];map.features=[{sourceLayer:'transportation',geometry:{type:'LineString'}}];
 map.handlers.get('render')();assert.equal(vm.runInContext('streetReady',h.c),true);assert.equal(h.timers.size,0);
 map.handlers.get('webglcontextlost')();assert.equal(vm.runInContext('streetReady',h.c),false);assert.equal(h.timers.size,1);assert.equal(h.intervals.size,1);
 map.handlers.get('render')();assert.equal(vm.runInContext('streetReady',h.c),false,'cached geometry cannot prove a lost GPU context is rendering');map.handlers.get('webglcontextrestored')();assert.equal(vm.runInContext('streetReady',h.c),true,'restoration in the same millisecond bypasses the previous render throttle');assert.equal(h.created,1);assert.equal(h.removed,0);assert.equal(h.timers.size,0);assert.equal(h.intervals.size,0);
});

test('a restored static map keeps checking until its geometry has rendered again',async()=>{
 const h=harness();await h.c.ensureVectorMap();const map=h.maps[0];map.features=[{sourceLayer:'building',geometry:{type:'Polygon'}}];map.handlers.get('render')();
 map.handlers.get('webglcontextlost')();map.features=[];map.handlers.get('webglcontextrestored')();assert.equal(vm.runInContext('streetReady',h.c),false);assert.equal(h.intervals.size,1);
 map.features=[{sourceLayer:'building',geometry:{type:'Polygon'}}];h.advance();assert.equal(vm.runInContext('streetReady',h.c),true);assert.equal(h.intervals.size,0);assert.equal(h.timers.size,0);
});

test('a detailed ocean or park tile is usable geography while an empty background is not',async()=>{
 const h=harness();await h.c.ensureVectorMap();const map=h.maps[0];h.c.tiles=h.tile();h.c.map=map;
 assert.equal(vm.runInContext('hasVisibleStreetMap(tiles,map,tiles.getBoundingClientRect())',h.c),false);
 for(const sourceLayer of ['water','landcover']){map.features=[{sourceLayer,geometry:{type:'Polygon'}}];assert.equal(vm.runInContext('hasVisibleStreetMap(tiles,map,tiles.getBoundingClientRect())',h.c),true);}
});

test('moving a ready map into a persistently blank viewport re-arms the bounded connection deadline',async()=>{
 const h=harness();let fallbacks=0;h.c.fallback=()=>fallbacks++;vm.runInContext('fallbackMap=fallback;',h.c);await h.c.ensureVectorMap();const map=h.maps[0];
 map.features=[{sourceLayer:'transportation',geometry:{type:'LineString'}}];map.handlers.get('render')();assert.equal(vm.runInContext('streetReady',h.c),true);
 map.features=[];map.handlers.get('moveend')();assert.equal(vm.runInContext('streetReady',h.c),true,'keep the last ready view during the short tile handoff');h.advance(600);
 assert.equal(vm.runInContext('streetReady',h.c),false);assert.equal(h.intervals.size,1);for(let i=0;i<12;i++)h.advance();assert.equal(fallbacks,1);assert.equal(h.created,1,'a blank viewport does not immediately destroy a healthy map context');
});

test('a cached viewport reached during a quick pan remains ready without loading or fallback',async()=>{
 const h=harness();await h.c.ensureVectorMap();const map=h.maps[0];map.features=[{sourceLayer:'building',geometry:{type:'Polygon'}}];map.handlers.get('render')();
 map.features=[];map.handlers.get('moveend')();map.features=[{sourceLayer:'building',geometry:{type:'Polygon'}}];h.advance(600);
 assert.equal(vm.runInContext('streetReady',h.c),true);assert.equal(h.intervals.size,0);assert.equal(h.timers.size,0);
});
