import {hasGlasses,stockTraits,walkerAppearance} from '../portrait3d/identity.js';
import {terrain,oblique,ground} from './terrain.js';
import {drawLifeSprite,campusPetPark} from './sprites.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const valid=pos=>Number.isFinite(pos?.lat)&&Number.isFinite(pos?.lng);
export const metres=({lng,lat})=>[(lng+122.16972)*88400,(37.42872-lat)*111200];
export const ll=([x,y])=>({lng:x/88400-122.16972,lat:37.42872-y/111200});
const styles={short:'short',long:'straight',tied:'high_pony',curly:'curls',bob:'bob'};
const dye=(c,fallback)=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?c:fallback;
export function look(appearance,wardrobe,pixel){
 const a=appearance||{},w=wardrobe||{};
 const fit=pixel==='stock'?stockTraits(a):pixel;
 const style=a.hairStyle==='short'&&a.bangStyle==='straight'?'fringe':
   a.hairStyle==='long'&&a.hairWave>.016?'waves':
   Object.hasOwn(styles,a.hairStyle)?styles[a.hairStyle]:'waves';
 const frames=fit?.frames??a.glasses;
 return {
   style:fit?.style||style,skin:dye(fit?.skin??a.skinColor,'#fdd1b3'),
   hair:dye(fit?.hair??a.hairColor,'#5f3e30'),eyes:dye(fit?.eyes??a.eyeColor,'#4e3122'),
   glasses:hasGlasses(frames),beard:!!fit?.beard,
   top:w.top||'sweater',bottom:w.bottom||'trousers',shoeStyle:w.shoeStyle||'sneakers',
   shirt:dye(w.color,'#8c9c76'),pants:dye(w.bottomColor,'#4b5361'),shoes:dye(w.shoes,'#f4efdf'),
   adorn:{frontLocks:fit?.frontLocks,fringe:fit?.fringe??a.bangStyle,narrowPart:!!fit?.narrowPart,
          necklace:!!fit?.necklace,earrings:!!fit?.earrings,
          face:fit?.face??(a.faceShape==='round'?2:0),eyes:fit?.eyeSize??(a.eyeScale>1.12?1:0),
          glasses:frames==='tinted'?'tinted':frames==='square'?'square':'round',
          part:fit?.part??(a.hairPart==='left'?-1:a.hairPart==='right'?1:0),
          spacing:fit?.spacing??0,nose:fit?.nose??0,mouth:fit?.mouth??0,
          build:w.proportion==='petite'?-1:w.proportion==='tall'?1:0}
 };
}
const moveActions={study:'read',book:'read',journal:'read',class:'read',cafe:'coffee',coffee:'coffee',
   meal:'coffee',lunch:'coffee',supper:'coffee',dinner:'coffee',social:'chat',picnic:'picnic',yoga:'stretch',
   rest:'bench',sleep:'bench',nap:'bench',movie:'bench',garden:'bench',music:'stand',group:'read'};
