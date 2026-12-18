import {terrain,oblique,ground} from './terrain.js';
import {drawLifeSprite,campusPetPark} from './sprites.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const valid=pos=>Number.isFinite(pos?.lat)&&Number.isFinite(pos?.lng);
export const metres=({lng,lat})=>[(lng+122.16972)*88400,(37.42872-lat)*111200];
export const ll=([x,y])=>({lng:x/88400-122.16972,lat:37.42872-y/111200});
const styles={short:'short',long:'straight',tied:'high_pony',curly:'curls',bob:'bob'};
const dye=(c,fallback)=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?c:fallback;
export function look(appearance,wardrobe){
 const a=appearance||{},w=wardrobe||{};
 return {
   style:a.hairStyle==='short'&&a.bangStyle==='straight'?'fringe':
     a.hairStyle==='long'&&a.hairWave>.016?'waves':
     Object.hasOwn(styles,a.hairStyle)?styles[a.hairStyle]:'waves',
   skin:dye(a.skinColor,'#f3c3a3'),hair:dye(a.hairColor,'#624037'),eyes:dye(a.eyeColor,'#49352e'),glasses:a.glasses===true,
   top:w.top||'sweater',bottom:w.bottom||'trousers',shoeStyle:w.shoeStyle||'sneakers',
   shirt:dye(w.color,'#92a777'),pants:dye(w.bottomColor,'#454955'),shoes:dye(w.shoes,'#f6ead9'),
   adorn:{face:a.faceShape==='round'?2:0,eyes:a.eyeScale>1.12?1:0,glasses:'round',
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
function loadCampus(){
 return scenery??=fetch(new URL('./campus.json',import.meta.url),{redirect:'error'})
   .then(r=>{if(!r.ok)throw Error('Missing campus tiles');return r.json();})
   .then(data=>({paint:terrain(data),paths:footpaths(data.shapes)}))
   .catch(e=>{scenery=null;throw e;});
}
const crowd=Array.from({length:14},(_,i)=>{
 const p=look({
   skinColor:['#eba782','#f0c7a7','#b77a56','#ebc3ae','#d69874'][i%5],
   hairColor:['#844c35','#372d3a','#996139','#252a37','#704046','#503833','#cf9345'][i%7],glasses:i%4===1
 },{
   color:['#eb6c64','#418c8f','#efb748','#8263a8','#6186c4','#c270a5','#9e4b38'][i%7],
   bottomColor:i%4===2?'#3c636a':'#3c3849',bottom:i%6===3?'skirt':'trousers',top:i%3?'hoodie':'sweater'
 });
 p.style=['bob','short','bun','coils','waves','fringe','high_pony','fade','tousled','braid','low_pony','pixie','curls','slick'][i];
 p.adorn.bag=i%3===0;if(i%5===3)p.adorn.hat='cap';
 return p;
});
const byDepth=(a,b)=>a.y-b.y;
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

export async function mount(box,{signal,text,display,places,clock,initial,onCamera,coordinates,switchStreet,fallback}){
 const {paint,paths}=await loadCampus();
 if(signal.aborted||!box.isConnected)return;
 const board=tag(box,'div','pixel-board');
 board.tabIndex=0;board.setAttribute('role','group');
 board.setAttribute('aria-label',text('拖动或用方向键移动，加减键缩放','Drag or use arrows to pan, plus or minus to zoom'));
 const land=tag(board,'canvas','pixel-land');
 const scene=tag(board,'canvas','pixel-actors');
 land.setAttribute('aria-hidden','true');scene.setAttribute('aria-hidden','true');
 const markers=tag(board,'div','pixel-markers');
 const ctx=scene.getContext('2d');
 if(!ctx)throw Error('2D graphics unavailable');
 const people=new Map();
 const pins=[];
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
 let interact=false,frame,timer,visibleMap=true,changed=true,paintNeeded=true,drawPeople=true;
 let selected,category,lights=[],ambient=[];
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
 function offset(){
   z=clamp(z,Math.max(.47,w/3680,h/2700),4.2);
   center=[clamp(center[0],-1720,1720),clamp(center[1],-1490,1490)];
   const [cx,cy]=oblique(center,display.flat);ox=w/2-cx*z;oy=h/2-cy*z;
 }
 function resize(){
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
   const min=Math.max(.47,w/3680,h/2700);
   if(zoom<min){switchStreet(ll(ground([(l+r)/2,(u+b)/2],display.flat)));return;}
   pan(ground([(l+r)/2,(u+b)/2],display.flat),zoom);
 }
 function zoom(factor,x=w/2,y=h/2){
   const target=location(x,y);
   z=clamp(z*factor,Math.max(.47,w/3680,h/2700),4.2);
   const [u,v]=oblique(target,display.flat);
   pan(ground([u-(x-w/2)/z,v-(y-h/2)/z],display.flat),z);
 }
 function designPins(){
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
     node.hidden=!visible(x,y,w,h,0)||(!chosen&&category!=='all'&&category!==p.category);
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
 function buildWalkers(t){
   ambient=[];
   if(!display.life||z<.55)return;
   const cells=new Set(),goal=clamp(Math.ceil(w*h/53000),4,11);
   const centerBias=(x,y)=>Math.abs(x-w/2)<65&&Math.abs(y-h/2)<80;
   for(const path of paths){
     const pace=path.kind==='lane'&&path.seed%3===0?5:path.seed%4===0?3.2:1.6;
     const {xy}=stroll(path,t*pace);
     const [x,y]=point(xy);
     if(!visible(x,y,w,h,-33)||y<h*.13||y>h*.90||centerBias(x,y))continue;
     const cell=Math.floor(x/125)+','+Math.floor(y/111);
     if(cells.has(cell)||ambient.some(p=>Math.hypot(x-p.x,y-p.y)<83))continue;
     cells.add(cell);
     ambient.push({x,y,path,pace,action:pace===5?'bike':pace>3?'run':path.seed%3?'walk':'dog',profile:crowd[(ambient.length+path.seed)%crowd.length]});
     if(ambient.length===goal)break;
   }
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
 function animate(t,now){
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
   const paintQueue=[];
   const spriteSize=clamp(51*Math.sqrt(z),37,87);
   let near=0;
   if(display.life){
     if(!interact&&(drawPeople||t>lastReview+7)){
       drawPeople=false;lastReview=t;
       const stillNear=ambient.filter(item=>visible(...point(stroll(item.path,t*item.pace).xy),w,h,-10)).length;
       if(stillNear<Math.min(ambient.length*.6,3)||!ambient.length)buildWalkers(t);
     }
     for(const item of ambient){
       const {xy,toward}=stroll(item.path,t*item.pace);
       const [x,y]=point(xy),[dx,dy]=oblique(toward,display.flat);
       if(!visible(x,y,w,h,64))continue;
       near++;paintQueue.push({...item,x,y,yaw:Math.atan2(dx,dy),size:spriteSize*.83});
     }
   }
   display.stride=null;
   const placed=[];
   for(const entry of people.values()){
     const {person,node,self,profile}=entry;
     const {pos,action,toward}=motionFor(person,now,coordinates);
     if(!valid(pos)){node.hidden=true;continue;}
     let [x,y]=point(metres(pos));
     node.hidden=!visible(x,y,w,h,48);
     if(node.hidden)continue;
     if(self&&display.motion&&!reduce.matches&&['walk','run','bike'].includes(action))display.stride=action;
     if(!self){
       const step=Math.max(41,spriteSize*.8);
       let j=0;
       const anchorX=x,anchorY=y;
       while(j<90&&placed.some(([a,b])=>Math.abs(x-a)<step&&Math.abs(y-b)<step*1.12)){
         const spin=j*2.4,distance=step*Math.sqrt(++j);
         x=anchorX+Math.cos(spin)*distance;y=anchorY+Math.sin(spin)*distance;
       }
     }
     placed.push([x,y]);
     const [dx,dy]=toward?oblique(toward,display.flat):[0,0];
     const size=self?spriteSize*1.13:spriteSize;
     placeNode(node,x,y);
     if(entry.size!==size){node.style.setProperty('--scale',Math.round(size)+'px');entry.size=size;}
     const wave=entry.waving>performance.now()||(!person.paused&&action==='stand'&&t%13<2.2&&self);
     paintQueue.push({x,y,profile,action:wave?'wave':action,yaw:Math.atan2(dx,dy),size,self});
   }
   setLabel(box,'data-walkers',String(near));
   paintQueue.sort(byDepth);
   for(const item of paintQueue){
     const {x,y,profile,action,yaw,size,self}=item;
     if(self){
       ctx.fillStyle='#fffdeea8';ctx.beginPath();ctx.ellipse(x,y+1,size*.32,size*.094,0,0,Math.PI*2);ctx.fill();
       ctx.strokeStyle='#1d836d';ctx.lineWidth=2;ctx.stroke();
     }
     ctx.fillStyle='#37283255';ctx.beginPath();ctx.ellipse(x,y,size*.2,size*.052,0,0,Math.PI*2);ctx.fill();
     drawLifeSprite(ctx,profile,action,yaw,t,x,y,size,{rain:display.weather==='rain'});
   }
   drawSky(display.eco?0:t);
 }
 let lastReview=0,elapsed=0,lastFrame=0;
 function draw(now){
   frame=null;
   if(signal.aborted||!box.isConnected||document.hidden||!visibleMap||!w||!h)return;
   const playing=display.motion&&!reduce.matches;
   if(!changed&&!playing)return;
   changed=false;
   if(playing)elapsed+=Math.min(display.eco?280:110,now-lastFrame)/1000;
   lastFrame=now;
   try{
     if(paintNeeded){
       offset();
       const config={...display,daylight:timeOfDay,night:timeOfDay==='night',z,ox,oy,w,h,dpr};
       paint(land,config);lights=config.climateLights;
       paintNeeded=false;designPins();
       if(!interact){buildWalkers(elapsed);lastReview=elapsed;}
     }
     animate(elapsed,Date.now());
   }catch{fallback();return;}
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
     const appearance=look(person.appearance,person.wardrobe);
     if(own)appearance.adorn.pet=display.pet;
     const key=JSON.stringify(appearance);
     if(entry.key!==key){entry.key=key;entry.profile=appearance;if(own)showPet();}
     entry.person=person;
     setLabel(node,'data-nine',own?'scene':person.canMeet?'meet':'viewPeer');
     if(!own)setLabel(node,'data-id',id);
     const title=String(person.name||text('分身','Avatar'));
     const info=person.badge||person.activityLabel;
     setLabel(node,'title',[title,info].filter(Boolean).join(' · '));
     setLabel(node,'aria-label',own?text('查看我的 3D 分身','View my 3D avatar'):text('查看分身 ','View avatar ')+title);
     setText(badge,title+(own?' · '+text('你','You'):''));
   }
   for(const [id,entry] of people)if(!keep.has(id)){entry.node.remove();people.delete(id);}
   updateOptions();invalidate();
 }
 const down=new Map();
 const fromPointer=e=>{const r=board.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
 function gesture(){
   const [[x,y],[u,v]=[x,y]]=[...down.values()];
   return [(x+u)/2,(y+v)/2,Math.hypot(x-u,y-v)];
 }
 on(board,'pointerdown',event=>{
   if(event.target.closest('button')||event.button!==0||down.size>=2)return;
   setOpen(false);down.set(event.pointerId,fromPointer(event));board.setPointerCapture(event.pointerId);
   interact=true;board.classList.add('dragging');
 });
 on(board,'pointermove',event=>{
   if(!down.has(event.pointerId))return;
   const [x,y,dist]=gesture(),target=location(x,y);
   down.set(event.pointerId,fromPointer(event));
   const [a,b,size]=gesture(),[u,v]=oblique(target,display.flat);
   const scale=dist>5?clamp(z*size/dist,.47,4.2):z;
   pan(ground([u-(a-w/2)/scale,v-(b-h/2)/scale],display.flat),scale);
 });
 const up=e=>{
   if(!down.delete(e.pointerId)||down.size)return;
   interact=false;board.classList.remove('dragging');invalidate(true);
 };
 for(const type of ['pointerup','pointercancel','lostpointercapture'])on(board,type,up);
 on(board,'wheel',event=>{
   event.preventDefault();zoom(Math.exp(-clamp(event.deltaY,-180,180)*.003),...fromPointer(event));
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
