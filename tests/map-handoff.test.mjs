import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/campus-pixel/index.js',import.meta.url),'utf8');
const campus={lat:37.42872,lng:-122.16972};
const mountainView={lat:37.416,lng:-122.087};

function fixture(){
  const callbacks={},tiles={},frames=[],actions=[],events={};
  const shell={clientWidth:360,clientHeight:590,querySelector:s=>s==='#mapTiles'?tiles:null};
  let pos=campus,level=14,moving=false;
  const map={on:(name,cb)=>{callbacks[name]=cb;},getCenter:()=>pos,getZoom:()=>level,isMoving:()=>moving};
  const ctx={
    window:{addEventListener:(type,fn)=>{events[type]=fn;}},
    document:{getElementById:id=>id==='campusMap'?shell:null},
    currentView:'other',mapMode:'street',mapCameraSync:false,vectorMap:map,vectorContainer:tiles,
    requestAnimationFrame:fn=>frames.push(fn),actions,ParallelV9:{},
    localStorage:{getItem:()=> 'street'},renderMap(){},positionMapMarkers(){},updateStreetStatus(){}
  };
  // Run the shipping controller, substituting just the expensive renderer swap.
  vm.runInNewContext(source.replace(/\}\)\(\);\s*$/, `
    setMode=(...args)=>actions.push(args);
    watchStreet(vectorMap);
    globalThis.cameraTools={entryCamera,streetLevel,worldView};
  })();`),ctx);
  const move=(z,center=campus,type)=>{
    const originalEvent=type?{type}:undefined;
    callbacks.movestart({originalEvent});
    pos=center;level=z;
    callbacks.moveend({originalEvent});
  };
  const flush=()=>frames.splice(0).forEach(fn=>fn());
  return {ctx,shell,actions,move,flush,events,setMoving:value=>{moving=value;},...ctx.cameraTools};
}

test('handoff retains coordinates and scale, with separate entry and exit thresholds',()=>{
  const {shell,entryCamera,streetLevel,worldView}=fixture();
  for(const z of [.6,1.57,4.2]){
    const camera=entryCamera(campus,streetLevel({...campus,z}),shell);
    assert.equal(camera.lat,campus.lat);assert.equal(camera.lng,campus.lng);
    assert.ok(Math.abs(camera.z-z)<1e-10);
  }
  assert.equal(entryCamera(campus,streetLevel({...campus,z:.47}),shell),null);
  assert.equal(entryCamera(campus,15.4,{clientWidth:3000,clientHeight:900}),null);
  assert.equal(entryCamera(mountainView,19,shell),null);
  assert.equal(worldView({clientWidth:360,clientHeight:450}).zoom,0);
});

test('only settled movement into Stanford changes the renderer, never resize, pitch or zoom-out',()=>{
  const {move,flush,actions,ctx}=fixture();
  move(17,mountainView,'wheel');flush();
  move(16,campus,'wheel');flush();
  move(16);move(16,campus,'resize');flush();
  ctx.mapCameraSync=true;move(16.3);flush();ctx.mapCameraSync=false;
  assert.equal(actions.length,0);
  move(16.7,campus,'wheel');flush();
  assert.equal(actions.length,1);assert.equal(actions[0][0],'pixel');
  assert.equal(actions[0][3].automatic,true);
});

test('pan across the boundary works, but interrupted gestures and detached maps cannot take over',()=>{
  const {move,flush,actions,setMoving,ctx}=fixture();
  move(16,mountainView);move(16,campus,'pointermove');flush();
  assert.equal(actions.length,1);
  move(17,campus,'wheel');setMoving(true);flush();setMoving(false);
  move(18,campus,'touchend');ctx.vectorMap=null;flush();
  assert.equal(actions.length,1);
});

test('wheel input during street startup stays in the map and respects the zoom direction',()=>{
  const {shell,ctx,events,actions}=fixture();
  ctx.vectorMap=null;ctx.mapZoom=14.5;ctx.mapCenter=campus;
  let prevented=0;
  const wheel=(deltaY,overMap)=>events.wheel({deltaY,target:{closest:()=>overMap?shell:null},preventDefault(){prevented++;}});
  wheel(-180,false);assert.equal(prevented,0);
  wheel(80,true);assert.ok(ctx.mapZoom<14.5);assert.equal(actions.length,0);
  wheel(-180,true);wheel(-180,true);
  assert.equal(prevented,3);assert.equal(actions.length,1);assert.equal(actions[0][0],'pixel');
});
