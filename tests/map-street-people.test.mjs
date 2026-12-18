import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
const v9=read('v9.js');
const legacyPins=v9.slice(v9.indexOf('positionMapMarkers=function'),v9.indexOf('\nconst v9Notice'));
const campus=read('campus-pixel/index.js');
const me={lat:37.42872,lng:-122.16972},residence={lat:37.426081,lng:-122.157824};
const city={lat:37.416,lng:-122.087};
const people=()=>Array.from({length:23},(_,i)=>({
  id:'fictional-'+i,name:'Example '+i,image:'/fixture-'+i+'.png',activityLabel:'Reading',
  paused:i%4===0,dormant:i%5===0,atHome:i<12,
  position:i>=21?city:i<12?residence:{lat:me.lat+i*.0002,lng:me.lng-i*.0003}
}));

// Exercise the real v9 marker reconciliation and both camera entry points.
// Fake only the DOM and the Mercator projection; no auth or server requests.
function fixture(width=350,height=590,world=people()){
  const pins=[],frames=[],events={},tiles={},noop=()=>{};
  const overlay={append(el){pins.push(el);}};
  const classes={add:noop,remove:noop,toggle:noop};
  const create=()=>({
    style:{setProperty(k,v){this[k]=v;}},dataset:{},classList:classes,
    append(child){this.firstElementChild=child;},
    setAttribute(key,value){this[key]=value;},getAttribute(key){return this[key];},
    remove(){pins.splice(pins.indexOf(this),1);}
  });
  const count={},hint={};
  const peers=()=>pins.filter(n=>n.className==='v9-pin');
  const shell={
    ...create(),clientWidth:width,clientHeight:height,isConnected:true,closest:()=>null,
    parentElement:{querySelector:s=>s==='.street-everyone'?count:hint},
    querySelector:s=>s==='#mapTiles'?tiles:s==='#mapOverlay'?overlay:pins.find(n=>'.'+(n.className||n.class)===s),
    querySelectorAll:s=>s==='.v9-pin'?peers():[]
  };
  const north=lat=>Math.asinh(Math.tan(lat*Math.PI/180))/(2*Math.PI);
  const map={
    on:noop,getCenter:()=>ctx.mapCenter,getZoom:()=>ctx.mapZoom,
    project([lng,lat]){
      const px=512*2**ctx.mapZoom;
      return {x:shell.clientWidth/2+px*(lng-ctx.mapCenter.lng)/360,
        y:shell.clientHeight/2-px*(north(lat)-north(ctx.mapCenter.lat))};
    }
  };
  const ctx={
    document:{getElementById:id=>id==='campusMap'?shell:null,createElement:create,createElementNS:create},
    window:{addEventListener(k,fn){events[k]=fn;}},
    requestAnimationFrame:fn=>frames.push(fn),clearTimeout:noop,
    localStorage:{getItem:()=>null,setItem:noop},renderMap(){ctx.positionMapMarkers();},updateStreetStatus:noop,
    $:s=>s==='#mapOverlay'?overlay:null,$$:s=>s==='.v9-pin'?peers():[],
    screenPoint:(lat,lng)=>map.project([lng,lat]),tr:s=>s,esc:String,v20PeerBadge:()=>'',v9lang:'zh',
    currentView:'other',mapMode:'pixel',vectorMap:map,vectorContainer:tiles,streetReady:true,
    mapCenter:me,mapZoom:16,mapSelected:null,v15MapFocused:false,v45FallbackCamera:null,
    ParallelRandom:{EVGR:residence},ParallelV9:{},v9Me:()=> 'owner',v9store:{owner:'owner'},
    backend:{authenticated:true,user:{id:'owner'}},lifeManual:()=>false,lifeNow:()=>({position:me}),
    v9community:{world,nearby:world.slice(0,2)}
  };
  vm.createContext(ctx);vm.runInContext(legacyPins,ctx);vm.runInContext(campus,ctx);
  const click=dataset=>events.click({target:{closest:()=>({dataset})},preventDefault:noop,stopImmediatePropagation:noop});
  const refresh=()=>{ctx.positionMapMarkers();for(const fn of frames.splice(0))fn();};
  return {ctx,shell,click,refresh,peers,count};
}

