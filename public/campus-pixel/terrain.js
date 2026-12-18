// Oblique campus drawing. The tiles share world coordinates across zoom levels.
// Geometry is local OpenMapTiles data. Trees, window lights and roofs are decorative.
const angle=.17, cs=Math.cos(angle), sn=Math.sin(angle);
export const oblique=([x,y],flat)=>flat?[x,y]:[x*cs-y*sn,(y*cs+x*sn)*.74];
export const ground=([x,y],flat)=>flat?[x,y]:[x*cs+y*sn/.74,y*cs/.74-x*sn];
const buildingSeed=([l,t,,b])=>Math.abs(Math.round((l+t)*3.87+b*5));
const buildingHeight=(f,n)=>Math.min(38,Math.round((f.h<=6?7+n%7:f.h)*.84));
export function terrain(scene){
 const size=256,cache=new Map();
 let objects,flat,night,paint,season,daylight,weather;
 let c,level;
 function index(){
   objects=new Map();
   function add(item,b){
     const [x,y,u,v]=b;
     for(let i=Math.floor(x/size);i<=Math.floor(u/size);i++)for(let j=Math.floor(y/size);j<=Math.floor(v/size);j++){
       const key=i+','+j;
       if(!objects.has(key))objects.set(key,{areas:[],lines:[],figures:[],puddles:[]});
       objects.get(key)[item.group].push(item);
     }
   }
   for(const [k,paths,height] of scene.shapes){
     let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
     for(const ring of paths)for(const [x,y] of ring){
       l=Math.min(l,x); t=Math.min(t,y); r=Math.max(r,x); b=Math.max(b,y);
     }
     const f={k,b:[l,t,r,b],h:height,r:paths};
     const rings=f.r.map(r=>r.map(p=>oblique(p,flat)));
     const [x0,y0]=oblique([l,b],flat),[x1,y1]=oblique([r,t],flat);
     const top=oblique([l,t],flat)[1],bottom=oblique([r,b],flat)[1];
     const path=new Path2D();
     for(const ring of rings){
       path.moveTo(...ring[0]);
       for(let i=1;i<ring.length;i++)path.lineTo(...ring[i]);
     }
     const home=k==='house',line=['road','lane','path','creek'].includes(k);
     if(home&&l>211&&r<272&&t>90&&b<151&&!flat)continue;
     const n=buildingSeed(f.b);
     const h=flat?0:buildingHeight(f,n);
     // Attach rain pools to road edges in world space, not to the camera.
     if(k==='lane'||k==='road')for(const ring of rings){
       let gap=9+n%45;
       for(let j=1;j<ring.length;j++){
         const [a,b]=ring[j-1],dx=ring[j][0]-a,dy=ring[j][1]-b,len=Math.hypot(dx,dy);
         while(gap<=len&&len){
           const x=a+gap*dx/len,y=b+gap*dy/len,r=k==='road'?7:4;
           add({group:'puddles',x,y,r},[x-r-3,y-4,x+r+3,y+4]);
           gap+=43+n%53;
         }
         gap-=len;
       }
     }
     if(line&&!flat&&(k==='lane'||k==='road'||k==='path')){
       for(const ring of rings){
         let gap=30+n%36;
         for(let j=1;j<ring.length;j++){
           const [a,b]=ring[j-1],dx=ring[j][0]-a,dy=ring[j][1]-b,len=Math.hypot(dx,dy);
           const off=k==='road'?8:k==='lane'?5:4;
           while(gap<=len&&len){
             const px=a+(gap*dx-off*dy)/len,py=b+(gap*dy+off*dx)/len;
             if(Math.floor(Math.abs(3*px+py))%3===0)add({group:'figures',k:'lamp',x:px,y:py,depth:py},[px-18,py-29,px+18,py+13]);
             gap+=90+n%53;
           }
           gap-=len;
         }
       }
     }
     add({k,path,bounds:[Math.floor(x0),Math.floor(top),Math.ceil(x1),Math.ceil(bottom)],group:home?'figures':line?'lines':'areas',depth:bottom,h,n,rings:home?rings:null},[x0-16,top-h-12,x1+18,bottom+18]);
   }
   if(!flat){
     const [x,y]=oblique([241,123],flat);
     add({group:'figures',k:'tower',x,y:y+14,depth:y+26},[x-40,y-117,x+50,y+38]);
     {
       const [u,v]=oblique([-64,225],false);
       add({group:'figures',k:'church',x:u,y:v,depth:v+130},[u-44,v-70,u+44,v+8]);
     }
   }
   for(let [a,b,r,seed] of scene.trees){
     const [x,y]=oblique([a,b],flat);
     add({group:'figures',k:'tree',x,y,r,seed,depth:y},[x-18,y-46,x+21,y+15]);
   }
   // Palms lining the approach and a small fountain in the illustrated plaza.
   for(const [a,b] of [[-90,100],[-12,120],[-108,148],[-26,169],[-131,131],[16,133],[7,170],
     ...Array.from({length:8},(_,i)=>[[39+i*6,-65-i*23],[-8+i*6,-75-i*23]]).flat()]){
     const [x,y]=oblique([a,b],flat);
     add({group:'figures',k:'palm',x,y,depth:y},[x-16,y-36,x+16,y+12]);
   }
   // Model the two walk-through arcades of the main courtyard as openings.
   for(const [a,b,dx,dy] of [[-38,101,-10,39],[56,165,56,15]]){
     const [x,y]=oblique([a,b],flat);
     add({group:'figures',k:'passage',x,y,dx,dy,depth:Infinity},[x-50,y-60,x+50,y+40]);
   }
   const [x,y]=oblique([262,41],flat);
   add({group:'figures',k:'fountain',x,y,depth:y+9},[x-22,y-36,x+22,y+15]);
   for(const bucket of objects.values())bucket.figures.sort((a,b)=>a.depth-b.depth);
 }
 function tile(i,j){
   const key=[i,j,level].join(':');
   if(cache.has(key)){const t=cache.get(key);cache.delete(key);cache.set(key,t);return t}
   const t=document.createElement('canvas'),pixels=size*level;
   t.width=t.height=pixels+4;c=t.getContext('2d',{alpha:false});
   c.fillStyle=night?'#3c5458':'#e4e8bd';c.fillRect(0,0,t.width,t.height);
   c.setTransform(level,0,0,level,2-i*pixels,2-j*pixels);
   c.lineCap=c.lineJoin='round';
   const bucket=objects.get(i+','+j);
   paint(c,bucket,i,j,t.lights=[]);
   cache.set(key,t);
   while(cache.size>75)cache.delete(cache.keys().next().value);
   return t;
 }
 return function draw(canvas,state){
   const geometryChanged=flat!==state.flat;
   const nextSeason=state.season||'spring',nextWeather=state.weather||'clear';
   const nextTime=state.daylight||(state.night?'night':'afternoon');
   if(geometryChanged||night!==state.night||season!==nextSeason||weather!==nextWeather||daylight!==nextTime){
     flat=state.flat;night=state.night;season=nextSeason;weather=nextWeather;daylight=nextTime;
     cache.clear();
     if(geometryChanged)index();
     paint=pixelPainter(night,flat,{season,daylight,weather});
   }
   state.climateLights=[];
   const {dpr,z,ox,oy}=state,ctx=canvas.getContext('2d',{alpha:false});
   const scale=z*dpr,unit=size*scale;
   level=1;
   ctx.imageSmoothingEnabled=scale<1;
   const left=ox*dpr,top=oy*dpr;
   ctx.fillStyle=night?'#3c5458':'#e4e8bd';
   ctx.fillRect(0,0,canvas.width,canvas.height);
   for(let i=Math.max(-10,Math.floor(-left/unit));i<Math.min(10,(canvas.width-left)/unit);i++)
     for(let j=Math.max(-9,Math.floor(-top/unit));j<Math.min(9,(canvas.height-top)/unit);j++){
       const t=tile(i,j),a=Math.round(i*unit+left),b=Math.round(j*unit+top);
       if(t.lights?.length)state.climateLights.push(...t.lights);
       ctx.drawImage(t,2,2,t.width-4,t.height-4,a,b,Math.round((i+1)*unit+left)-a,Math.round((j+1)*unit+top)-b);
     }
 };
}

