// One movement stream per human lease. Indoor metres never leave the room.
(function(root){
 'use strict';
 const distance=(a,b)=>Math.hypot((a.lat-b.lat)*111000,(a.lng-b.lng)*88000);
 const displaced=(p,x,z)=>({lat:p.lat-z/111000,lng:p.lng+x/88000});
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 function stream({control,valid,send,paint,fail}){
   let confirmed={movedAt:control.movedAt,position:control.position,place:control.place,activityKey:control.activityKey};
   let x=0,z=0,last=0,flight,timer,door,stopped=false;
   const current=()=>!stopped&&valid();
   function snapshot(){
     return {...confirmed,position:displaced(confirmed.position,x,z)};
   }
   function schedule(delay){
     if(!timer&&!flight&&current())timer=setTimeout(flush,delay);
   }
   function flush(){
     clearTimeout(timer);timer=null;
     if(flight)return flight;
     if(!current())return;
     const length=Math.hypot(x,z);
     if(length<.001&&!door)return;
     const ratio=Math.min(1,10/Math.max(.001,length));
     const transition=length<.001?door:null,dx=x*ratio,dz=z*ratio;
     const body=transition?{transition}:{dx,dz};
     flight=(async()=>{
       await sleep(Math.max(0,230-(Date.now()-last)));
       if(!current())return;
       const next=await send({...body,version:control.version});
       last=Date.now();
       if(!current())return;
       if(next.version!==control.version||!Number.isFinite(next.position?.lat)||!Number.isFinite(next.position?.lng))throw Error(root.ParallelV9?.t('位置已更新，正在重新同步。','Syncing position again.')||'Syncing position again.');
       confirmed=next;
       if(transition){door=null;x=z=0;}else{x-=dx;z-=dz;}
       paint(snapshot(),transition);
     })().catch(e=>{
       if(!current())return;
       x=z=0;door=null;stopped=true;
       fail(e,confirmed);
     }).finally(()=>{
       flight=null;
       if(door||Math.hypot(x,z)>=.001)schedule(door?0:350);
     });
     return flight;
   }
   return {
     snapshot,current,
     // A poll may have started before the last step was acknowledged.
     // Adopt a newer position from another tab only between our own moves.
     newer(c){return !flight&&!door&&Math.hypot(x,z)<.001&&c.movedAt>(confirmed.movedAt||0);},
     move(dx,dz){
       if(door||!current()||!Number.isFinite(dx)||!Number.isFinite(dz))return;
       x+=dx;z+=dz;paint(snapshot());schedule(480);
     },
     cross(kind){
       if(door||!current())return;
       door=kind;flush();
     },
     locked:()=>!!door||!current(),
     async drain(){while(current()&&(flight||door||Math.hypot(x,z)>=.001))await flush();},
     stop(){stopped=true;clearTimeout(timer);}
   };
 }
 let live,lastPaint=0;
 function reset(){live?.stop();live=null;}
 function apply(next){
   const c=lifeState().control;
   Object.assign(c,{movedAt:next.movedAt,position:next.position,place:next.place,activityKey:next.activityKey});
   backend.lifeControl=c;
   const a=backend.life.activity;
   if(next.activityKey!==a.key||a.place!==next.place){
     state.position=next.place;
     const t=Life.TYPES[next.activityKey]||Life.TYPES.idle;
     a.label=t.label;a.en=t.en;a.reason=locationText(next);
   }
   Object.assign(a,{position:next.position,place:next.place,key:next.activityKey,activityKey:next.activityKey,
     source:'human',controller:'human',residence:next.place==='home',chatting:false});
 }
 function refresh(){
   if(live?.current()){
     const other=lifeState().control;
     if(live.newer(other)){
       reset();
       const stage=document.getElementById('lifeModalScene')||document.getElementById('lifeScene');
       if(stage)mountLifeScene('#'+stage.id);
       positionMapMarkers();
     }else apply(live.snapshot());
   }
   else reset();
 }
 function locationText(next){
   const p=places.find(p=>p.id===next.place);
   return next.place==='home'?tr('EVGR · 我的房间','EVGR · My room'):
     (v9lang==='en'?p?.name:p?.cn||p?.name)||tr('校园漫步','Campus walk');
 }
 function redraw(next,transition){
   apply(next);
   const modal=document.getElementById('lifeModalScene');
   const node=modal||document.getElementById('lifeScene');
   const now=performance.now();
   if(transition||now-lastPaint>120){
     lastPaint=now;
     positionMapMarkers();
     const label=node?.closest('.life-scene-wrap')?.querySelector('.scene-place');
     const place=locationText(next);
     if(label&&label.textContent!==place)label.textContent=place;
     const caption=document.querySelector('[data-scene-caption]');
     if(caption&&caption.textContent!==place)caption.textContent=place;
   }
   if(transition){
     const title=document.querySelector('.v9-live-head h2');
     if(title)title.textContent=v9Label(lifeNow());

     if(node)mountLifeScene('#'+node.id);
   }
 }
 function options(a){
   const owner=v9Me(),epoch=root.ParallelAuth?.epoch,control=lifeState().control,version=control.version;
   const valid=()=>!!owner&&owner===v9Me()&&epoch===root.ParallelAuth?.epoch&&backend?.user?.id===owner&&!!backend.life?.activity&&lifeManual()&&lifeState().control.version===version;
   if(!valid()||!control.position)return {};
   if(!live?.current()){
     reset();
     live=stream({control,valid,send:body=>api('/api/life/move',body),paint:redraw,
       fail:async(error,confirmed)=>{
         if(!valid())return;
         apply(confirmed);toast(error.message);
         try{
           const result=await api('/api/life/control');
           if(!valid()||result.owner!==owner)return;
           backend.lifeControl=lifeState().control=result.control;
           backend.life.activity=result.activity;
         }catch{}
         if(owner!==v9Me()||epoch!==root.ParallelAuth?.epoch)return;
         positionMapMarkers();
         const stage=document.getElementById('lifeModalScene')||document.getElementById('lifeScene');
         if(stage)mountLifeScene('#'+stage.id);
       }
     });
   }
   const lease=live,now=lease.snapshot();
   const env=now.place==='home'?'room':['walk','travel'].includes(now.activityKey)?'campus-walk':undefined;
   return {
     position:now.position,environment:env,canMove:()=>!lease.locked(),
     onMove:lease.move,onDoor:()=>lease.cross('exit'),
     controls:(...args)=>mountControls(lease,...args)
   };
 }
 function mountControls(lease,container,handle,signal){
   const wrap=container.closest('.life-scene-wrap');
   if(!wrap)return;
   const isRoom=handle.indoor;
   const root=document.createElement('div');root.className='walk-hud';root.dataset.localeFixed='';
   const create=(tag,cls,label)=>{
     const node=document.createElement(tag);node.className=cls;
     if(label)node.textContent=label;if(tag==='button')node.type='button';root.append(node);return node;
   };
   const label=wrap.querySelector('.scene-place');
   if(label)label.textContent=locationText(lease.snapshot());
   const cross=create('button','walk-door',isRoom?tr('走出房间','Go outside'):tr('回到房间','Go inside'));
   cross.addEventListener('click',()=>{
     cross.disabled=true;lease.cross(isRoom?'exit':'home');
   },{signal});
   const stick=create('div','walk-stick');
   stick.setAttribute('aria-hidden','true');
   const thumb=document.createElement('i');stick.append(thumb);
   let active;
   function steer(event){
     if(active!==event.pointerId)return;
     const rect=stick.getBoundingClientRect(),x=event.clientX-rect.left-rect.width/2,z=event.clientY-rect.top-rect.height/2;
     const d=Math.hypot(x,z),scale=Math.max(32,d);
     thumb.style.transform='translate('+x/scale*26+'px,'+z/scale*26+'px)';
     handle.steer=d<4?null:{x:x/scale,z:z/scale};
   }
   function release(e){
     if(e?.pointerId!=null&&active!==e.pointerId)return;
     active=undefined;handle.steer=null;thumb.style.transform='';
   }
   stick.addEventListener('pointerdown',e=>{
     if(active!=null)return;
     e.preventDefault();active=e.pointerId;stick.setPointerCapture(active);steer(e);
   },{signal});
   stick.addEventListener('pointermove',steer,{signal});
   for(const type of ['pointercancel','pointerup','lostpointercapture'])stick.addEventListener(type,release,{signal});
   window.addEventListener('blur',release,{signal});
   let mini,info;
   if(!isRoom&&handle.mini){
     const openMap=create('button','walk-map');
     openMap.title=tr('在地图上查看我的位置','Find me on the map');
     openMap.setAttribute('aria-label',openMap.title);
     openMap.addEventListener('click',()=>{
       if(container.id==='lifeModalScene')closeModal();
       root.ParallelPixelMap?.focusSelf();
       document.getElementById('campusMap')?.scrollIntoView({block:'center'});
     },{signal});
     const radar=document.createElement('canvas');
     radar.className='walk-radar';radar.width=radar.height=192;openMap.append(radar);
     mini=radar.getContext('2d');info=create('span','walk-info');
   }
   let stamp=0;
   handle.updateHud=(time,angle)=>{
     if(time-stamp<100)return;
     stamp=time;
     cross.disabled=lease.locked();
     if(!isRoom){
       const distanceHome=distance(lease.snapshot().position,ParallelRandom.EVGR);
       cross.hidden=distanceHome>35;
       if(mini){
         handle.mini(mini,angle,ParallelRandom.EVGR);
         const metres=Math.round(distanceHome);
         const text='EVGR · '+(metres<1000?metres+' m':(metres/1000).toFixed(1)+' km');
         if(info.textContent!==text)info.textContent=text;
       }
     }
   };
   handle.updateHud(101,0);
   container.append(root);wrap.classList.add('walking');
   signal.addEventListener('abort',()=>{root.remove();wrap.classList.remove('walking');release();},{once:true});
 }
 root.ParallelWalking={options,refresh,reset,stream,drain:()=>live?.drain()};
})(globalThis);
