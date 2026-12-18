'use strict';
// OpenFreeMap permits commercial web/app use. No OSM public raster requests.
const MAP_STYLE=ParallelMapSources.style;
const MAP_LIBRARY='./vendor/maplibre-gl-v6.14.0.mjs';
async function loadMapLibrary(){if(!mapLibraryPromise){const attempt=mapLibraryAttempt,url=MAP_LIBRARY+(attempt?'?retry='+attempt:'');mapLibraryPromise=import(url).then(gl=>{gl.setWorkerUrl(new URL('./vendor/maplibre-gl-worker-v6.14.0.mjs',document.baseURI).href);gl.setWorkerCount(1);return gl;}).catch(e=>{mapLibraryPromise=null;mapLibraryAttempt=attempt+1;throw e;});}return mapLibraryPromise;}
let vectorMap=null,vectorContainer=null,mapLibraryPromise=null,mapLibraryAttempt=0,mapLoadTimer=null,mapGeneration=0,mapResizeObserver=null,mapPageRendering=false,mapViewportCheckTimer=null;
let mapReadinessTimer=null;
let mapCameraSync=false,deferredInstall=null;
let streetReady=false,mapViewportObserver=null;
let mapLoadStage='组件';
const previousScreenPoint=screenPoint,previousMapRenderer=renderMap,previousPageRenderer=render;
// Landmarks belong inside MapLibre's gesture surface so a wheel or a pinch
// over a pin reaches the same handler as a gesture over the map itself.
// Return them to the page before the renderer is disposed or reused.
function restoreMapOverlay(){
  const overlay=vectorContainer?.querySelector?.('#mapOverlay');
  if(overlay)vectorContainer.after(overlay);
}
function releaseVectorMap(){restoreMapOverlay();mapViewportObserver?.disconnect();mapViewportObserver=null;mapResizeObserver?.disconnect();mapResizeObserver=null;streetReady=false;mapGeneration++;clearTimeout(mapLoadTimer);clearTimeout(mapViewportCheckTimer);clearInterval(mapReadinessTimer);if(vectorContainer)vectorContainer.dataset.loading='false';vectorMap?.remove();vectorMap=null;vectorContainer=null;}
function mapForeground(tiles){const box=tiles.getBoundingClientRect();return !document.hidden&&box.width>100&&box.height>100&&box.top<innerHeight+100&&box.bottom> -100;}
function watchMapDeadline(tiles,generation){
  clearTimeout(mapLoadTimer);let waited=0,last=performance.now();
  const check=()=>{if(vectorContainer!==tiles||generation!==mapGeneration||mapMode!=='street'||streetReady)return;const now=performance.now();if(mapForeground(tiles))waited+=Math.min(1500,now-last);last=now;if(waited>=12000){fallbackMap('地图'+mapLoadStage+'连接超时。');return;}mapLoadTimer=setTimeout(check,1000);};
  mapLoadTimer=setTimeout(check,1000);
}
function hasVisibleStreetMap(tiles,map,shell){
  const box=tiles.getBoundingClientRect(),canvas=map.getCanvas().getBoundingClientRect();
  if(!shell||box.width<=100||box.height<=100||canvas.width<=100||canvas.height<=100||Math.abs(box.top-shell.top)>=3)return false;
  // Visible roads/buildings are proof of rendering. Waiting for every tile,
  // glyph and sprite can otherwise discard a map which is already usable.
  if(!map.getStyle()?.layers?.length)return false;
  if(map.getZoom()<11)return map.queryRenderedFeatures().some(f=>['water','boundary','place','landcover'].includes(f.sourceLayer||f.layer?.['source-layer']));
  return map.queryRenderedFeatures().some(f=>
    ['building','transportation','water','landcover','landuse','park'].includes(f.sourceLayer||f.layer?.['source-layer'])&&
    ['Polygon','MultiPolygon','LineString','MultiLineString'].includes(f.geometry?.type));
}
function updateStreetStatus(){
  const shell=$('#campusMap');if(!shell)return;
  shell.classList.toggle('street-ready',mapMode==='street'&&streetReady);
  const foot=$('.expanded-map .map-footer>span');if(foot)foot.innerHTML='<i class="green-dot"></i> '+(mapMode==='street'?(streetReady?'OpenFreeMap 真实街道已加载 · 道路与建筑可缩放':'真实街道尚未显示 · 正在检查地图连接'):'插画示意 · 道路与建筑位置近似')+' · 分身位置属于虚拟世界';
  const at=$('#mapAttribution');if(at)at.hidden=mapMode==='street'&&streetReady;
  const button=$('.map-3d-toggle');if(button)button.disabled=mapMode!=='street'||!streetReady;
}
function setMapNotice(text){const shell=$('#campusMap');if(!shell)return;let notice=$('#mapLoadNotice');if(!notice){notice=document.createElement('div');notice.id='mapLoadNotice';notice.className='map-load-notice';notice.setAttribute('role','status');shell.append(notice);}notice.textContent=text;}
function fallbackMap(message){releaseVectorMap();mapMode='illustration';renderMap();setMapNotice(message+' 当前为插画示意，不是真实街道。');const button=document.createElement('button');button.type='button';button.dataset.action='retryStreet';button.textContent='重新连接真实街道';$('#mapLoadNotice')?.append(button);}
async function ensureVectorMap(){
  const tiles=$('#mapTiles');if(!tiles||mapMode!=='street'||mapPageRendering)return;
  // Track even a deferred viewport. A later status redraw must not leave the
  // observer attached to a detached element while the visible map never starts.
  if(vectorContainer!==tiles){releaseVectorMap();vectorContainer=tiles;tiles.replaceChildren();}
  const rect=tiles.getBoundingClientRect();if(typeof IntersectionObserver==='function'&&(rect.top>innerHeight+300||rect.bottom< -200)){if(!mapViewportObserver){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();if(mapViewportObserver===observer)mapViewportObserver=null;if(tiles.isConnected)ensureVectorMap();}},{rootMargin:'300px'});mapViewportObserver=observer;observer.observe(tiles);}return;}
  // MapLibre's .maplibregl-map rule uses position:relative. Keep this layer
  // pinned to the viewport even when the library CSS loads after app CSS.
  Object.assign(tiles.style,{position:'absolute',inset:'0',width:'100%',height:'100%'});
  if(vectorMap){
    const surface=vectorMap.getCanvasContainer?.(),overlay=$('#mapOverlay');
    if(surface&&overlay&&overlay.parentNode!==surface)surface.append(overlay);
    mapCameraSync=true;vectorMap.resize();vectorMap.jumpTo({center:[mapCenter.lng,mapCenter.lat],zoom:mapZoom});mapCameraSync=false;return;}
  if(tiles.dataset.loading==='true')return;
  const generation=mapGeneration;
  mapLoadStage='组件';tiles.dataset.loading='true';setMapNotice('正在连接地图组件…');
  watchMapDeadline(tiles,generation);
  try{
    const [gl,style]=await Promise.all([loadMapLibrary(),ParallelMapSources.loadStyle()]);
    if(!tiles.isConnected||mapMode!=='street'||vectorContainer!==tiles||generation!==mapGeneration)return;
    mapLoadStage='街道数据';setMapNotice('地图组件已连接，正在载入真实道路与建筑…');
    const map=new gl.Map({container:tiles,style,center:[mapCenter.lng,mapCenter.lat],zoom:mapZoom,
      minZoom:0,maxZoom:20,pixelRatio:Math.min(globalThis.devicePixelRatio||1,tiles.clientWidth<600?1.5:2),transformRequest:ParallelMapSources.request,attributionControl:false,dragRotate:false,pitchWithRotate:false,renderWorldCopies:false});
    vectorMap=map;
    map.getCanvasContainer?.().append($('#mapOverlay'));
    $('#campusMap').dataset.vectorActive='true';map.touchZoomRotate.disableRotation();
    map.addControl(new gl.AttributionControl({compact:false}),'bottom-right');
    map.addControl(new gl.ScaleControl({maxWidth:100,unit:'metric'}),'bottom-left');
    const synchronize=()=>{if(vectorMap!==map||mapCameraSync||mapMode!=='street')return;
      const center=map.getCenter();mapCenter={lat:center.lat,lng:center.lng};mapZoom=map.getZoom();if(!streetReady&&typeof drawArt==='function')drawArt();positionMapMarkers();};
    map.on('move',synchronize);
    let lastVisibilityCheck=-Infinity,contextLost=false;
    const confirmVisibleMap=()=>{
      if(vectorMap!==map||mapMode!=='street'||contextLost)return;
      if(streetReady)return;
      const now=performance.now();if(now-lastVisibilityCheck<500)return;lastVisibilityCheck=now;
      if(!hasVisibleStreetMap(tiles,map,$('#campusMap')?.getBoundingClientRect()))return;
      if(!streetReady){streetReady=true;clearTimeout(mapLoadTimer);clearInterval(mapReadinessTimer);$('#mapLoadNotice')?.remove();tiles.dataset.loading='false';if(typeof decorateRealMap==='function')decorateRealMap(map);}
      updateStreetStatus();positionMapMarkers();
    };
    const scheduleViewportCheck=()=>{clearTimeout(mapViewportCheckTimer);mapViewportCheckTimer=setTimeout(()=>{
      if(vectorMap!==map||mapMode!=='street'||contextLost||!mapForeground(tiles))return;
      if(map.isMoving?.()){scheduleViewportCheck();return;}
      if(!streetReady){confirmVisibleMap();return;}
      if(hasVisibleStreetMap(tiles,map,$('#campusMap')?.getBoundingClientRect()))return;
      // A previously loaded map can still move into a failed/uncached region.
      // Verify the settled viewport, rather than treating first load as forever ready.
      streetReady=false;lastVisibilityCheck=-Infinity;tiles.dataset.loading='true';setMapNotice('地图组件已连接，正在载入真实道路与建筑…');if(typeof drawArt==='function')drawArt();updateStreetStatus();
      clearInterval(mapReadinessTimer);mapReadinessTimer=setInterval(confirmVisibleMap,750);watchMapDeadline(tiles,generation);
    },600);};
    map.on('render',confirmVisibleMap);map.on('load',confirmVisibleMap);map.on('idle',confirmVisibleMap);
    map.on('moveend',scheduleViewportCheck);map.on('idle',scheduleViewportCheck);
    map.on('webglcontextlost',()=>{if(vectorMap!==map)return;contextLost=true;streetReady=false;tiles.dataset.loading='true';setMapNotice('地图画面正在恢复…');updateStreetStatus();clearInterval(mapReadinessTimer);mapReadinessTimer=setInterval(confirmVisibleMap,750);watchMapDeadline(tiles,generation);});
    map.on('webglcontextrestored',()=>{if(vectorMap!==map)return;contextLost=false;lastVisibilityCheck=-Infinity;map.resize();map.triggerRepaint();confirmVisibleMap();});
    if(typeof ResizeObserver==='function'){mapResizeObserver=new ResizeObserver(()=>{if(vectorMap===map&&tiles.isConnected){map.resize();positionMapMarkers();}});mapResizeObserver.observe(tiles);}
    // Pending font/tile requests can prevent idle without producing new frames.
    // This bounded check stops at readiness, timeout, page change or map release.
    mapReadinessTimer=setInterval(confirmVisibleMap,750);
    map.on('error',event=>{console.warn('parallel-map-resource',String(event.error?.message||'resource').slice(0,180));if(vectorMap!==map)return;confirmVisibleMap();if(streetReady)scheduleViewportCheck();else setMapNotice('部分地图数据连接失败，正在检查是否能显示道路与建筑…');});
    positionMapMarkers();
  }catch(error){console.warn('parallel-map-load',error?.name,String(error?.message||'').slice(0,180));if(vectorContainer===tiles&&tiles.isConnected&&generation===mapGeneration)fallbackMap('地图组件未能载入。');}
}
screenPoint=function(lat,lng){if(mapMode==='street'&&vectorMap&&vectorContainer===$('#mapTiles'))return vectorMap.project([lng,lat]);return previousScreenPoint(lat,lng);};
function positionMapMarkers(){
  if(!$('#mapOverlay'))return;
  $$('.place-pin').forEach(pin=>{const p=place(pin.dataset.id),pos=screenPoint(p.lat,p.lng);pin.style.left=pos.x+'px';pin.style.top=pos.y+'px';});
  $$('.map-label').forEach((label,i)=>{const p=places[i];if(!p)return;const pos=screenPoint(p.lat,p.lng);label.style.left=pos.x+'px';label.style.top=(pos.y+7)+'px';});
  $$('.agent-pin').forEach(pin=>{const mine=pin.classList.contains('mine'),p=mine?place(state.position):place(person(pin.dataset.id).place);
    const pos=screenPoint(p.lat+(mine ? 0.0006 : 0.00055),p.lng+(mine ? -0.0011 : 0.0009));pin.style.left=pos.x+'px';pin.style.top=pos.y+'px';});
}
drawTiles=function(){ensureVectorMap();};
renderMap=function(){
  const shell=$('#campusMap');if(!shell)return;
  shell.dataset.vectorActive=mapMode==='street'?'true':'false';
  if(mapMode==='illustration')releaseVectorMap();
  previousMapRenderer();positionMapMarkers();
  $$('.map-toggles button').forEach(b=>b.classList.toggle('active',b.dataset.mode===mapMode));
  updateStreetStatus();
};
render=function(view=currentView){
  // Cloud status and optional detail responses re-render the page frequently.
  // Keep the existing canvas and worker instead of reloading every map tile.
  const kept=view==='world'&&currentView==='world'&&vectorContainer?.isConnected?vectorContainer:null;
  if(kept)restoreMapOverlay();
  if(view!=='world')releaseVectorMap();
  mapPageRendering=true;try{previousPageRenderer(view);}finally{mapPageRendering=false;}
  const placeholder=$('#mapTiles');if(kept&&placeholder&&kept===vectorContainer)placeholder.replaceWith(kept);
  if(view==='world'){ensureVectorMap();updateStreetStatus();positionMapMarkers();}
  updateInstallLabel();
};
function updateInstallLabel(){const b=$('#installApp');if(!b)return;const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone;b.textContent=installed?'已安装到设备':'安装到手机 / 电脑';b.disabled=!!installed;}
async function openInstall(){
  if(deferredInstall){await deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;return;}
  const local=location.protocol==='file:';
  openModal('把 Parallel 放在主屏幕。',`${local?'<div class="conversation-banner">当前是本地预览文件。安装需要 HTTPS 网站或 localhost 服务地址；本地文件不能安装为 App。</div>':''}<p>安装后有独立图标和窗口，从主屏幕直接进入你的平行校园。</p><div class="guide-grid"><div class="guide-step"><b>iPhone / iPad</b><p>用 Safari 打开网站地址 → 分享 → 添加到主屏幕 → 打开「作为 Web App 打开」。</p></div><div class="guide-step"><b>Android</b><p>用 Chrome 打开网站地址 → 菜单 → 安装应用 / 添加到主屏幕。</p></div><div class="guide-step"><b>Mac / Windows</b><p>Chrome / Edge 地址栏的安装图标；Mac Safari 可用「文件 → 添加到程序坞」。</p></div><div class="guide-step"><b>自主交流</b><p>手机关闭后仍可继续，前提是 AI 后端保持运行。离线时可看界面；地图和 AI 交流需要网络。</p></div></div><p class="permission-note">当前交付包含 Web App 安装配置。安装、HTTPS 云端运行和真实 API 响应需在部署后的设备上验证。</p>`);
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;updateInstallLabel();});
window.addEventListener('appinstalled',()=>{deferredInstall=null;updateInstallLabel();toast('Parallel 已安装。');});
document.addEventListener('click',e=>{if(e.target.closest('#installApp'))openInstall();});
document.addEventListener('click',e=>{if(e.target.closest?.('[data-action="retryStreet"]'))releaseVectorMap();},true);
window.addEventListener('online',()=>{if(currentView==='world'&&!streetReady){releaseVectorMap();if(typeof v45RestoreStreetCamera==='function')v45RestoreStreetCamera();mapMode='street';renderMap();}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&currentView==='world'&&mapMode==='street'){ensureVectorMap();vectorMap?.triggerRepaint();}});
// Street view is the default; failures remain explicitly marked in the fallback.
render(currentView);