// A fixed world grid anchors the pixels through pans and zooms. Paint the
// same parcels and paths as the smooth map, with limited-palette tile art.
function pixelPainter(night,flat,{daylight,season,weather}={}){
 const choose=(sun,moon)=>night?moon:sun;
 const summer=season==='summer',winter=season==='winter',autumn=season==='autumn',rain=weather==='rain',dusk=daylight==='dusk',lit=night||dusk;
 const grass=winter?choose('#e1edf1','#475e7d'):autumn?choose('#d4c66d','#4c5350'):summer?choose('#8bc769','#235457'):choose('#a8cd77','#295153');
 const palette=night?
 {park:'#315053',grass:'#235158',wood:'#1b3d4a',field:'#2f6664',sand:'#695468',water:'#265989',plaza:'#69607a',path:'#7e7281',lane:'#716578',road:'#544e66',creek:'#346c93'}:
 {park:'#94c369',grass:'#96c665',wood:'#68a461',field:'#83be75',sand:'#f7cf8b',water:'#51bacc',plaza:'#edcb98',path:'#f8dca3',lane:'#f9ddae',road:'#d0aa88',creek:'#5cbcc9'};
 if(summer&&!night)Object.assign(palette,{grass:'#83bf59',park:'#70b972',wood:'#489666',water:'#35bad0',field:'#72b567'});
 if(winter)Object.assign(palette,night?
   {grass:'#506989',park:'#495f79',wood:'#324d6a',field:'#41627a',road:'#515976',lane:'#7986a4',path:'#94a0c0'}:
   {grass:'#d5e9f1',park:'#cfe1ea',wood:'#96bccb',field:'#abcdde',road:'#b7acaa',lane:'#f4e4d7',path:'#fff5e8',water:'#74c0d4'});
 if(autumn)Object.assign(palette,night?{park:'#484754',grass:'#3d4b4f',wood:'#3d364e'}:
   {park:'#babc5d',grass:'#cbbb61',wood:'#9a9f4e',field:'#9bb462'});
 if(rain)Object.assign(palette,night?{path:'#697899',lane:'#485d7e',road:'#3f4968'}:
   {path:'#ded7be',lane:'#c6c5b7',road:'#938f91'});
 const brick=choose('#844e3c','#302b45');
 const stamps=new Map();
 let c,lights,left,top;
 // One owner per light, even where a figure overlaps two tile borders.
 function light(x,y,kind){
   if(x>=left&&y>=top&&x<left+256&&y<top+256)lights.push({x,y,kind});
 }
 function dot(x,y,col,w=1,h=1){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h)}
 function oval(x,y,rx,ry,col){
   for(let v=-ry;v<=ry;v++){const w=Math.round(rx*Math.sqrt(1-v*v/(ry+.38)**2));dot(x-w,y+v,col,w*2+1)}
 }
 function line(x,y,u,v,col,w=1){
   const n=Math.max(1,Math.round(Math.max(Math.abs(x-u),Math.abs(y-v))));
   for(let i=0;i<=n;i++)dot(x+(u-x)*i/n,y+(v-y)*i/n,col,w,w);
 }
 function stroke(path,color,w){c.lineWidth=w;c.strokeStyle=color;c.stroke(path)}
 function fill(path,color){c.fillStyle=color;c.fill(path,'evenodd')}
 function glow(x,y,r){
   if(!lit)return;
   const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#ffd76d80');g.addColorStop(.43,'#ffb46539');g.addColorStop(1,'#ffa95700');
   dot(x-r,y-r,g,2*r,2*r);
 }
 function foliage(t){
   const {seed,x,y}=t,r=Math.round(t.r*1.25);
   const pink=seed%15===0&&!summer, pine=seed%7===0&&!flat&&!pink;
   let colors=night?(pink?['#333250','#5b436d','#965e89','#ba7c97','#eeafa4']:['#172c43','#1b434b','#226058','#36765d','#6da671']):
     pink?['#92535a','#bf6974','#e78384','#ffaca0','#ffdec2']:
       [['#37613d','#468053','#65a351','#91bf4b','#c5df63'],['#385345','#377958','#4c9955','#75b953','#aed559'],['#465d3f','#648237','#8bac41','#b4cf50','#dbdf71'],['#315c4a','#397656','#47934f','#6bb957','#aacf64']][seed%4];
   if(summer&&!night&&seed%2===0)colors=['#25594a','#287956','#3c9952','#5cb952','#a0dc58'];
   if(autumn&&!pine&&seed%6!==0)colors=night?
     ['#30274a','#593657','#8b4158','#b85e60','#ea9570']:
     [['#773934','#a64e34','#d4722e','#f6a93f','#ffe173'],
      ['#783333','#a63b36','#db4e32','#f8773f','#ffb662'],
      ['#795436','#aa6a2d','#dc9828','#f2c046','#ffeb8a']][seed%3];
   if(winter)colors=night?
      ['#233048','#2b4359','#476783','#889cba','#c5d9ea']:
      ['#3b5b6d','#45777b','#75aca7','#c0dfed','#f9fdff'];
   const [out,low,mid,hi,glint]=colors;
   if(!flat){dot(x-1,y-r-1,choose('#704b38','#1b2538'),3,r+2);dot(x-1,y-r,choose('#bf8552','#4e4250'),1,r-1)}
   if(pine){
     for(let i=0;i<3;i++){
       let w=r-i*2+1,b=y-3-i*(r*.65+1);
       for(let dx=-w;dx<=w;dx++){
         const h=Math.round((w-Math.abs(dx))*1.5)+2;
         dot(x+dx,b-h,out,1,h+2);
         if(h>2)dot(x+dx,b-h+1,dx>0?low:mid,1,h-1);
         if((dx<0||winter)&&h>2)dot(x+dx,b-h+1,winter&&dx<=0?glint:hi,1,2);
       }
     }return
   }
   let cy=y-(flat?0:r+3),g=Math.round(r*.57);
   for(const [dx,dy,rad] of [[0,0,r],[-g,1,g],[g,1,g],[0,-g,g]]){
     oval(x+dx,cy+dy,rad+1,rad+1,out);
   }
   oval(x,cy,r,r,low);
   oval(x-g,cy+1,g,g,low);oval(x+g,cy+1,g,g,low);
   oval(x,cy-g,g,g,mid);oval(x-1,cy-1,r-1,r-1,mid);
   oval(x-g,cy,g,g-1,mid);oval(x+g,cy-1,g-1,g-1,mid);
   oval(x-g+1,cy-g,g,g,hi);oval(x+1,cy-g-1,g-1,g-1,hi);
   oval(x-g,cy+1,g-1,Math.max(1,g-2),hi);
   if(winter){oval(x,cy-g-1,g,Math.max(1,g-2),glint);oval(x-g,cy-g,g-1,1,glint)}
   for(let k=0;k<r;k++){
     const dx=(k*7+seed)%(r+1)-g-1,dy=(k*13+seed)%r-g-2;
     dot(x+dx,cy+dy,k%3?glint:hi,k%2+1,1);
     dot(x-dx,cy-dy,low,1+(k%2),1);
   }
 }
 function palm(x,y){
   if(!flat){
     dot(x-1,y-17,choose('#684635','#221f36'),3,18);
     for(let h=0;h<16;h+=3)dot(x-1,y-h-1,choose('#da975d','#756079'),2,2);
     y-=17;
   }
   for(let i=0;i<9;i++){
     const a=i*.698,dx=Math.cos(a)*12,dy=Math.sin(a)*8;
     for(let k=0;k<=10;k++){
       const u=k*.1,xx=x+u*dx,yy=y+dy*u-4*Math.sin(u*3.1416);
       const h=k<8?4:2;
       dot(xx-1,yy-1,choose('#245c44','#152c48'),2,h+1);
       dot(xx-1,yy-1,choose(i%2?'#558e41':'#71ac48','#35725d'),2,h-1);
       if(k%3)dot(xx-1,yy-2,choose('#b4d451','#65966e'),2,1);
     }
   }
   dot(x-2,y,choose('#875938','#302c46'),4,2);
 }
 function roof({path,h,n,rings,bounds}){
   const [left,top,right,bottom]=bounds;
   if(!flat){
     for(const ring of rings)for(let i=1;i<ring.length;i++){
       const [x,y]=ring[i-1],[u,v]=ring[i],dx=u-x,dy=v-y;
       if(dx>=0)continue;
       const steps=Math.ceil(-dx),bright=dy<0;
       const wall=night?(bright?'#746178':'#524860'):(bright?'#ffdf99':'#d49465');
       for(let j=0;j<=steps;j++){
         const xx=x+dx*j/steps,yy=y+dy*j/steps;
         dot(xx,yy-h,brick,1,h+1);dot(xx,yy-h+1,wall,1,h-2);
         if(j%5===0)dot(xx,yy-1,brick,1,1);
         dot(xx,yy-h+1,choose('#bb7148','#443854'),1,2);
       }
       const count=Math.floor(steps/5.7),rows=Math.max(1,Math.floor(h/6));
       for(let j=0;j<count;j++){
         const t=(j+.5)/count,xx=x+t*dx,yy=y+t*dy;
         for(let k=0;k<rows;k++){
           const wy=yy-(k+.52)*h/rows;
           const lamp=lit&&(night?(j+k+n)%4!==0:(j+k+n)%3===0);
           dot(xx-1,wy-1,brick,3,4);
           if(lamp||!night){
             dot(xx-1,wy-1,lamp?'#ffc765':'#496274',2,2);
             dot(xx-1,wy-1,lamp?'#fff5ab':'#8db2ab');
             if(night&&lamp&&(n+j*11+k*5)%13===0)light(Math.round(xx),Math.round(wy),'window');
           }
           dot(xx-1,wy+2,night?'#443752':'#fff2ba',3,1);
           if(h>=12&&k===0)dot(xx,wy-2,brick);
         }
       }
     }
   }
   c.save();c.translate(0,-h);
   const base=night?['#754b61','#70435c','#934d5c','#604060'][n%4]:
      ['#db6844','#ee8550','#d37248','#de7344','#c75c3c','#ee8b4e'][n%6];
   stroke(path,brick,2.5);fill(path,base);
   c.clip(path,'evenodd');
   const a=choose('#ffa361','#ad6571'),d=choose('#a640306b','#38263d80');
   for(let y=top;y<=bottom;y+=3){
     dot(left,y,d,right-left,1);
     for(let x=left+((y+n)%4);x<right;x+=6){
       dot(x,y+1,(x+y)%5===0?a:choose('#f89959a1','#cd72697a'),2,1);
       dot(x+3,y+2,d);
     }
   }
   c.translate(-3,-4);stroke(path,d,5);
   c.translate(6,8);stroke(path,choose('#ffc37473','#ef989455'),6);
   c.translate(-3,-4);stroke(path,choose('#ffb46c','#a66270'),1.2);
   if(winter){
     fill(path,choose('#a6bcd0','#5e759a'));
     c.translate(-2,-3);fill(path,choose('#e4eff4','#8297b2'));
     stroke(path,choose('#f7fdff','#abc5d6'),2);c.translate(2,3);
     for(let y=top;y<bottom;y+=7)dot(left+Math.abs(y*43+n)%(right-left||1),y,choose('#fff','#c5d4e5'),4);
   }
   if(right-left>19&&bottom-top>12&&n%3!==1){
     const cx=(left+right)/2,cy=(top+bottom)/2;
     dot(cx-3,cy-2,brick,7,6);dot(cx-2,cy-2,choose('#d88e58','#85536a'),5,5);
     dot(cx-3,cy-4,brick,7,4);dot(cx-2,cy-4,choose('#ffcc83','#b97270'),5,3);
     dot(cx-1,cy-3,brick,3,1);
   }
   c.restore();
 }
 function drawStamp(kind,x,y){
   if(!stamps.has(kind))stamps.set(kind,landmarkSprite(kind,night));
   const s=stamps.get(kind);c.drawImage(s,Math.round(x-s.width/2),Math.round(y-s.height));
 }
 function lamp(x,y){
   const iron=choose('#54434a','#241f3a');
   dot(x-1,y-1,iron,3,2);dot(x,y-8,iron,1,8);dot(x-2,y-11,iron,5,5);
   dot(x-1,y-10,lit?'#fff6af':'#ffdf83',3,3);dot(x-1,y-12,iron,3);dot(x,y-13,iron);
   if(lit){
     oval(x,y+1,8,3,night?'#ffd07047':'#ffe97952');
     light(x,y-9,'lamp');
   }
   glow(x,y-9,17);
 }
 return function paint(ctx,bucket,i,j,points=[]){
   c=ctx;c.imageSmoothingEnabled=false;
   const X=i*256,Y=j*256;
   left=X;top=Y;lights=points;
   let seed=((i+17)*3953+(j+31)*8171+33)>>>0;
   function rand(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
   dot(X-2,Y-2,grass,260,260);
   if(!bucket)return;
   for(const {k,path} of bucket.areas){
     if(k==='water'||k==='plaza')continue;
     fill(path,palette[k]);if(k==='field')stroke(path,choose('#dbed9c','#39836d'),2);
   }
   for(let k=0;k<1740;k++){
     const x=X+rand(256),y=Y+rand(256);
     if(winter){
       dot(x,y,k%3?choose('#f6ffff','#a7c2dc6b'):choose('#b4c9dc88','#2843676b'),1+rand(3));
     }else if(k<130){
       dot(x,y,choose('#6eaa4e','#1a3e4b'),1,2);dot(x+1,y+1,choose('#63954f','#183e46'),1,2);
       dot(x+2,y+1,choose('#d8e975','#40836c'));
     }else dot(x,y,rand(2)?choose('#b6d9648c','#55826f62'):choose('#66995148','#1535486b'),1+rand(3),1);
   }
   for(let k=0;k<28&&!winter;k++){
     const x=X+rand(256),y=Y+rand(256);
     for(let f=0;f<5;f++){
       const xx=x+rand(11),yy=y+rand(6);
       dot(xx,yy+1,choose('#617c46','#182e42'),2);
       dot(xx,yy,night?'#aaaac3':(autumn?['#e97828','#de5433','#fcd449']:['#fff8d1','#ffa189','#ffe465'])[k%3],2);
     }
   }
   for(const {path,k} of bucket.areas)if(k==='water'||k==='plaza'){
     fill(path,palette[k]);
     if(k==='water'){
       stroke(path,choose('#c5e999','#31537d'),3);c.save();c.clip(path,'evenodd');
       for(let z=0;z<590;z++)dot(X+rand(256),Y+rand(256),z%2?choose('#8eeee2','#5486b6'):choose('#389bab','#1c426e'),2+rand(7));
       c.restore();
     }
   }
   const widths={road:11,lane:6.2,path:3.45,creek:3.4};
   for(const {path,k} of bucket.lines)stroke(path,choose('#b89868','#343451'),widths[k]+1.6);
   for(const {path,k} of bucket.lines)stroke(path,palette[k],widths[k]);
   c.setLineDash([3,5]);
   for(const {path,k} of bucket.lines)stroke(path,k==='road'?choose('#fff4bf','#eea57a'):choose('#e3af7388','#574e7199'),1);
   c.setLineDash([]);
   if(rain)for(const {x,y,r} of bucket.puddles){
     oval(x,y+1,r+1,1,choose('#78818e','#29395d'));
     oval(x,y,r,1,choose('#a2cce0','#51739c'));
     dot(x-r+1,y-1,choose('#eeffff','#9bb4df'),r);
     dot(x+1,y+1,lit?'#ffd27b':'#f8ffff',3);
     light(x,y,'pool');
   }
   const shadow=rain?'#1a354935':dusk?'#6434546e':winter?choose('#48619848','#21345d6e'):choose('#2a503958','#14173982');
   const side=dusk?-1:1,long=dusk||daylight==='morning';
   for(const f of bucket.figures){
     if(f.k==='tree')oval(f.x+side*(long?7:4),f.y,Math.round(1.45*f.r),Math.max(2,Math.round(f.r*.65)),shadow);
     else if(f.k==='palm')oval(f.x+side*(long?7:3),f.y,7,3,shadow);
     else if(f.path){c.save();c.translate(side*Math.min(15,f.h*(long?.83:.58)+1),f.h*.41+1);fill(f.path,shadow);c.restore()}
   }
   for(const f of bucket.figures){
     if(f.k==='tree')foliage(f);
     else if(f.k==='palm')palm(f.x,f.y);
     else if(f.k==='house')roof(f);
     else if(f.k==='lamp'&&!flat)lamp(f.x,f.y);
     else if(['tower','church','fountain'].includes(f.k)&&!flat)drawStamp(f.k,f.x,f.y);
     else if(f.k==='passage'){
       const [u,v]=oblique([f.dx,f.dy],flat);
       line(f.x-u*.58-3,f.y-v*.58-3,f.x+u*.58-3,f.y+v*.58-3,palette.path,7);
     }
   }
 };
}