function checkTargets({ctx,peers,shell}){
  const visible=peers().filter(p=>!p.hidden);
  assert.deepEqual(visible.map(p=>p.dataset.id).sort(),ctx.v9community.world.map(p=>p.id).sort());
  const d=parseFloat(shell.style['--portrait-diameter']);
  assert.ok(d>=30);
  const seen=[];
  for(const p of visible){
    assert.equal(p.dataset.nine,'viewPeer');
    const x=parseFloat(p.style.left),y=parseFloat(p.style.top);
    assert.ok(x>=d/2&&x<=shell.clientWidth-d/2&&y>=d/2&&y<=shell.clientHeight-d/2);
    assert.ok(seen.every(([a,b])=>Math.abs(a-x)>=d||Math.abs(b-y)>=d),'each avatar remains separately clickable');
    seen.push([x,y]);
  }
}

test('street camera shows all 23 public users, not just the two nearby or outside campus',()=>{
  for(const [width,height] of [[350,590],[280,450],[1024,640]]){
    const h=fixture(width,height);
    h.click({campus:'street'});
    assert.equal(h.ctx.mapMode,'street');
    assert.ok(h.ctx.mapZoom<13.8);
    assert.equal(h.count.textContent,'全部 23 人');
    checkTargets(h);
    const lines=h.shell.querySelector('.street-leaders');
    assert.match(lines.firstElementChild.d,/^M[\d.]+ [\d.]+L\d+ \d+/);
    assert.equal(lines['aria-hidden'],'true');
    const first=h.peers()[0];
    h.refresh();
    assert.equal(h.peers()[0],first);
    assert.equal(h.shell.querySelector('.street-leaders'),lines);
    h.click({action:'region',region:'world'});
    assert.ok(h.peers().every(n=>n.hidden));
    assert.equal(h.shell.querySelector('.street-leaders'),undefined);
    assert.equal(h.shell.querySelector('.stanford-jump').textContent,'斯坦福 · 23 人');
    h.click({nine:'fitWorld'});
    checkTargets(h);
  }
});

test('a shared residence is projected at EVGR and yields distinct targets, even on a narrow phone',()=>{
  const residents=people().map((p,i)=>({...p,atHome:true,position:{lat:1+i,lng:2+i}}));
  const h=fixture(288,440,residents);
  h.click({nine:'fitWorld'});
  checkTargets(h);
  assert.ok(Math.abs(h.ctx.mapCenter.lng-residence.lng)<.01);
  const byId=()=>Object.fromEntries(h.peers().map(p=>[p.dataset.id,[p.style.left,p.style.top]]));
  const first=byId();
  residents.reverse();h.refresh();
  assert.deepEqual(byId(),first);
});

test('late community results and viewport changes reframe, while sign-out removes stale peers',()=>{
  const h=fixture(1024,640,[]);
  h.click({campus:'street'});
  h.ctx.v9community.world=people();h.refresh();
  checkTargets(h);
  h.shell.clientWidth=300;h.refresh();
  checkTargets(h);
  h.ctx.v9community.world.pop();h.refresh();
  assert.equal(h.peers().length,22);
  h.ctx.v9store.owner='other';h.refresh();
  assert.equal(h.peers().length,0);assert.equal(h.count.hidden,true);
});

test('a partial first refresh cannot keep later users outside the street viewport',()=>{
  const h=fixture(350,590,people().slice(0,2));
  h.click({campus:'street'});checkTargets(h);
  const initial=h.ctx.mapZoom;
  h.ctx.v9community.world=people();h.refresh();checkTargets(h);
  assert.ok(h.ctx.mapZoom<initial);
});

test('a replacement street map starts at the full group even at the previous window size',()=>{
  const h=fixture(390,590);
  h.click({campus:'street'});checkTargets(h);
  const first=h.ctx.mapZoom;
  // A login redraw can restore the old personal camera and replace the shell
  // before the next MapLibre frame, without changing its size or peer count.
  h.shell.isConnected=false;
  const replacement={...h.shell,isConnected:true};
  h.ctx.document.getElementById=id=>id==='campusMap'?replacement:null;
  h.ctx.mapZoom=16;h.ctx.mapCenter=residence;
  h.ctx.renderMap();
  assert.equal(h.ctx.mapZoom,first);
  checkTargets({...h,shell:replacement});
});
