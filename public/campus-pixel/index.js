// The existing world remains the source of truth for places, encounters and
// account visibility. This renderer only replaces the cartography of the campus.
(function(){
 'use strict';
 const oldRender=renderMap, oldMarkers=positionMapMarkers, oldStatus=updateStreetStatus;
 const preference='parallel-campus-map';
 let session, packagePromise, engine, camera, previousIdentity;
 const display={season:'spring',weather:'clear',daylight:'auto',flat:false,life:true,motion:true,eco:false,pet:'none',level:22,sound:false,steps:false};
 const en=()=>v9lang==='en';
 const text=(zh,english)=>en()?english:zh;
 const readPreference=()=>{try{return localStorage.getItem(preference);}catch{return null;}};
 const remember=value=>{try{localStorage.setItem(preference,value);}catch{}};
 const moment=()=>!v9Me()?window.ParallelDays?.current?.():null;
 const positions=()=>{
   const plan=moment();
   if(plan?.place){
     const destination=places.find(p=>p.id===plan.place);
     if(destination)return destination;
   }
   return lifeManual()?lifeState().control.position||lifeNow().position:lifeNow().position;
 };
 // Keep only coarse drawing instructions in this session. Never write these
 // to a profile, local storage, a share card, the server or the service worker.
 let ownerFit;
 const peerFits=new Map();
 function updateLooks(){
   if(session?.map&&session.shell.isConnected&&mapMode==='pixel')session.map.sync(snapshot());
 }
 function rememberOwner(source,pixel){
   if(!pixel||!source?.isOwner?.()||source.uid!==v9Me())return;
   ownerFit={valid:source.isOwner,pixel};
   updateLooks();
 }
 function rememberPeer(person,pixel){
   if(!pixel||!person?.id||!person.image)return;
   if(!world().some(p=>p.id===person.id&&p.image===person.image))return;
   peerFits.set(person.id,{image:person.image,pixel});
   updateLooks();
 }
 const selfStyle=()=>{
   const trial=!v9Me()&&window.ParallelStudio?.look?.();
   if(ownerFit&&!ownerFit.valid())ownerFit=null;
   const pixel=trial||!state.profile.animeAvatar?'stock':ownerFit?.pixel;
   return [trial?.appearance??state.profile.avatarMeta?.appearance,
     trial?.wardrobe??backend?.profile?.wardrobe??state.profile.wardrobe,pixel];
 };
 function ready(){
   return packagePromise??=import('./map.js').then(m=>(engine=m)).catch(e=>{packagePromise=null;throw e;});
 }
 let avatarKey,avatar;
 window.ParallelPixelMap={
   ready,focusSelf,rememberOwner,rememberPeer,season:()=>display.season,pet:()=>display.pet,
   drawSelf(ctx,pose,angle,time,x,y,height,options){
     if(!engine){ready().catch(()=>{});return false;}
     const profile=engine.look(...selfStyle());
     profile.adorn.pet=options?.pet?display.pet:'none';
     const key=JSON.stringify(profile);
     if(key!==avatarKey){avatarKey=key;avatar=profile;}
     engine.drawLifeSprite(ctx,avatar,pose,angle,time,x,y,height,options);
     return true;
   }
 };
 const within=pos=>pos&&Math.abs(pos.lng+122.16972)*88400<1750&&Math.abs(pos.lat-37.42872)*111200<1540;
 const world=()=>backend?.authenticated&&v9Me()&&backend.user?.id===v9Me()&&v9store.owner===v9Me()?(v9community.world||v9community.nearby||[]):[];
 const leave=()=>{
   if(!session)return;
   session.controller.abort();
   session.shell.classList.remove('is-pixel');
   if(outgoing!==session.box)session.box.remove();
   session=null;
 };
 function updateFooter(shell){
   const foot=shell.parentElement.querySelector('.map-footer>span');
   if(foot){
     const value=text('像素校园 · 点按人物查看形象，路人为示例','Pixel campus · Tap a person to view their look. Walkers are samples.');
     if(foot.textContent!==value)foot.textContent=value;
   }
   const count=document.getElementById('v15WorldCount');
   if(count){
     const n=world().length;
     const value=text('地图上 '+n+' 位分身 · 离线也按作息生活',n+' avatars on the map · life continues offline');
     if(count.textContent!==value)count.textContent=value;
   }
   const attribution=shell.querySelector('#mapAttribution');
   if(attribution){
     attribution.hidden=false;
     if(!attribution.querySelector('[data-pixel-source]'))attribution.innerHTML='<a data-pixel-source href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
   }
 }
 function addSwitch(shell){
   const parent=shell.closest('.expanded-map');
   if(!parent)return;
   let bar=parent.querySelector('.pixel-switch');
   if(!bar){
     bar=document.createElement('div');bar.className='pixel-switch';bar.dataset.localeFixed='';
     bar.setAttribute('role','group');
     for(const [id,zh,english] of [['pixel','像素校园','Pixel campus'],['street','真实街道','Street map']]){
       const button=document.createElement('button');
       button.type='button';button.dataset.campus=id;
       button.textContent=text(zh,english);bar.append(button);
     }
     const hint=document.createElement('span');
     hint.className='zoom-guide';bar.append(hint);
     parent.insertBefore(bar,shell);
   }
   bar.setAttribute('aria-label',text('切换地图','Map style'));
   for(const button of bar.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.campus===mapMode));
   bar.querySelector('.zoom-guide').textContent=mapMode==='pixel'
     ?text('缩小查看街道和世界','Zoom out for streets and the world')
     :text('放大斯坦福进入像素校园','Zoom in on Stanford for pixel campus');
 }
 function focus(pos,zoom){
   if(!within(pos)){setMode('street',pos,16);return;}
   mapCenter={lat:pos.lat,lng:pos.lng};
   camera={...mapCenter,z:zoom};mapSelected=null;
   session?.map?.focus(camera);
 }
 // MapLibre world width is 512 CSS pixels at zoom zero. Match ground scale
 // at the camera latitude, independent of screen density or terrain tilt.
 const stanford={lat:37.42872,lng:-122.16972};
 const metresAtZero=lat=>40075016.686*Math.cos(lat*Math.PI/180)/512;
 const streetLevel=({lat,z})=>Math.max(0,Math.min(20,Math.log2(z*metresAtZero(lat))));
 const campusScale=({lat},level)=>2**level/metresAtZero(lat);
 const minCampusScale=shell=>Math.max(.47,shell.clientWidth/3680,shell.clientHeight/2700);
 function entryCamera(pos,level,shell){
   if(!within(pos)||!Number.isFinite(level))return null;
   const scale=campusScale(pos,level);
   // Leave at the pixel renderer's minimum, return slightly above it. This
   // dead band keeps wheel inertia and fractional zoom from flipping modes.
   if(scale<minCampusScale(shell)*1.22)return null;
   return {lat:pos.lat,lng:pos.lng,z:Math.min(4.2,scale)};
 }
 function worldView(shell){
   // Fit one world on desktop, keep California in view on a narrow phone.
   const zoom=Math.max(0,Math.log2(Math.max(shell.clientWidth,shell.clientHeight)/512));
   return {lat:15,lng:stanford.lng,zoom};
 }
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 let preferCampus=readPreference()!=='street',streetHold=!preferCampus;
 let outgoing,fadeTimer,releaseTimer,zoomAnchor,keyboardFocus=false;
 function clearFrame(){
   clearTimeout(fadeTimer);
   outgoing?.remove();outgoing=null;
 }
 function revealStreet(){
   if(!outgoing||outgoing.classList.contains('fading'))return;
   if(reduced())return clearFrame();
   outgoing.classList.add('fading');
   clearTimeout(fadeTimer);
   fadeTimer=setTimeout(clearFrame,240);
 }
 function revealCampus(shell){
   if(!shell.classList.contains('pixel-arriving'))return;
   shell.classList.add('pixel-painted');
   const finish=()=>{
     shell.classList.remove('pixel-arriving','pixel-painted');
     if(mapMode==='pixel'&&session?.shell===shell)releaseVectorMap();
   };
   if(reduced())finish();
   else releaseTimer=setTimeout(finish,240);
 }
 function setMode(mode,pos,zoom,{automatic=false,hold=false}={}){
   const shell=document.getElementById('campusMap');
   if(!shell)return;
   clearFrame();clearTimeout(releaseTimer);
   shell.classList.remove('pixel-arriving','pixel-painted','map-wide');
   shell.querySelector('.stanford-jump')?.remove();
   preferCampus=mode==='pixel';
   v15MapFocused=true; // An explicit camera must survive the next account refresh.
   v45FallbackCamera=null;
   mapSelected=null;
   if(preferCampus){
     keyboardFocus=document.activeElement===vectorMap?.getCanvas();
     if(vectorMap&&streetReady)shell.classList.add('pixel-arriving');
     else releaseVectorMap();
     mapMode='pixel';
     camera=pos&&within(pos)?{lat:pos.lat,lng:pos.lng,z:zoom??1.56}:null;
     if(camera)mapCenter={lat:camera.lat,lng:camera.lng};
     if(!automatic)remember('pixel');
   }else{
     streetHold=hold;zoomAnchor=pos&&{lat:pos.lat,lng:pos.lng};
     if(session?.map&&automatic){
       // Keep the last painted frame, but release all events and timers now.
       outgoing=session.box;
       outgoing.inert=true;outgoing.classList.add('pixel-departing');
       fadeTimer=setTimeout(revealStreet,1400);
     }
     keyboardFocus=!!session?.box.contains(document.activeElement);
     leave();
     mapMode='street';
     shell.classList.add('street');
     if(pos&&Number.isFinite(pos.lat)&&Number.isFinite(pos.lng)){
       mapCenter={lat:pos.lat,lng:pos.lng};mapZoom=zoom??16;
     }
   }
   renderMap();
 }
 function enterCampus(map){
   if(mapMode!=='street'||vectorMap!==map||map.isMoving()||streetHold)return;
   const shell=document.getElementById('campusMap');
   if(!shell||vectorContainer!==shell.querySelector('#mapTiles'))return;
   const next=entryCamera(map.getCenter(),map.getZoom(),shell);
   if(next)setMode('pixel',next,next.z,{automatic:true});
 }
 const watched=new WeakSet();
 function watchStreet(map){
   if(watched.has(map))return;
   watched.add(map);
   let level=map.getZoom(),inside=within(map.getCenter());
   map.on('movestart',event=>{
     if(event.originalEvent&&event.originalEvent.type!=='resize')zoomAnchor=null;
   });
   map.on('moveend',event=>{
     const delta=map.getZoom()-level,wasInside=inside;
     level=map.getZoom();inside=within(map.getCenter());
     // Resize, changing pitch and a page refresh can all emit moveend.
     // Only a zoom-in or an actual crossing into campus can change layers.
     if(map!==vectorMap||mapMode!=='street'||mapCameraSync||!inside||event.originalEvent?.type==='resize')return;
     if(delta<0||(delta===0&&wasInside))return;
     streetHold=false;
     // Never remove a WebGL map from inside its own event dispatch.
     requestAnimationFrame(()=>enterCampus(map));
   });
 }
 function syncStreet(shell){
   if(mapMode!=='street')return;
   if(streetReady)revealStreet();
   if(!vectorMap||vectorContainer!==shell.querySelector('#mapTiles'))return;
   watchStreet(vectorMap);
   if(keyboardFocus){keyboardFocus=false;vectorMap.getCanvas().focus({preventScroll:true});}
   const level=vectorMap.getZoom(),center=vectorMap.getCenter();
   if(streetHold&&!entryCamera(center,level,shell))streetHold=false;
   const wide=level<13.8;
   shell.classList.toggle('map-wide',wide);
   const badge=shell.querySelector('.map-location');
   if(badge&&level>=10&&(Math.abs(center.lat-stanford.lat)>.09||Math.abs(center.lng-stanford.lng)>.12))
     badge.textContent=text('真实街道','Street map');
   let pin=shell.querySelector('.stanford-jump');
   if(!wide){pin?.remove();return;}
   if(!pin){
     pin=document.createElement('button');pin.type='button';pin.className='stanford-jump';
     pin.dataset.campus='fly';pin.dataset.localeFixed='';
     pin.setAttribute('aria-label',text('放大到斯坦福像素校园','Zoom to Stanford pixel campus'));
     pin.textContent=text('斯坦福','Stanford');
     shell.querySelector('#mapOverlay').append(pin);
   }
   const pins=shell.querySelectorAll('.v9-pin');
   if(pins.length){
     const nearby=new Set(world().filter(p=>p.atHome||within(p.position)).map(p=>p.id));
     for(const peer of pins)peer.classList.toggle('in-campus',nearby.has(peer.dataset.id));
   }
   const {x,y}=vectorMap.project([stanford.lng,stanford.lat]);
   pin.hidden=x<0||y<0||x>shell.clientWidth||y>shell.clientHeight;
   pin.style.left=x+'px';pin.style.top=y+'px';
 }
 function flyToStanford(){
   const map=vectorMap;
   if(!map||!streetReady||mapMode!=='street'||map.getZoom()>=16.4){
     setMode('pixel',stanford,1.4,{automatic:true});return;
   }
   streetHold=false;
   ready().then(m=>m.loadCampus()).catch(()=>{});
   zoomAnchor=stanford;
   map.flyTo({center:[stanford.lng,stanford.lat],zoom:16.4,pitch:0,bearing:0,
     duration:reduced()?0:Math.min(2000,400+Math.abs(map.getZoom()-16.4)*106)});
 }
 function focusSelf(){
   const pos=positions();
   if(mapMode==='pixel')focus(pos,1.65);
   else if(within(pos))setMode('pixel',pos,1.65,{automatic:true});
   else setMode('street',pos,16);
 }
 function snapshot(){
   const self=lifeNow(),plan=moment(),[appearance,wardrobe,pixel]=selfStyle(),others=world();
   const visible=new Map(others.map(p=>[p.id,p.image]));
   for(const [id,fit] of peerFits)if(visible.get(id)!==fit.image)peerFits.delete(id);
   return {
     category:mapCategory,selected:mapSelected,
     self:{name:state.profile.name,position:positions(),activityKey:plan?.task||self.key,
       motion:!plan&&!lifeManual()&&self.origin&&self.destination?self:null,
       activityLabel:plan?.title||v9Label(self),appearance,wardrobe,pixel},
     peers:others.map(p=>({
       pixel:peerFits.get(p.id)?.pixel,
       id:p.id,name:p.name,position:p.atHome?ParallelRandom.EVGR:p.position,atHome:p.atHome,paused:p.paused,
       activityKey:p.activityKey,activityLabel:p.activityLabel,appearance:p.appearance,wardrobe:p.wardrobe,
       motion:!p.atHome&&!p.human&&!p.paused?p.motion:null,
       badge:v20PeerBadge(p),canMeet:p.distance<=90&&!p.paused&&!p.atHome
     }))
   };
 }
 function create(shell){
   // A day refresh may replace the entire world while the weather panel is open.
   display.optionsOpen=session?.box.classList.contains('options-open')||false;
   leave();
   if(!shell.classList.contains('pixel-arriving'))releaseVectorMap();
   shell.querySelector('#mapLoadNotice')?.remove();
   shell.classList.remove('street','street-ready');
   shell.classList.add('is-pixel');
   shell.dataset.vectorActive='true'; // suppress the older schematic drag handler
   shell.querySelector('#mapOverlay')?.replaceChildren();
   const box=document.createElement('div');
   box.className='pixel-map';box.dataset.localeFixed='';
   box.setAttribute('role','region');box.setAttribute('aria-label',text('斯坦福像素校园','Stanford pixel campus'));
   const message=document.createElement('div');
   message.className='pixel-loading';message.textContent=text('正在绘制校园…','Drawing campus…');message.setAttribute('role','status');
   box.append(message);shell.prepend(box);
   const controller=new AbortController();
   const active=session={controller,shell,box,lang:v9lang};
   const current=()=>session===active&&!controller.signal.aborted&&shell.isConnected&&mapMode==='pixel';
   const onFail=()=>{
     if(!current())return;
     packagePromise=null;
     leave();preferCampus=false;mapMode='illustration';renderMap();
     setMapNotice(text('像素地图未能加载，可以点击「像素校园」重试。','Pixel map unavailable. Choose Pixel campus to retry.'));
   };
   ready().then(async module=>{
     if(!current())return;
     const map=await module.mount(box,{
       signal:controller.signal,display,text,places,clock:()=>Life.clock(),initial:camera,
       fallback:onFail,coordinates:(m,t)=>ParallelRandom.coordinates(m,t),
       onCamera(next){
         if(!current())return;
         camera=next;mapCenter={lat:next.lat,lng:next.lng};
       },
       onPaint(){if(current())revealCampus(shell);},
       onZoomOut(next){if(current())setMode('street',next,streetLevel(next),{automatic:true});},
       switchStreet(pos){if(current())setMode('street',pos,16);}
     });
     if(!current()||!map)return;
     active.map=map;
     if(camera)active.map.focus(camera);
     active.map.sync(snapshot());
     message.remove();
     if(keyboardFocus){keyboardFocus=false;box.querySelector('.pixel-board')?.focus({preventScroll:true});}
   }).catch(onFail);
 }
 function sync(shell){
   const owner=v9Me()||null;
   if(previousIdentity!==undefined&&previousIdentity!==owner){
     display.pet='none';camera=null;mapSelected=null;
     leave();
   }
   previousIdentity=owner;
   if(!camera){
     const pos=positions();
     camera=within(pos)?{lat:pos.lat,lng:pos.lng,z:1.56}:{lat:37.42872,lng:-122.16972,z:1.4};
   }
   if(!session||shell!==session.shell||session.lang!==v9lang)create(shell);
   updateFooter(shell);
   if(session?.map)session.map.sync(snapshot());
 }
 renderMap=function(){
   const shell=document.getElementById('campusMap');
   if(!shell){leave();return;}
   addSwitch(shell);
   if(mapMode!=='pixel'){
     leave();
     if(mapMode!=='street'){
       clearFrame();shell.classList.remove('map-wide','pixel-arriving','pixel-painted');
       shell.querySelector('.stanford-jump')?.remove();
     }
     return oldRender();
   }
   sync(shell);
 };
 positionMapMarkers=function(){
   const shell=document.getElementById('campusMap');
   if(!shell){leave();return;}
   if(mapMode!=='pixel'){oldMarkers();syncStreet(shell);return;}
   sync(shell);
 };
 updateStreetStatus=function(){
   const shell=document.getElementById('campusMap');
   if(mapMode!=='pixel'){oldStatus();if(streetReady)revealStreet();return;}
   if(shell)updateFooter(shell);
 };
 // During a cold load the new canvas may not exist for a few wheel ticks.
 // Retain these deltas instead of scrolling the entire page under the pointer.
 window.addEventListener('wheel',event=>{
   if(!(mapMode==='street'&&!vectorMap||mapMode==='pixel'&&!session?.map))return;
   const shell=event.target.closest?.('#campusMap');
   if(!shell||event.defaultPrevented)return;
   event.preventDefault();
   const dy=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?shell.clientHeight:1);
   const factor=Math.exp(-Math.max(-180,Math.min(180,dy))*.003);
   if(mapMode==='street'){
     mapZoom=Math.max(0,Math.min(20,mapZoom+Math.log2(factor)));
     const next=entryCamera(mapCenter,mapZoom,shell);
     if(factor>1&&next)setMode('pixel',next,next.z,{automatic:true});
   }else if(camera){
     const next={...camera,z:Math.min(4.2,camera.z*factor)};
     if(factor<1&&next.z<minCampusScale(shell))
       setMode('street',next,streetLevel(next),{automatic:true});
     else camera=next;
   }
 },{capture:true,passive:false});
 window.addEventListener('click',event=>{
   const button=event.target.closest?.('button'),shell=document.getElementById('campusMap');
   if(!button||!shell)return;
   const {campus,action,region,id,nine}=button.dataset;
   function consume(){event.preventDefault();event.stopImmediatePropagation();}
   if(campus){
     consume();
     if(campus==='fly'){flyToStanford();return;}
     if(campus==='street'){
       remember('street');
       if(mapMode!=='street')setMode('street',camera,camera?streetLevel(camera):16,{hold:true});
       else streetHold=true;
     }else if(mapMode==='pixel')remember('pixel');
     else{
       const pos=within(mapCenter)?mapCenter:within(positions())?positions():stanford;
       setMode('pixel',pos,1.56);
     }
     return;
   }
   if(action==='region'){
     const target=region==='world'?worldView(shell):regions[region];
     if(!target)return;
     consume();
     if(region==='world'){
       setMode('street',target,target.zoom);
       zoomAnchor=stanford;
     }else if(target.zoom<15||!within(target))setMode('street',target,target.zoom);
     else if(mapMode==='pixel')focus(target,region==='campus'?1.35:1.8);
     else setMode('pixel',target,region==='campus'?1.35:1.8,{automatic:true});
     return;
   }
   if(action==='searchPlace'){
     // The legacy search handler still owns the place card and input text.
     const place=places.find(p=>p.id===id);
     if(place){
       if(!within(place))setMode('street',place,17);
       else if(mapMode==='pixel')focus(place,2.05);
       else setMode('pixel',place,2.05,{automatic:true});
     }
     return;
   }
   if(nine==='fitWorld')zoomAnchor=null;
   if(mapMode==='street'){
     if(action==='zoomIn'||action==='zoomOut'){
       consume();
       const inward=action==='zoomIn';
       if(inward)streetHold=false;
       const current=vectorMap?.getZoom()??mapZoom;
       mapZoom=Math.max(0,Math.min(20,current+(inward?1:-1)));
       if(vectorMap){
         const center=vectorMap.getCenter();
         // At world scale MapLibre constrains the actual centre. Remember
         // the last place for +/- until a real pan or cursor gesture takes over.
         zoomAnchor??=center;
         const lat=mapZoom<=worldView(shell).zoom?15:zoomAnchor.lat;
         vectorMap.jumpTo({center:[zoomAnchor.lng,lat],zoom:mapZoom});
       }else {
         const next=entryCamera(mapCenter,mapZoom,shell);
         if(next&&inward)setMode('pixel',next,next.z,{automatic:true});
         else renderMap();
       }
     }else if(action==='fitCampus'){
       consume();flyToStanford();
     }else if(action==='recenter'||action==='lifeLocate'){
       consume();focusSelf();
       if(action==='lifeLocate')shell.scrollIntoView({block:'center'});
     }
     return;
   }
   if(mapMode!=='pixel')return;
   if(action==='zoomIn'||action==='zoomOut'){
     consume();session?.map?.zoom(action==='zoomIn'?1.3:1/1.3);
   }else if(action==='fitCampus'){
     consume();session?.map?.overview();
   }else if(action==='recenter'||action==='lifeLocate'){
     consume();focus(positions(),2);
     if(action==='lifeLocate')document.getElementById('campusMap')?.scrollIntoView({block:'center'});
   }else if(nine==='fitWorld'){
     consume();
     const people=[positions(),...world().map(p=>p.atHome?ParallelRandom.EVGR:p.position)].filter(Boolean);
     if(people.every(within))session?.map?.fit(people);
     else{setMode('street');fitV15World();}
   }
 },true);
 window.addEventListener('campus-day-change',()=>{
   const plan=window.ParallelDays?.current?.();
   if(['clear','rain','snow'].includes(plan?.sky))display.weather=plan.sky;
   if(mapMode==='pixel'&&currentView==='world'){
     if(!display.optionsOpen&&moment()?.place)focus(positions(),camera?.z||1.56);
     session?.map?.repaint();
     positionMapMarkers();
   }
 });
 const page=document.getElementById('page');
 if(page)new MutationObserver(()=>{if(session&&!session.shell.isConnected)leave();}).observe(page,{childList:true});
 // Legacy reconnect always chooses streets. Keep the user's current map instead.
 window.addEventListener('online',()=>{
   if(currentView==='world'&&preferCampus&&mapMode!=='pixel'){
     releaseVectorMap();mapMode='pixel';renderMap();
   }
 });
 const changeOwner=ParallelV9.onIdentity;
 ParallelV9.onIdentity=function(uid){
   // Never keep a previous account's map centre, people or appearance on screen.
   clearFrame();streetHold=false;zoomAnchor=null;keyboardFocus=false;previousIdentity=undefined;
   leave();camera=null;avatarKey=avatar=null;ownerFit=null;peerFits.clear();display.pet='none';
   changeOwner.call(this,uid);
   if(mapMode==='pixel'&&currentView==='world')renderMap();
 };
 if(preferCampus)mapMode='pixel';
 if(currentView==='world')renderMap();
})();
