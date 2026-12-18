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
   ready,rememberOwner,rememberPeer,season:()=>display.season,pet:()=>display.pet,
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
   session.box.remove();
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
     parent.insertBefore(bar,shell);
   }
   bar.setAttribute('aria-label',text('切换地图','Map style'));
   for(const button of bar.children)button.setAttribute('aria-pressed',String(button.dataset.campus===mapMode));
 }
 function focus(pos,zoom){
   if(!within(pos)){setMode('street',pos,16);return;}
   mapCenter={lat:pos.lat,lng:pos.lng};
   camera={...mapCenter,z:zoom};mapSelected=null;
   session?.map?.focus(camera);
 }
 let preferCampus=readPreference()!=='street';
 function setMode(mode,pos,zoom){
   preferCampus=mode==='pixel';
   if(mode==='pixel'){
     releaseVectorMap();
     mapMode='pixel';
     camera=undefined;
     v45FallbackCamera=null;
     remember('pixel');
   }else{
     mapMode='street';
     if(pos&&Number.isFinite(pos.lat)&&Number.isFinite(pos.lng)){
       mapCenter={lat:pos.lat,lng:pos.lng};mapZoom=zoom||16;
     }
     leave();
   }
   renderMap();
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
   releaseVectorMap();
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
       onCamera(next){if(current()){camera=next;mapCenter={lat:next.lat,lng:next.lng};}},
       switchStreet(pos){if(current())setMode('street',pos,16);}
     });
     if(!current()||!map)return;
     active.map=map;
     if(camera)active.map.focus(camera);
     active.map.sync(snapshot());
     message.remove();
   }).catch(onFail);
 }
 function sync(shell){
   const owner=v9Me()||null;
   if(previousIdentity!==owner){
     previousIdentity=owner;display.pet='none';camera=null;mapSelected=null;
     leave();
   }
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
   if(mapMode!=='pixel'){leave();return oldRender();}
   sync(shell);
 };
 positionMapMarkers=function(){
   const shell=document.getElementById('campusMap');
   if(!shell){leave();return;}
   if(mapMode!=='pixel')return oldMarkers();
   sync(shell);
 };
 updateStreetStatus=function(){
   const shell=document.getElementById('campusMap');
   if(mapMode!=='pixel')return oldStatus();
   if(shell)updateFooter(shell);
 };
 window.addEventListener('click',event=>{
   const button=event.target.closest?.('button');
   if(!button||!document.getElementById('campusMap'))return;
   const {campus,action,region,id,nine}=button.dataset;
   if(campus){
     event.preventDefault();event.stopImmediatePropagation();
     if(campus==='street')remember('street');
     if(mapMode!==campus)setMode(campus,camera);
     return;
   }
   if(mapMode!=='pixel')return;
   function consume(){event.preventDefault();event.stopImmediatePropagation();}
   if(action==='region'){
     const target=regions[region];
     if(!target)return;
     consume();
     if(region==='world'||target.zoom<15||!within(target))setMode('street',target,target.zoom);
     else focus(target,region==='campus'?1.35:1.8);
   }else if(action==='searchPlace'){
     const place=places.find(p=>p.id===id);
     if(place){
       if(within(place))focus(place,2.05);
       else setMode('street',place,17);
     }
   }else if(action==='zoomIn'||action==='zoomOut'){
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
   leave();camera=null;avatarKey=avatar=null;ownerFit=null;peerFits.clear();display.pet='none';
   changeOwner.call(this,uid);
   if(mapMode==='pixel'&&currentView==='world')renderMap();
 };
 if(preferCampus)mapMode='pixel';
 if(currentView==='world')renderMap();
})();