// Original campus miniatures. All silhouettes, lighting and ornament are drawn
// on a single integer grid. Keep image smoothing off on the destination canvas.
export function landmarkSprite(kind,night=false){
  const [w,h]={tower:[61,108],church:[79,64],fountain:[35,31]}[kind];
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');
  const palette=night?
    '242438 333046 56465b 795c69 9c7776 c6967f ffd799 443042 6f4057 964956 bc5d59 e9996d 192637 a26753 ffa84d fff7ab 153c42 215555 36786a 66a369 ff9065 274757 39728a 519fd0 81deec efffff 9690a0':
    '573943 844b40 a96345 c98a58 e7af69 f9d493 fff3c9 83363b af4436 db5c38 f6894b ffba65 3b3644 595369 6b94a0 a5d5c0 38543b 42734a 71a54a a0ca5d ffdb6a 426978 2d96ad 48bdd0 80e2e3 f1fff5 f4b293';
  const [ink,umber,clay,sand,gold,stone,ivory,wine,red,rust,coral,sun,deep,inner,glass,shine,soil,leaf,moss,lime,flower,sea,blue,cyan,foam,spark,rose]=palette.split(' ').map(s=>'#'+s);
  function rect(x,y,a,b,color){c.fillStyle=color;c.fillRect(x,y,a,b)}
  function px(x,y,color){rect(x,y,1,1,color)}
  function line(x,y,u,v,color){
    const n=Math.max(Math.abs(u-x),Math.abs(v-y),1);
    for(let i=0;i<=n;i++)px(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),color);
  }
  function oval(x,y,rx,ry,col){
    for(let j=-ry;j<=ry;j++){
      const r=Math.floor(rx*Math.sqrt(1-j*j/((ry+.25)**2))+.2);
      rect(x-r,y+j,2*r+1,1,col);
    }
  }
  function arch(x,y,r,height,col){
    oval(x,y+r,r,r,col);
    rect(x-r,y+r,2*r+1,height-r,col);
  }
  function windowArch(x,y,r,height,lit=true){
    arch(x,y,r+1,height+1,ivory);
    arch(x,y+1,r,height-1,umber);
    arch(x,y+2,r-1,height-2,deep);
    const light=lit?glass:inner;
    if(r>1){
      rect(x-r+2,y+r+1,r*2-2,height-r-2,light);
      rect(x-r+2,y+r+1,1,2,lit?shine:glass);
      if(r>2)rect(x,y+3,1,height-2,umber);
    }
    rect(x-r-1,y+height,r*2+3,1,sand);
  }
  function hedge(x,y,n){
    rect(x,y,n,4,ink);rect(x+1,y+1,n-2,2,clay);rect(x+1,y+1,n-2,1,coral);
    for(let i=1;i<n-1;i+=3){
      const a=x+i,b=y-1-((i*3)%4>>1);
      oval(a,b,2,2,soil);oval(a,b-1,2,1,leaf);
      rect(a-1,b-2,2,1,moss);px(a-1,b-2,lime);px(a+1,b-1,i%2?flower:rose);
    }
  }
  function cypress(x,y,n){
    rect(x-1,y-n+2,3,n-2,soil);rect(x,y-n,1,n,soil);
    for(let i=2;i<n-2;i++){
      const r=Math.min(i<7?1:2,n-2-i);
      rect(x-r,y-n+i,2*r+1,1,soil);
      rect(x-r,y-n+i,r+1,1,i%5?leaf:moss);
      if(i%3)px(x-r+1,y-n+i,moss);
    }
    px(x,y-n+2,lime);
  }
  function steps(x,y,span){
    for(let n=0;n<3;n++){
      rect(x-span-n-1,y+2*n,2*(span+n)+3,3,umber);
      rect(x-span-n,y+2*n,2*(span+n)+1,1,ivory);
      rect(x-span-n,y+2*n+1,2*(span+n)+1,1,gold);
    }
  }
  function star(x,y){
    rect(x-1,y,3,1,foam);rect(x,y-1,1,3,foam);px(x,y,spark);
  }
  if(kind==='tower'){
    // A recessed side face, quarter-round dome and stone trim.
    function strip(x,y,n,rows,face,shade,depth=10){
      rect(x,y,n,rows,face);
      for(let i=0;i<depth;i++)rect(x+n+i,y-((i+1)>>1),1,rows,shade);
    }
    function ledge(y){
      strip(12,y,27,4,umber,ink,y===19?8:10);
      strip(13,y,25,3,gold,sand,y===19?8:10);
      strip(13,y,25,1,ivory,stone,y===19?8:10);
      strip(14,y+2,23,1,sand,clay);
    }
    // Base and shadowed right edge.
    strip(5,91,40,12,ink,ink);
    strip(6,92,38,10,gold,clay);
    strip(6,98,38,4,stone,sand);
    strip(6,100,38,2,sand,clay);
    for(let j=0;j<6;j++){
      const x=6+j, span=38-2*j;
      strip(x,91-j,span,1,[wine,red,coral,rust,rust,coral][j],j%2?red:wine);
      if(j>0)for(let k=0;k<4;k++)px(x+k*4,91-j,j%2?red:coral);
    }
    cypress(7,99,18);
    strip(13,35,25,62,umber,ink);
    strip(14,36,23,61,stone,clay);
    strip(15,40,21,48,gold,sand);
    rect(16,40,17,49,stone);
    rect(15,41,1,47,ivory);rect(34,40,2,47,gold);
    for(let i=0;i<7;i++){
      const y=42+i*6;
      for(let j=0;j<3;j++){
        const x=19+j*5;
        rect(x,y,3,4,gold);rect(x,y,2,3,umber);
        rect(x+1,y+1,1,2,(i+j)%4?glass:inner);
        rect(x,y+3,3,1,ivory);
      }
      for(let j=0;j<2;j++){
        const x=39+4*j;
        rect(x,y-2*j-2,2,3,ink);rect(x+1,y-2*j-1,1,2,(i+j)%3?inner:glass);
        rect(x,y-2*j+1,2,1,gold);
      }
      rect(i%2?31:16,y+3,2,1,gold);
      px(35,y,sand);
    }
    strip(13,86,25,2,ivory,gold);
    strip(13,88,25,1,sand,clay);
    rect(14,89,23,11,stone);
    arch(25,85,6,15,gold);arch(25,86,5,14,ivory);arch(25,87,4,14,clay);
    arch(25,88,3,12,ink);arch(25,89,2,11,night?glass:inner);
    rect(23,93,5,7,umber);rect(25,89,1,11,ink);px(24,96,sun);px(26,96,sun);
    for(let j of [17,33])windowArch(j,90,2,7);
    steps(25,100,7);cypress(51,97,17);
    hedge(5,101,11);hedge(36,101,11);
    for(let j=0;j<3;j++)px(46+j*2,99-j,flower);
    // Bell gallery with deep arched openings.
    strip(13,19,25,20,umber,ink,9);
    strip(14,20,23,16,stone,sand,9);
    ledge(35);strip(14,39,23,2,sand,clay);
    for(const x of [18,25,32]){
      windowArch(x,22,3,12);
      rect(x-3,26,1,8,gold);rect(x+3,26,1,8,ivory);
      rect(x-3,26,2,1,stone);rect(x+2,26,2,1,stone);
    }
    for(let i=0;i<2;i++){
      const x=39+4*i,y=22-i*2;
      arch(x,y,1,11,umber);rect(x,y+2,1,9,night?shine:deep);
    }
    ledge(19);
    // Terracotta cupola and ribs.
    oval(30,17,18,5,wine);
    for(let j=0;j<12;j++){
      const r=Math.floor(17*Math.sqrt(1-((11-j)/11.3)**2));
      rect(30-r,6+j,2*r+1,1,wine);
      rect(30-r+1,6+j,2*r-1,1,red);
      rect(30-r+1,6+j,Math.floor(r*1.48),1,rust);
      if(j<9)rect(30-r+2,6+j,Math.max(1,r-4),1,coral);
      if(j>1)for(let t of [-.7,-.3,.23,.61]){
        const a=30+Math.round(t*r);
        px(a,6+j,t<0?rust:red);
        if(j%3)px(a-1,6+j,t<0?sun:coral);
      }
    }
    rect(14,17,28,1,coral);rect(16,18,24,1,red);rect(19,19,16,1,sun);
    rect(29,2,3,5,umber);rect(30,1,1,5,ivory);
    rect(28,5,5,2,wine);rect(28,5,4,1,sun);px(30,0,clay);
  } else if(kind==='church'){
    const x=39;
    // Twin arcades support a layered terracotta nave.
    rect(2,32,75,24,umber);rect(3,33,73,22,stone);
    rect(4,38,71,4,gold);rect(2,54,75,3,clay);
    for(let i=0;i<10;i++){
      rect(10-i,27+i,59+2*i,1,i===0||i===9?wine:i%3===0?red:rust);
      if(i&&i<9)for(let j=12;j<69;j+=4)px(j,27+i,i%3?coral:rust);
    }
    rect(2,37,75,1,sun);rect(3,38,73,1,clay);
    for(const a of [8,17,61,70]){
      windowArch(a,40,4,13,night);
      rect(a-4,46,2,8,ivory);rect(a+3,46,2,8,gold);
      rect(a-4,44,2,2,stone);rect(a+3,44,2,2,stone);
    }
    for(const a of [4,74])cypress(a,57,19);
    hedge(4,55,17);hedge(57,55,17);
    rect(20,22,39,36,umber);rect(21,22,37,35,gold);
    rect(22,24,35,32,stone);
    // Gable, outline and inset mosaic.
    for(let i=0;i<23;i++){
      const y=6+i,r=Math.floor(i*.96);
      rect(x-r,y,2*r+1,1,ink);
      if(i>1)rect(x-r+1,y,2*r-1,1,red);
      if(i>5)rect(x-r+4,y,2*r-7,1,coral);
      if(i>8)rect(x-r+7,y,2*r-13,1,stone);
    }
    for(let i=0;i<=23;i++){
      const y=8+Math.floor(i*.78);
      for(const s of [-1,1]){
        const a=x+s*i;
        rect(a,y-2,1,8,wine);rect(a,y-1,1,5,rust);rect(a,y,1,2,coral);
        if(i%3===0)px(a,y+2,red);
        rect(a,y+5,1,2,ivory);
      }
    }
    rect(x-1,0,3,8,umber);rect(x-4,2,9,3,umber);
    rect(x,0,1,7,ivory);rect(x-3,3,7,1,ivory);
    oval(x,25,7,7,clay);oval(x,25,6,6,ivory);oval(x,25,5,5,deep);
    for(const [a,b] of [[3,0],[2,2],[0,3],[-2,2],[-3,0],[-2,-2],[0,-3],[2,-2]]){
      oval(x+a,25+b,1,1,a*b?glass:coral);
      px(x+a,25+b,a*b?shine:sun);
    }
    oval(x,25,1,1,ivory);px(x,25,sun);
    for(const a of [26,52]){
      windowArch(a,26,2,7,true);
      rect(a-2,35,5,1,sand);rect(a-1,33,3,1,ivory);
    }
    rect(18,35,43,4,clay);rect(18,35,43,1,ivory);rect(19,36,41,1,gold);
    for(const a of [27,39,51]){
      const y=a===39?36:39;
      arch(a,y,6,57-y,gold);arch(a,y+1,5,56-y,ivory);
      arch(a,y+2,4,55-y,clay);arch(a,y+3,3,54-y,deep);
      arch(a,y+4,2,53-y,glass);rect(a-2,y+6,5,1,umber);
      rect(a-2,48,5,9,wine);rect(a+1,49,1,6,red);rect(a-2,49,1,6,red);
      rect(a,y+4,1,53-y,ink);px(a-1,52,flower);px(a+1,52,flower);
    }
    for(const a of [21,33,45,57]){
      rect(a-1,45,3,12,gold);rect(a-1,45,1,11,ivory);
      rect(a-2,44,5,1,sand);rect(a-2,43,5,1,ivory);
      rect(a-2,55,5,2,stone);rect(a-2,56,5,1,sand);
    }
    steps(x,57,17);
    hedge(9,57,8);hedge(61,57,8);
  } else if(kind==='fountain'){
    oval(17,22,17,8,umber);oval(17,21,17,8,sand);
    oval(17,20,17,8,ivory);oval(17,20,16,7,gold);
    oval(17,20,15,6,sea);oval(17,20,14,5,blue);
    oval(17,21,13,4,cyan);oval(17,21,9,3,foam);oval(17,21,8,2,blue);
    for(const [x,y] of [[3,24],[9,27],[16,28],[24,27],[30,25]])rect(x,y,1,2,clay);
    oval(17,21,4,2,sea);oval(17,20,4,2,ivory);rect(15,14,5,7,sand);rect(16,14,2,7,ivory);
    oval(17,14,6,3,umber);oval(17,13,8,3,gold);
    oval(17,12,8,3,ivory);oval(17,12,7,2,blue);oval(17,12,5,1,foam);
    for(const s of [-1,1]){
      for(let i=0;i<8;i++){
        const y=3+Math.round(.39*(i-4)**2);
        px(17+s*i,y,cyan);px(17+s*i,y+1,foam);
      }
      line(17+6*s,13,17+8*s,20,cyan);
      line(17+5*s,14,17+7*s,20,foam);
      px(17+9*s,11,foam);px(17+4*s,17,spark);
    }
    rect(16,2,3,10,cyan);rect(16,4,1,8,spark);
    star(16,2);star(24,5);star(6,20);
    rect(23,22,3,1,spark);rect(11,23,3,1,spark);
  }
  return canvas;
}
