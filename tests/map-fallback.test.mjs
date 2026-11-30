import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const v9=readFileSync(new URL('../public/v9.js',import.meta.url),'utf8'),app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),css=readFileSync(new URL('../public/v9.css',import.meta.url),'utf8');
const lineStarting=prefix=>v9.split('\n').find(line=>line.startsWith(prefix));

test('world rerenders keep the schematic SVG and an already-selected fallback mode',()=>{
 const original='<section class="world-stage"><div id="campusMap"><svg class="map-art" id="mapArt"></svg><div class="map-toggles"><button>Hidden modes</button></div><div id="mapTiles"></div></div></section>';
 const c={mapMode:'illustration',mapCenter:{lat:37.4281,lng:-122.1696},mapZoom:15.5,v15MapFocused:true,backend:null,v9OldWorld:()=>original,v9lang:'zh',tr:zh=>zh,v9Budget:()=>'',v9Live:()=>'',v9Nearby:()=>'',v9syncError:false};
 vm.createContext(c);vm.runInContext(lineStarting('renderWorld=function()'),c);
 const html=c.renderWorld();
 c.v15MapFocused=false;c.backend={authenticated:true,life:{activity:{position:{lat:37.39,lng:-122.08}}}};c.renderWorld();
 assert.equal(c.mapCenter.lat,37.4281,'a later account sync cannot move the campus schematic outside its drawing');
 assert.equal(c.mapZoom,15.5);
 assert.equal(c.mapMode,'illustration');assert(html.includes('<svg class="map-art" id="mapArt">'));
 assert(!html.includes('Hidden modes'));assert(html.includes('id="mapTiles"'));
});

function fixture(){
 let click;
 const art={innerHTML:'',setAttribute(key,value){this[key]=value;}},overlay={innerHTML:''},shell={clientWidth:900,clientHeight:550,classList:{toggle(){}}},notice={textContent:'',children:[],append(button){this.children.push(button);}},foot={textContent:''},attribution={innerHTML:''};
 const c={mapMode:'street',mapCenter:{lat:48.85,lng:2.35},mapZoom:5,streetReady:false,document:{createElement:()=>({dataset:{}})},window:{addEventListener:(type,fn)=>{if(type==='click')click=fn;}},tr:zh=>zh,state:{position:'oval',paused:false,profile:{name:'Fictional Alex',extro:50}},places:[{id:'oval',lat:37.43017,lng:-122.16925,name:'The Oval',kind:'park'}],place:()=>c.places[0],esc:String,icon:()=>'',avatar:()=>'',visiblePeople:()=>[],$:selector=>({'#mapArt':art,'#mapOverlay':overlay,'#campusMap':shell,'#mapAttribution':attribution,'#mapLoadNotice':notice,'.expanded-map .map-footer>span':foot}[selector]),drawTiles(){},releaseVectorMap(){c.streetReady=false;},setMapNotice:text=>{notice.textContent=text;},v9MapStatus(){}};
 vm.createContext(c);
 vm.runInContext(app.slice(app.indexOf('function mercator('),app.indexOf('function drawTiles()')),c);
 const fallbackLines=v9.split('\n'),fallbackStart=fallbackLines.findIndex(line=>line.startsWith('let v45FallbackCamera='));
 vm.runInContext(fallbackLines.slice(fallbackStart,fallbackStart+4).join('\n'),c);
 vm.runInContext(lineStarting('updateStreetStatus=function()'),c);
 return {c,art,overlay,shell,notice,foot,click:(action)=>click({target:{closest:()=>({dataset:{action}})}})};
}

test('failure draws local roads and buildings with clickable places instead of leaving a green map',()=>{
 const {c,art,overlay,notice}=fixture();c.fallbackMap('network failed');
 assert.equal(c.mapMode,'illustration');assert.equal(c.mapZoom,15.5);
 assert.equal(c.mapCenter.lat,37.4281);assert.equal(c.mapCenter.lng,-122.1696);
 assert(art.innerHTML.includes('<polyline points='),'the original projected campus roads are actually drawn');
 assert(art.innerHTML.includes('<g transform="translate('),'the original campus buildings are actually drawn');
 assert(overlay.innerHTML.includes('data-action="place" data-id="oval"'));
 assert(notice.textContent.includes('校园简图'));assert.equal(notice.children[0].dataset.action,'retryStreet');
 const before=art.innerHTML;c.mapZoom+=1;c.renderMap();assert.notEqual(art.innerHTML,before,'fallback zoom redraws the projected geometry');
});

test('explicit retry restores the requested global camera; choosing a region starts a fresh street request',()=>{
 const {c,click}=fixture();c.fallbackMap('offline');click('retryStreet');
 assert.equal(c.mapMode,'street');assert.equal(c.mapCenter.lat,48.85);assert.equal(c.mapCenter.lng,2.35);assert.equal(c.mapZoom,5);
 c.fallbackMap('offline again');click('region');
 assert.equal(c.mapMode,'street');c.mapCenter={lat:37.44,lng:-122.15};c.mapZoom=14;c.v45RestoreStreetCamera();
 assert.equal(c.mapCenter.lat,37.44,'a newly chosen region is never overwritten by the saved camera');
});

test('status never labels the schematic as real streets and pending canvas cannot cover it',()=>{
 const {c,foot,art}=fixture();c.updateStreetStatus();assert(foot.textContent.includes('校园简图'));
 c.fallbackMap('offline');c.updateStreetStatus();assert(foot.textContent.includes('仅供示意'));assert(art['aria-label'].includes('非真实街道'));
 c.mapMode='street';c.streetReady=true;c.updateStreetStatus();assert(foot.textContent.includes('真实街道与建筑'));
 assert(css.includes('.map-shell .map-art{display:block!important;opacity:1}'));
 assert(css.includes('.map-shell.street:not(.street-ready) .map-art{opacity:1}'),'the pending schematic overrides the older low-opacity street rule');
 assert(css.includes('.map-shell:not(.street-ready) .map-tiles{background:transparent}'));
 assert(css.includes('.map-shell:not(.street-ready) .maplibregl-canvas{opacity:0}'));
 assert(!css.includes('.map-shell .map-art{display:none!important}'));
});

test('the initial world requests real streets before any fallback is chosen',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(app,/let currentView='world',currentFilter='all',mapMode='street'/);
});