export function motionFor(person,now,coordinates){
 const move=person.motion;
 if(!person.atHome&&!person.paused&&valid(move?.origin)&&valid(move.destination)&&Number.isFinite(move.startAt)){
   const pos=coordinates({...move,key:person.activityKey},now);
   if(valid(pos)){
     const [x,y]=metres(pos),[tx,ty]=metres(move.destination);
     if(now>=move.startAt&&Math.hypot(tx-x,ty-y)>.01){
       return {pos,action:person.activityKey==='bike'?'bike':person.activityKey==='sport'?'run':'walk',toward:[tx-x,ty-y]};
     }
     return {pos,action:moveActions[person.activityKey]||'stand'};
   }
 }
 return {pos:person.position,action:person.paused?'stand':moveActions[person.activityKey]||'stand'};
}
// Decorative path followers have no identity, location record or social actions.
// A fixed phase and distance along a public footpath keeps each gait continuous.
export function footpaths(shapes){
 const paths=[];
 for(const [kind,rings] of shapes){
   if(kind!=='lane'&&kind!=='path')continue;
   for(const points of rings){
     const steps=[0];let length=0;
     for(let i=1;i<points.length;i++){
       length+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);steps.push(length);
     }
     if(length<48||length>460)continue;
     const seed=Math.abs(Math.round(points[0][0]*167+points[0][1]*37+length*113));
     paths.push({points,steps,length,seed,kind});
   }
 }
 return paths;
}
export function stroll(path,t){
 const {length,seed,steps,points}=path;
 const raw=(t+seed*.019)% (2*length),direction=raw<length?1:-1,d=direction===1?raw:length*2-raw;
 let i=1;
 while(i<steps.length-1&&steps[i]<d)i++;
 const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y,f=(d-steps[i-1])/Math.max(.0001,steps[i]-steps[i-1]);
 return {xy:[x+dx*f,y+dy*f],toward:[dx*direction,dy*direction]};
}
let scenery;
export function loadCampus(){
 return scenery??=fetch(new URL('./campus.json',import.meta.url),{redirect:'error'})
   .then(r=>{if(!r.ok)throw Error('Missing campus tiles');return r.json();})
   .then(data=>({paint:terrain(data),paths:footpaths(data.shapes)}))
   .catch(e=>{scenery=null;throw e;});
}
const crowd=Array.from({length:14},(_,i)=>{
 return look(walkerAppearance(i),{
   color:['#eb6c64','#418c8f','#efb748','#8263a8','#6186c4','#c270a5','#9e4b38'][i%7],
   bottomColor:i%4===2?'#3c636a':'#3c3849',bottom:i%6===3?'skirt':'trousers',top:i%3?'hoodie':'sweater'
 },'stock');
});
// Every decorative walker owns one route, outfit and phase for the whole visit.
// The camera selects which routes to draw without restarting or recasting them.
export function walkerField(paths){
 const routes=paths.map(path=>{
   const pace=path.kind==='lane'&&path.seed%3===0?5:path.seed%4===0?3.2:1.6;
   const action=pace===5?'bike':pace>3?'run':path.seed%3?'walk':'dog';
   return {path,pace,action,profile:crowd[path.seed%crowd.length]};
 });
 const active=new Set(),visits=new Map();
 let nextCheck=0,first=true;
 return function sample(t,point,w,h,cameraMoved=false){
   const frame=[];
   const goal=clamp(Math.ceil(w*h/53000),4,11);
   const padding=140;
   let seen=0;
   function project(route){
     const {xy,toward}=stroll(route.path,t*route.pace);
     const [x,y]=point(xy);
     if(!visible(x,y,w,h,padding))return;
     return {route,x,y,toward,inside:visible(x,y,w,h,0)};
   }
   for(const route of active){
     const walker=project(route);
     if(!walker){active.delete(route);continue;}
     frame.push(walker);
     if(walker.inside){seen++;visits.set(route,t);}
   }
   // Keep even closely spaced people through zoom-out. Distance tests are
   // admission rules only. Remove a route only beyond the overscan border.
   if(!first&&!cameraMoved&&t<nextCheck)return frame;
   nextCheck=t+1.5;
   if(seen>=goal&&frame.length>=goal*2)return frame;
   const reserve=[],incoming=[];
   for(const route of routes){
     if(active.has(route))continue;
     const walker=project(route);
     if(!walker)continue;
     (walker.inside?incoming:reserve).push(walker);
   }
   // Prepare people outside the frame before the next drag reveals them.
   // If a fast swipe exposes a new region, fill its edges in the same paint.
   if(seen<goal){
     const distance=p=>Math.min(p.x,w-p.x,p.y,h-p.y);
     // Backtracking to a recently visited street should reveal familiar people.
     const latest=p=>visits.get(p.route)??-1;
     if(!first)incoming.sort((a,b)=>latest(b)-latest(a)||distance(a)-distance(b));
     for(const walker of incoming){
       const {x,y}=walker;
       if(x<22||x>w-22||y<55||y>h-27)continue;
       if(first&&Math.abs(x-w/2)<65&&Math.abs(y-h/2)<80)continue;
       if(frame.some(p=>Math.hypot(p.x-x,p.y-y)<86))continue;
       active.add(walker.route);visits.set(walker.route,t);frame.push(walker);
       if(++seen>=goal)break;
     }
   }
   first=false;
   for(const walker of reserve){
     if(frame.length>=goal*2)break;
     if(frame.some(p=>Math.hypot(p.x-walker.x,p.y-walker.y)<110))continue;
     active.add(walker.route);frame.push(walker);
   }
   return frame;
 };
}
// Paint real avatars above examples to match their hit priority.
const layer=item=>item.self?2:item.route?0:1;
const byDepth=(a,b)=>layer(a)-layer(b)||a.y-b.y;
const selectedPlaces=['white','quad','hoover','lake','church','green','oval','evgr','coho','bookstore','stadium','cantor'];
const categories={learning:'#466ca4',social:'#b4533c',art:'#82548b',outdoors:'#15715d'};
function tag(parent,type,name,label){
 const el=document.createElement(type);
 el.className=name;
 if(type==='button')el.type='button';
 if(label)el.textContent=label;
 parent.append(el);
 return el;
}
function setLabel(el,attr,value){
 if(el.getAttribute(attr)!==value)el.setAttribute(attr,value);
}
function setText(el,text){if(el.textContent!==text)el.textContent=text;}
function placeNode(node,x,y){
 const key=Math.round(x)+'px,'+Math.round(y)+'px';
 if(node.pixelPoint!==key){node.pixelPoint=key;node.style.transform='translate3d('+key+',0)';}
}
const visible=(x,y,w,h,pad=25)=>x>=-pad&&y>=-pad&&x<w+pad&&y<h+pad;

// Interpret a pointer sequence once, so returning to the starting position
// after a drag or lifting the second finger of a pinch cannot count as a tap.
export function mapGesture(){
 let start,slop,dragged=false;
 return {
   begin(point,touch,additional){
     if(additional){dragged=true;return;}
     start=point;slop=touch?9:5;dragged=false;
   },
   move([x,y]){
     if(start&&Math.hypot(x-start[0],y-start[1])>=slop)dragged=true;
     return dragged;
   },
   cancel(){dragged=true;},
   suppress(detail){return dragged&&detail!==0;}
 };
}

// A person's button extends up from the feet and their name sits above it.
// Leave a landmark tappable even when a group gathers at the same position.
export function peerPoint(x,y,size,people,landmarks){
 const step=Math.max(41,size*.8);
 const blocked=(u,v)=>people.some(([a,b])=>Math.abs(u-a)<step&&Math.abs(v-b)<step*1.12)||
   landmarks.some(([a,b])=>v-b>-10&&v-b<size+32&&Math.abs(u-a)<(v-b>size-10?46:Math.max(25,size*.32+10)));
 if(!blocked(x,y))return [x,y];
 if(!blocked(x,y-12))return [x,y-12];
 for(let j=0;j<90;j++){
   const spin=j*2.4,distance=step*Math.sqrt(j+1);
   const u=x+Math.cos(spin)*distance,v=y+Math.sin(spin)*distance;
   if(!blocked(u,v))return [u,v];
 }
 return [x,y];
}

export async function mount(box,{signal,text,display,places,clock,initial,onCamera,coordinates,switchStreet,onZoomOut,onPaint,fallback}){
 const {paint,paths}=await loadCampus();
 if(signal.aborted||!box.isConnected)return;
 const board=tag(box,'div','pixel-board');
 board.tabIndex=0;board.setAttribute('role','group');
 board.setAttribute('aria-label',text('点击人物查看 2D 和 3D 形象，拖动或用方向键移动，加减键缩放','Select an avatar for 2D and 3D views. Drag or use arrows to pan, plus or minus to zoom'));
 const land=tag(board,'canvas','pixel-land');
 const scene=tag(board,'canvas','pixel-actors');
 land.setAttribute('aria-hidden','true');scene.setAttribute('aria-hidden','true');
 const examples=tag(board,'div','pixel-walkers');
 const markers=tag(board,'div','pixel-markers');
 const ctx=scene.getContext('2d');
 if(!ctx)throw Error('2D graphics unavailable');
 const people=new Map();
 const pins=[],pinTargets=[];
 for(const p of places){
   if(!valid(p)||p.id==='home'||metres(p).some(n=>Math.abs(n)>1850))continue;
   const node=tag(markers,'button','pixel-place');
   node.dataset.action='place';node.dataset.id=p.id;
   node.title=text(p.cn||p.name,p.name);node.setAttribute('aria-label',text('探索 ','Explore ')+node.title);
   node.style.setProperty('--pin',categories[p.category]||'#52715c');
   tag(node,'span','pixel-pin-label',node.title);
   pins.push({p,xy:metres(p),node});
 }
 const tools=tag(box,'div','pixel-tools');
 const lighting=tag(tools,'button','pixel-options');
 const today=tag(tools,'button','pixel-today',text('分身日程','My day'));
 const panel=tag(box,'div','pixel-panel');panel.hidden=true;panel.setAttribute('role','group');
 const panelName=text('校园光影与天气','Campus light and weather');
 panel.setAttribute('aria-label',panelName);
 lighting.title=panelName;lighting.setAttribute('aria-label',panelName);lighting.setAttribute('aria-expanded','false');
 let w,h,dpr,ox,oy,z=initial.z,center=metres(initial),timeOfDay;
 let frame,timer,visibleMap=true,changed=true,paintNeeded=true;
 let selected,category,lights=[];
 const walkers=walkerField(paths);
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const point=xy=>{const [x,y]=oblique(xy,display.flat);return [ox+x*z,oy+y*z];};
 const location=(x,y)=>ground([(x-ox)/z,(y-oy)/z],display.flat);
 const on=(el,name,fn,opts={})=>el.addEventListener(name,fn,{...opts,signal});
 const automatic=()=>{const hour=clock().hour;return hour<6||hour>=20?'night':hour<10?'morning':hour>=17?'dusk':'afternoon';};
 const modeName=v=>({morning:text('晨曦','Dawn'),afternoon:text('白昼','Day'),dusk:text('黄昏','Dusk'),night:text('夜晚','Night')})[v];
 const choices=[
   ['daylight',text('光线','Light'),[['auto',text('自动','Auto')],...['morning','afternoon','dusk','night'].map(id=>[id,modeName(id)])]],
   ['weather',text('天气','Sky'),[['clear',text('晴','Clear')],['rain',text('雨','Rain')],['snow',text('雪','Snow')]]],
   ['season',text('季节','Season'),[['spring',text('春','Spring')],['summer',text('夏','Summer')],['autumn',text('秋','Fall')],['winter',text('冬','Winter')]]],
   ['flat',text('视角','View'),[[false,text('立体','Isometric')],[true,text('平面','Flat')]]],
   ['life',text('背景行人','Walkers'),[[true,text('显示','Show')],[false,text('隐藏','Hide')]]],
   ['eco',text('省电','Eco'),[[false,text('标准','Standard')],[true,text('省电模式','Save power')]]],
   ['motion',text('动态效果','Motion'),[[true,text('播放','Play')],[false,text('暂停','Pause')]]]
 ];
 const petToggle=tag(tools,'button','pixel-pets',text('伙伴','Pets'));
 const petPanel=tag(box,'div','pixel-panel pixel-park');
 petPanel.hidden=true;petPanel.setAttribute('role','group');
 petPanel.setAttribute('aria-label',text('宠物伙伴','Pet companions'));
 petToggle.setAttribute('aria-expanded','false');
 const park=tag(petPanel,'canvas','pixel-lawn');park.width=192;park.height=68;
 park.setAttribute('aria-label',text('和宠物在草地上玩','Play with your companion on the lawn'));
 const kinds=tag(petPanel,'div','pixel-row'),play=tag(petPanel,'div','pixel-row');
 const feedback=tag(petPanel,'p','pixel-feedback');feedback.setAttribute('role','status');
 let parkFrame,parkPaint,parkKey;
 function showPet(action){
   if(!petPanel.hidden){
     const self=people.get('');
     if(!self)return;
     const guest=display.pet==='none';
     const key=[self.key,display.pet,timeOfDay,display.weather,display.season].join('/');
     if(parkKey!==key){
       parkKey=key;
       parkPaint=campusPetPark(park,self.profile,guest?'cat':display.pet,display);
       for(const b of kinds.children)setLabel(b,'aria-pressed',String(b.dataset.pet===display.pet));
       setText(feedback,guest?text('一起和草坪上的小猫玩吧。','A little cat is visiting the lawn.'):text('伙伴会跟着你在地图上散步。','Your pet will follow you on the map.'));
     }
     cancelAnimationFrame(parkFrame);
     const start=performance.now();
     function step(now){
       if(signal.aborted||petPanel.hidden||document.hidden||!visibleMap)return;
       const t=action?(reduce.matches||!display.motion?1:clamp((now-start)/1700,0,1)):0;
       parkPaint(action,t);
       if(action&&t<1)parkFrame=requestAnimationFrame(step);
     }
     step(start);
   }
 }
 for(const [id,zh,en] of [['none','独自','Solo'],['cat','小猫','Cat'],['corgi','柯基','Corgi'],['rabbit','小兔','Bunny']]){
   const b=tag(kinds,'button','',text(zh,en));b.dataset.pet=id;
   on(b,'click',()=>{
     display.pet=id;
     const self=people.get('');
     if(self){self.profile.adorn.pet=id;self.key=JSON.stringify(self.profile);}
     showPet();invalidate();
   });
 }
 for(const [id,zh,en,done] of [
   ['pat','摸摸','Pet',text('它高兴地眯起了眼睛。','Happy, sleepy eyes.')],
   ['ball','抛球','Fetch',text('接住了！','Caught it!')],
   ['snack','喂点心','Treat',text('点心真好吃！','A tasty treat!')]
 ]){
   const b=tag(play,'button','',text(zh,en));b.dataset.petAction=id;
   on(b,'click',()=>{showPet(id);setText(feedback,done);sounds.play();});
 }
 function setOpen(open,pets=false){
   display.optionsOpen=open;panel.hidden=!open||pets;petPanel.hidden=!open||!pets;
   box.classList.toggle('options-open',open);
   lighting.setAttribute('aria-expanded',String(!panel.hidden));
   petToggle.setAttribute('aria-expanded',String(!petPanel.hidden));
   if(!petPanel.hidden)showPet();else cancelAnimationFrame(parkFrame);
 }
 on(petToggle,'click',()=>setOpen(petPanel.hidden,true));
 if(display.optionsOpen)setOpen(true);
 const sounds=makeCampusSound(display,signal,()=>visibleMap,()=>{
   soundFeedback.hidden=false;
   setText(soundFeedback,text('浏览器无法播放音效','Sound is unavailable in this browser.'));
 });
 for(const [property,label,options] of choices){
   const row=tag(panel,'div','pixel-row');tag(row,'span','',label);
   for(const [value,caption] of options){
     const button=tag(row,'button','',caption);
     button.dataset.setting=property;button.dataset.value=String(value);
     on(button,'click',()=>{
       if(display[property]===value)return;
       display[property]=value;
       if(property==='weather'){
         if(value==='snow')display.season='winter';
         window.dispatchEvent(new CustomEvent('campus-weather',{detail:{sky:value}}));
       }
       if(property==='eco')resize();
       updateOptions();invalidate(!['life','motion'].includes(property));
     });
   }
 }
 const soundOptions=tag(panel,'div','pixel-row');
 tag(soundOptions,'span','',text('声音','Sound'));
 for(const [id,zh,en] of [['sound','自然声','Nature'],['steps','脚步声','Footsteps']]){
   const b=tag(soundOptions,'button','',text(zh,en));b.dataset.setting=id;b.dataset.value='true';
   on(b,'click',()=>{
     display[id]=!display[id];
     if(display[id])sounds.start();else sounds.sync();
     updateOptions();
   });
 }
 const volume=tag(soundOptions,'input','pixel-volume');
 volume.type='range';volume.min=0;volume.max=100;volume.value=display.level;
 volume.setAttribute('aria-label',text('音量','Volume'));
 on(volume,'input',()=>{display.level=Number(volume.value);sounds.sync();});
 const soundFeedback=tag(panel,'div','pixel-feedback');
 soundFeedback.hidden=true;soundFeedback.setAttribute('role','status');
 function updateOptions(){
   const next=display.daylight==='auto'?automatic():display.daylight;
   if(timeOfDay!==next)paintNeeded=true;
   timeOfDay=next;display.light=next;display.night=next==='night';
   const sky=display.weather;
   const glyph=sky==='snow'?'❄':sky==='rain'?'☂':timeOfDay==='night'?'☾':'☀';
   setText(lighting,glyph+' '+modeName(timeOfDay)+' ▾');
   for(const b of panel.querySelectorAll('button'))setLabel(b,'aria-pressed',String(b.dataset.value===String(display[b.dataset.setting])));
   today.hidden=!window.ParallelDays?.open;
 }
 on(lighting,'click',()=>setOpen(panel.hidden));
 on(today,'click',()=>{setOpen(false);window.ParallelDays?.open?.();});
 on(document,'pointerdown',e=>{if(display.optionsOpen&&![panel,petPanel,lighting,petToggle].some(el=>el.contains(e.target)))setOpen(false);},{capture:true});
 on(window,'keydown',e=>{if(e.key==='Escape'&&display.optionsOpen){e.stopImmediatePropagation();const control=petPanel.hidden?lighting:petToggle;setOpen(false);control.focus();}},{capture:true});
 function invalidate(paintAgain=false){
   changed=true;paintNeeded||=paintAgain;
   if(signal.aborted||document.hidden||!visibleMap||frame)return;
   clearTimeout(timer);frame=requestAnimationFrame(draw);
 }
 const minScale=()=>Math.max(.47,w/3680,h/2700);
 let pendingExit=null;
 function offset(){
   z=clamp(z,minScale(),4.2);
   center=[clamp(center[0],-1720,1720),clamp(center[1],-1490,1490)];
   const [cx,cy]=oblique(center,display.flat);ox=w/2-cx*z;oy=h/2-cy*z;
 }
 function resize(){
   pendingExit=null;
   w=board.clientWidth;h=board.clientHeight;
   if(!w||!h)return;
   dpr=Math.min(devicePixelRatio||1,display.eco?1:1.75,(display.eco?1320:2320)/Math.max(w,h));
   for(const c of [land,scene]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
   offset();invalidate(true);
 }
 function pan(xy,scale){
   center=xy;z=scale;offset();
   onCamera({...ll(center),z});invalidate(true);
 }
 function focus(pos){if(valid(pos))pan(metres(pos),pos.z||1.55);}
 function fit(points){
   if(!points.length)return;
   const projected=points.map(pos=>oblique(metres(pos),display.flat));
   const xs=projected.map(a=>a[0]),ys=projected.map(a=>a[1]);
   const l=Math.min(...xs),r=Math.max(...xs),u=Math.min(...ys),b=Math.max(...ys);
   const zoom=Math.min(2,(w-100)/Math.max(1,r-l),(h-160)/Math.max(1,b-u));
   if(zoom<minScale()){switchStreet(ll(ground([(l+r)/2,(u+b)/2],display.flat)));return;}
   pan(ground([(l+r)/2,(u+b)/2],display.flat),zoom);
 }
 function zoomAt(target,x,y,scale,pinch=false){
   const dx=x-w/2,dy=y-h/2;
   // Preserve the point under the cursor or pinch midpoint in the north-up
   // street projection, even when campus buildings are drawn obliquely.
   if(onZoomOut&&scale>0&&scale<minScale()-1e-8){
     const street={...ll([target[0]-dx/scale,target[1]-dy/scale]),z:scale};
     if(!pinch)return onZoomOut(street);
     pendingExit=street;
   }else if(pinch)pendingExit=null;
   const next=clamp(scale,minScale(),4.2);
   const [u,v]=oblique(target,display.flat);
   pan(ground([u-dx/next,v-dy/next],display.flat),next);
 }
 function zoom(factor,x=w/2,y=h/2){
   zoomAt(location(x,y),x,y,z*factor);
 }
 function designPins(){
   pinTargets.length=0;
   const cap=clamp(Math.floor(w*h/32500),3,20);
   const visiblePins=[];
   const ranked=pins.slice().sort((a,b)=>priority(a)-priority(b));
   function priority(pin){return pin.p.id===selected?-2:selectedPlaces.includes(pin.p.id)?-1:0;}
   for(const {node,p,xy} of ranked){
     let [x,y]=point(xy);
     // Separate a landmark and its visitor without moving the visitor.
     const self=people.get('')?.person.position;
     if(valid(self)){
       const [u,v]=point(metres(self));
       if(Math.abs(x-u)<39&&Math.abs(y-v+32)<53){
         x=u+(x<u?-43:43);
       }
     }
     const chosen=p.id===selected;
     if(!chosen&&category!=='all'&&category!==p.category){node.hidden=true;continue;}
     pinTargets.push([x,y]);
     node.hidden=!visible(x,y,w,h,0);
     if(node.hidden)continue;
     node.classList.toggle('picked',chosen);
     const crowded=visiblePins.length>=cap||visiblePins.some(([u,v])=>Math.abs(x-u)<135&&Math.abs(y-v)<33);
     const overlap=Math.abs(x-w/2)<93&&Math.abs(y-h/2+46)<62;
     const label=!crowded&&!overlap&&y>86&&x>60&&x<w-78&&y<h-44;
     node.classList.toggle('has-name',label);
     if(label)visiblePins.push([x,y]);
     placeNode(node,x,y);
   }
 }
 // Panning never changes the simulated position or forces the camera back.
 const locate=tag(box,'button','pixel-return');
 const compass=tag(locate,'span','pixel-direction','↑');compass.setAttribute('aria-hidden','true');
 tag(locate,'span','',text('找回我','Find me'));
 locate.hidden=true;
 on(locate,'click',()=>{
   const person=people.get('')?.person;
   if(!person)return;
   const {pos}=motionFor(person,Date.now(),coordinates);
   if(!valid(pos))return;
   const [x,y]=metres(pos);
   if(Math.abs(x)>1720||Math.abs(y)>1490){switchStreet(pos);return;}
   focus({...pos,z:Math.max(1.35,z)});
   board.focus({preventScroll:true});
 });
 function showDirection(x,y,height){
   const clipped=x<16||x>w-16||y<height*.65||y>h-48;
   locate.hidden=!clipped;
   if(!clipped)return;
   const degrees=Math.round(Math.atan2(x-w/2,h/2-y)*180/Math.PI);
   compass.style.transform='rotate('+degrees+'deg)';
 }
 function drawSky(t){
   ctx.save();
   if(timeOfDay==='dusk'||timeOfDay==='morning'){
     ctx.fillStyle=timeOfDay==='dusk'?'#f4784340':'#fff3cd26';ctx.fillRect(0,0,w,h);
   }
   for(const pt of lights){
     const x=Math.round(pt.x*z+ox),y=Math.round(pt.y*z+oy);
     if(!visible(x,y,w,h))continue;
     const season=display.weather;
     if(pt.kind==='lamp'){
       ctx.fillStyle='#fff3b6';ctx.globalAlpha=.7+.24*Math.sin(t*2+pt.x*.41);
       ctx.fillRect(x-z,y-z,z*2,z*2);
     }else if(season==='rain'){
       ctx.globalAlpha=.6;ctx.fillStyle='#e9ffff';ctx.fillRect(x,y,1+3*((t+pt.y)%1),1);
     }
   }
   ctx.globalAlpha=1;
   if(display.weather==='snow'||display.weather==='rain'){
     const snow=display.weather==='snow';
     const count=clamp(Math.round(w*h/2100),75,550);
     for(let i=1;i<=count;i++){
       const depth=.65+i%7*.11;
       const x=((i*77.587+Math.sin(t+i)*5+(snow?4:17)*t)%(w+9))|0;
       const y=((i*133.2571+(snow?19:238)*depth*t)%(h+13))|0;
       ctx.fillStyle=snow?'#fffdfed9':'#e3f9ffaf';ctx.fillRect(x,y,snow?(i%3?2:3):1,snow?2:6);
     }
   }
   ctx.restore();
 }
 // Keep hit areas below real people and landmarks, even while an example
 // is hovered. A button follows a route, never an index in the draw queue.
 const walkerButtons=new Map();
 function trackWalker(route,x,y,size,depth){
   let button=walkerButtons.get(route);
   if(!button){
     const index=crowd.indexOf(route.profile);
     if(index<0)return;
     button=tag(examples,'button','pixel-walker');
     button.dataset.example=String(index);
     const label=text('虚构示例 ','Fictional example ')+String(index+1).padStart(2,'0');
     button.setAttribute('aria-label',label+' · 2D / 3D');
     button.setAttribute('aria-haspopup','dialog');
     tag(button,'span','pixel-example-label',label);
     button.addEventListener('click',e=>{
       e.preventDefault();e.stopPropagation();
       if(!signal.aborted&&display.life&&!button.hidden)window.ParallelStudio?.walker?.(route.profile,index);
     });
     walkerButtons.set(route,button);
   }
   const tab=visible(x,y,w,h,0)?0:-1;
   if(button.tabIndex!==tab)button.tabIndex=tab;
   if(button.pixelHeight!==size){
     button.pixelHeight=size;button.style.setProperty('--scale',Math.round(size)+'px');
   }
   if(button.depth!==depth){button.depth=depth;button.style.zIndex=String(depth);}
   placeNode(button,x,y);
 }
 function animate(t,now,cameraMoved){
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
   const paintQueue=[];
   const spriteSize=clamp(51*Math.sqrt(z),37,87);
   let near=0;
   if(display.life){
     for(const {route,x,y,toward,inside} of walkers(t,point,w,h,cameraMoved)){
       if(!visible(x,y,w,h,spriteSize+16))continue;
       const [dx,dy]=oblique(toward,display.flat);
       if(inside)near++;
       paintQueue.push({route,profile:route.profile,action:route.action,x,y,yaw:Math.atan2(dx,dy),size:spriteSize*.83});
     }
   }
   display.stride=null;
   const placed=[];
   for(const entry of people.values()){
     const {person,node,self,profile}=entry;
     const {pos,action,toward}=motionFor(person,now,coordinates);
     if(!valid(pos)){node.hidden=true;if(self)locate.hidden=true;continue;}
     let [x,y]=point(metres(pos));
     const size=self?spriteSize*1.13:spriteSize;
     if(self)showDirection(x,y,size);
     if(!self)[x,y]=peerPoint(x,y,size,placed,pinTargets);
     placed.push([x,y]);
     const [dx,dy]=toward?oblique(toward,display.flat):[0,0];
     // Resolve collisions before culling. A neighbour leaving the viewport
     // must not change another person's slot while the camera is in motion.
     node.hidden=!visible(x,y,w,h,size+30);
     if(node.hidden)continue;
     if(self&&!locate.hidden&&display.motion&&!reduce.matches&&['walk','run','bike'].includes(action))display.stride=action;
     placeNode(node,x,y);
     if(entry.size!==size){node.style.setProperty('--scale',Math.round(size)+'px');entry.size=size;}
     const wave=entry.waving>performance.now()||(!person.paused&&action==='stand'&&t%13<2.2&&self);
     paintQueue.push({x,y,profile,action:wave?'wave':action,yaw:Math.atan2(dx,dy),size,self});
   }
   setLabel(box,'data-walkers',String(near));
   paintQueue.sort(byDepth);
   const activeWalkers=new Set();
   for(const item of paintQueue){
     const {x,y,profile,action,yaw,size,self,route}=item;
     if(route&&visible(x,y,w,h,size)){
       activeWalkers.add(route);trackWalker(route,x,y,size,activeWalkers.size);
     }
     if(self){
       ctx.fillStyle='#fffdeea8';ctx.beginPath();ctx.ellipse(x,y+1,size*.32,size*.094,0,0,Math.PI*2);ctx.fill();
       ctx.strokeStyle='#1d836d';ctx.lineWidth=2;ctx.stroke();
     }
     ctx.fillStyle='#37283255';ctx.beginPath();ctx.ellipse(x,y,size*.2,size*.052,0,0,Math.PI*2);ctx.fill();
     drawLifeSprite(ctx,profile,action,yaw,t,x,y,size,{rain:display.weather==='rain'});
   }
   for(const [route,node] of walkerButtons){
     if(activeWalkers.has(route)||pressed===node)continue;
     node.remove();walkerButtons.delete(route);
   }
   drawSky(display.eco?0:t);
 }
 let elapsed=0,lastFrame=0;
 function draw(now){
   frame=null;
   if(signal.aborted||!box.isConnected||document.hidden||!visibleMap||!w||!h)return;
   const playing=display.motion&&!reduce.matches;
   if(!changed&&!playing)return;
   changed=false;
   if(playing)elapsed+=Math.min(display.eco?280:110,now-lastFrame)/1000;
   lastFrame=now;
   try{
     const cameraMoved=paintNeeded;
     if(paintNeeded){
       offset();
       const config={...display,daylight:timeOfDay,night:timeOfDay==='night',z,ox,oy,w,h,dpr};
       paint(land,config);lights=config.climateLights;
       paintNeeded=false;designPins();
     }
     animate(elapsed,Date.now(),cameraMoved);
   }catch{fallback();return;}
   if(onPaint){onPaint();onPaint=null;}
   if(playing)timer=setTimeout(()=>{if(!frame&&!signal.aborted)frame=requestAnimationFrame(draw);},display.eco?190:53);
 }
 function sync({self,peers,category:active,selected:pick}){
   if(signal.aborted)return;
   if(category!==active||selected!==pick){paintNeeded=true;category=active;selected=pick;}
   const keep=new Set();
   for(const person of [self,...peers]){
     const own=person===self,id=own?'':person.id;
     if(!own&&(!id||typeof id!=='string'))continue;
     keep.add(id);
     let entry=people.get(id);
     if(!entry){
       const node=tag(markers,'button','pixel-person'+(own?' is-me':''));
       const badge=tag(node,'span','pixel-badge');
       entry={self:own,node,badge,waving:0};
       node.addEventListener('pointerenter',()=>{entry.waving=performance.now()+1950;invalidate();});
       people.set(id,entry);
     }
     const {node,badge}=entry;
     const appearance=look(person.appearance,person.wardrobe,person.pixel);
     if(own)appearance.adorn.pet=display.pet;
     const key=JSON.stringify(appearance);
     if(entry.key!==key){entry.key=key;entry.profile=appearance;if(own)showPet();}
     entry.person=person;
     setLabel(node,'data-nine',own?'scene':'viewPeer');
     if(!own)setLabel(node,'data-id',id);
     const title=String(person.name||text('分身','Avatar'));
     const info=person.badge||person.activityLabel;
     setLabel(node,'title',[title,info].filter(Boolean).join(' · '));
     setLabel(node,'aria-label',own?text('查看我的 2D 和 3D 分身','View my 2D and 3D avatar'):text('查看 2D 和 3D 分身 ','View 2D and 3D avatar ')+title);
     setText(badge,title+(own?' · '+text('你','You'):''));
   }
   for(const [id,entry] of people)if(!keep.has(id)){entry.node.remove();people.delete(id);}
   updateOptions();invalidate();
 }
 const down=new Map(),tap=mapGesture();
 let pressed=null;
 const fromPointer=e=>{const r=board.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
 function gesture(){
   const [[x,y],[u,v]=[x,y]]=[...down.values()];
   return [(x+u)/2,(y+v)/2,Math.hypot(x-u,y-v)];
 }
 // The app handles user and landmark clicks at document capture time.
 // Swallow synthetic clicks after a map drag before those handlers can run.
 on(window,'click',event=>{
   if(board.contains(event.target)&&tap.suppress(event.detail)){
     event.preventDefault();event.stopImmediatePropagation();
   }
 },{capture:true});
 on(board,'pointerdown',event=>{
   if(event.button!==0||down.size>=2)return;
   const point=fromPointer(event);
   tap.begin(point,event.pointerType==='touch',down.size>0);
   pendingExit=null;
   if(!down.size)pressed=event.target.closest('button');
   setOpen(false);down.set(event.pointerId,point);
   // Capture on the pressed button so a moving walker cannot change under
   // a fingertip between pointerdown and pointerup.
   const target=down.size===1&&pressed?pressed:board;
   target.setPointerCapture(event.pointerId);
 });
 on(board,'pointermove',event=>{
   if(!down.has(event.pointerId))return;
   const point=fromPointer(event);
   if(!tap.move(point))return;
   board.classList.add('dragging');
   const [x,y,dist]=gesture(),target=location(x,y);
   down.set(event.pointerId,point);
   const [a,b,size]=gesture(),pinch=down.size===2;
   // Keep capture until both fingers lift. Track the unclamped distance so
   // reversing a pinch before release can bring the camera back onto campus.
   const scale=pinch?(pendingExit?.z??z)*Math.max(5,size)/Math.max(5,dist):z;
   zoomAt(target,a,b,scale,pinch);
 });
 const up=e=>{
   if(!down.delete(e.pointerId))return;
   if(e.type==='pointerup')tap.move(fromPointer(e));
   else{tap.cancel();pendingExit=null;}
   if(down.size)return;
   pressed=null;
   board.classList.remove('dragging');
   if(pendingExit){const next=pendingExit;pendingExit=null;onZoomOut(next);}
 };
 // A peer can leave while pressed. Lost capture then targets the document.
 for(const type of ['pointerup','pointercancel','lostpointercapture'])on(window,type,up,{capture:true});
 on(board,'wheel',event=>{
   if(down.size)tap.cancel();
   event.preventDefault();
   const dy=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?h:1);
   zoom(Math.exp(-clamp(dy,-180,180)*.003),...fromPointer(event));
 },{passive:false});
 on(board,'keydown',event=>{
   if(event.target!==board)return;
   const delta={ArrowRight:[65,0],ArrowLeft:[-65,0],ArrowUp:[0,-65],ArrowDown:[0,65]}[event.key];
   if(delta)pan(location(w/2+delta[0],h/2+delta[1]),z);
   else if(event.key==='+'||event.key==='=')zoom(1.3);
   else if(event.key==='-')zoom(1/1.3);
   else return;
   event.preventDefault();
 });
 const resizeObserver=new ResizeObserver(resize);
 resizeObserver.observe(board);
 const watch=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
   visibleMap=entries.some(e=>e.isIntersecting);sounds.sync();if(visibleMap)invalidate();
 }):null;
 watch?.observe(board);
 on(document,'visibilitychange',()=>{sounds.sync();if(!document.hidden)invalidate();});
 on(reduce,'change',()=>invalidate());
 signal.addEventListener('abort',()=>{
   clearTimeout(timer);cancelAnimationFrame(frame);cancelAnimationFrame(parkFrame);watch?.disconnect();resizeObserver.disconnect();people.clear();
 },{once:true});
 updateOptions();resize();
 return {focus,fit,zoom,sync,repaint:()=>invalidate(true),overview:()=>pan([0,60],Math.min(w/1150,h/810,1.1))};
}
export {drawLifeSprite};

// Browser-only soundscape. The context is deliberately created by a button
// gesture, never by a loaded preference. No recordings, fetches or mic input.
function makeCampusSound(settings,signal,active,describe){
 let ctx,master,bed,filter,noise,timer,nextCall=0,nextStep=0,foot=0,lastSky='';
 const on=()=>settings.sound||settings.steps;
 const visible=()=>!signal.aborted&&!document.hidden&&active()&&document.querySelector('#modalBackdrop')?.hidden!==false;
 function call(at,lo,hi,duration,peak){
   const source=ctx.createOscillator(),amp=ctx.createGain();
   source.frequency.setValueAtTime(lo,at);
   source.frequency.exponentialRampToValueAtTime(hi,at+duration);
   amp.gain.setValueAtTime(0,at);amp.gain.linearRampToValueAtTime(peak,at+duration*.18);
   amp.gain.exponentialRampToValueAtTime(.00005,at+duration);source.connect(amp).connect(master);
   source.start(at);source.stop(at+duration+.01);
 }
 function rustle(at,freq,duration,volume){
   const source=ctx.createBufferSource(),shape=ctx.createBiquadFilter(),amp=ctx.createGain();
   source.buffer=noise;shape.type='bandpass';shape.frequency.value=freq;shape.Q.value=.7;
   amp.gain.setValueAtTime(0,at);amp.gain.linearRampToValueAtTime(volume,at+duration*.1);
   amp.gain.exponentialRampToValueAtTime(.00005,at+duration);source.connect(shape).connect(amp).connect(master);
   source.start(at,Math.random());source.stop(at+duration+.01);
 }
 function tick(){
   if(!ctx||ctx.state!=='running'||!on())return;
   const view=settings, motion=settings.stride;
   if(!visible()){sync();return;}
   const at=ctx.currentTime+.01,wet=view.weather==='rain',snow=view.weather==='snow';
   const key=[settings.sound,view.weather,view.light].join('/');
   if(key!==lastSky){
     lastSky=key;
     bed.gain.setTargetAtTime(!settings.sound?0:wet?.22:snow?.048:.095,at,.14);
     filter.frequency.setTargetAtTime(wet?1320:snow?270:view.night?360:490,at,.14);nextCall=at+.23;
   }
   if(settings.sound&&at>=nextCall){
     const seed=Math.random();
     if(wet){
       rustle(at,1600+seed*1700,.08,.115);rustle(at+.16,1900,.12,.06);nextCall=at+.34+seed*.4;
     }else if(view.night&&!snow){
       for(let n=0;n<4;n++)call(at+n*.112,2800+seed*130,2710,.066,.013);
       nextCall=at+2.4+seed*3.5;
     }else if(snow){
       call(at,880,879,1.25,.022);call(at+.27,1320,1319,1.02,.014);nextCall=at+8+seed*9;
     }else{
       const hz=1420+seed*500;call(at,hz,hz*1.62,.135,.035);
       call(at+.175,hz*1.38,hz*.93,.19,.026);if(seed<.7)call(at+.43,hz,hz*1.24,.106,.023);
       nextCall=at+(view.light==='morning'?2.8:4.7)+seed*5.4;
     }
   }
   if(settings.steps&&motion&&at>=nextStep){
     const ride=motion==='bike',speed=motion==='run'?1.43:1;
     const beat=ride?.20:.42/speed;
     nextStep=at+beat;foot=1-foot;
     if(ride)rustle(at,1020,.29,.105);
     else{
       call(at,140+foot*19,68,.081,.09);rustle(at,wet?1470:snow?850:520+foot*70,.12,.27);
       rustle(at+.06,wet?2350:1150,.1,wet?.15:.097);
     }
   }
 }
 function sync(){
   if(!ctx||ctx.state==='closed')return;
   master.gain.setTargetAtTime(settings.level/100,ctx.currentTime,.045);
   if(!visible()||!on()){
     clearInterval(timer);timer=0;ctx.suspend().catch(()=>{});return;
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   if(!timer)timer=setInterval(tick,88);
   tick();
 }
 function start(){
   try{
     if(!ctx){
       const Audio=window.AudioContext||window.webkitAudioContext;
       ctx=new Audio();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
       const length=ctx.sampleRate*3;
       noise=ctx.createBuffer(1,length,ctx.sampleRate);
       const data=noise.getChannelData(0);
       for(let i=0;i<length;i++)data[i]=Math.random()*2-1;
       const wind=ctx.createBufferSource();
       wind.buffer=noise;wind.loop=true;filter=ctx.createBiquadFilter();filter.Q.value=.35;
       bed=ctx.createGain();bed.gain.value=0;wind.connect(filter).connect(bed).connect(master);wind.start();
     }
     sync();
     if(settings.steps&&!settings.sound)rustle(ctx.currentTime+.05,760,.14,.29);
   }catch{
     settings.steps=settings.sound=false;describe();
   }
 }
 function play(){
   if(settings.sound&&ctx?.state==='running'){
     call(ctx.currentTime+.035,659,660,.2,.09);
     call(ctx.currentTime+.15,988,992,.29,.075);
   }
 }
 const modal=document.querySelector('#modalBackdrop');
 const watch=modal&&new MutationObserver(sync);
 if(modal)watch.observe(modal,{attributes:true,attributeFilter:['hidden']});
 signal.addEventListener('abort',()=>{
   watch?.disconnect();clearInterval(timer);timer=null;
   settings.steps=settings.sound=false;
   if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
 },{once:true});
 return {start,sync,play};
}
