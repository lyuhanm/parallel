// An original 44×44 character set, painted on an integer grid. Coordinates
// are relative to the centre of the head. The ground line is at row 42.
// Cache only the directions and poses in use, and let unused profiles expire.
const campusPixels=(()=>{
 const families=new WeakMap(),N=44;
 const rgb=hex=>parseInt(hex.slice(1),16);
 function mix(a,b,v){
   let x=0;
   for(const k of [0,8,16])x|=Math.round(((a>>k)&255)*(1-v)+((b>>k)&255)*v)<<k;
   return x;
 }
 const ink=0x302033,white=0xfff8df;
 const bright=c=>(c>>16)*.30+((c>>8)&255)*.58+(c&255)*.12;
 function ramp(hex,strength=1){
   const c=rgb(hex),l=bright(c);
   const lo=mix(c,0x251732,.47+.12*l/255);
   return [mix(c,0x23192f,.8),lo,mix(c,lo,.40),c,
     mix(c,0xffdaac,.24*strength),mix(c,0xfff0c9,.49*strength)];
 }
 function palette(p){
   const hair=ramp(p.hair,.92),skin=ramp(p.skin),shirt=ramp(p.shirt,1.08),pants=ramp(p.pants);
   if(bright(hair[3])<59){
     hair[3]=mix(hair[3],0x98707c,.20);
     hair[2]=mix(hair[2],0x633956,.16);
     hair[4]=mix(hair[3],0xf6c69d,.22);
   }
   skin[1]=mix(skin[3],0x80283c,.53);
   skin[2]=mix(skin[3],0xb54d46,.33);
   skin[4]=mix(skin[3],0xfff3db,.26);
   skin[5]=mix(skin[3],0xfff1d6,.54);
   const iris=rgb(p.eyes),blush=mix(skin[3],0xfb645e,.48);
   const liner=mix(hair[3],0x35202b,.68);
   const shoes=ramp(p.shoes||'#e3b685');
   return {hair,skin,shirt,pants,shoes,iris,blush,liner};
 }
 function draw(p,colors,dir,step,walking,lift,blink,breathe,activity,mirrored){
   const {hair:h,skin:s,shirt:c,pants:j,shoes:b,iris,blush,liner}=colors;
   const {top='sweater',bottom='trousers',shoeStyle='sneakers'}=p;
   const hoodie=top==='hoodie',jacket=top==='jacket',shirt=top==='shirt';
   const dressed=p.top||p.bottom||p.shoeStyle||p.shoes;
   const brass=0xffbc58;
   const side=dir===2,rear=dir>=3,angle=dir===1||dir===3,back=dir===4;
   const adorn=p.adorn||{};
   const style=p.style,is=(...keys)=>keys.includes(style);
   const cloth=(side?4:5)+Math.sign(adorn.build||0);
   // The back and mirrored directions reverse the visible parting.
   const part=Math.sign(adorn.part||0)*(mirrored!==rear?-1:1);
   const spacing=Math.sign(adorn.spacing||0);
   // Action layers have extra headroom for umbrellas and space at both
   // sides for props. The actor still works on the original 44 × 44 grid.
   const width=activity?96:N,height=activity?72:N;
   const cx=activity?47:21,dy=activity?20:0;
   const a=new Uint32Array(width*height);
   const round=Math.round;
   function dot(x,y,col){
     x=round(x)+cx;y=round(y)+dy;
     if(x>=0&&x<width&&y>=0&&y<height)a[y*width+x]=col||1;
   }
   function box(x,y,w,d,col){
     x=round(x)+cx;y=round(y)+dy;
     for(let i=Math.max(y,0);i<Math.min(y+d,height);i++)
       a.fill(col||1,i*width+Math.max(0,x),i*width+Math.min(width,x+w));
   }
   function oval(x,y,rx,ry,col){
     for(let v=-ry;v<=ry;v++){
       const r=Math.floor((rx+.42)*Math.sqrt(1-(v/(ry+.4))**2));
       box(x-r,y+v,r*2+1,1,col);
     }
   }
   function stroke(x,y,u,v,r,col){
     const n=Math.max(1,Math.abs(u-x),Math.abs(v-y));
     for(let i=0;i<=n;i++){
       const t=i/n,X=x+(u-x)*t,Y=y+(v-y)*t;
       if(r)oval(round(X),round(Y),r,r,col);else dot(X,Y,col);
     }
   }
   // Two passing poses, two contacts and four in-betweens. The planted
   // ankle stays down while the trailing foot rolls up under the body.
   const stride=activity?.stride??(walking?[0,3,5,3,0,-3,-5,-3][step]:0);
   const bob=walking?[0,-1,0,0,0,-1,0,0][step]:breathe;
   const sway=walking?[0,1,1,1,0,-1,-1,-1][step]:activity?.sway||0;
   const swing=side?stride:angle?round(.72*stride):0;
   const up=walking?[3,2,0,0,0,0,0,1][step]:0;
   const down=walking?[0,0,0,1,3,2,0,0][step]:0;
   const cap=(walking?bob:0)+(activity?.height||0);
   const y=cap+(walking?0:breathe), mid=side?0:angle?2:3;
   const headX=(side?1:angle?0:walking?sway:0)+(activity?.lean||0);
   const X=x=>x+headX,Y=v=>v+y+(activity?.nod||0);
   const lock=(x,v,w,d,t)=>oval(X(x),Y(v),w,d,h[t]);
   const streak=(x,v,w,t)=>box(X(x),Y(v),w,1,h[t]);
   const curl=(x,v,r,t=3)=>{
     lock(x,v,r,r,1);lock(x,v-1,r,r-1,t);
     streak(x-1,v-r,2,t+1);streak(x-r+1,v-r+1,1,t+2);
   };
   const waves=is('waves','curls','coils','locs'),long=is('straight','waves','curls','half_up','locs');
   const bobbed=is('lob','bob');
   const tails=is('twin_tails','twin_braids'),braided=is('braid','twin_braids');
   function plait(x,v,len,dir){
     for(let i=len-1;i>=0;i--){
       const a=x+dir*(i%2)+round(i*sway/4),b=v+i*2;
       lock(a,b,2,2,0);lock(a,b,1,1,2+i%2);streak(a-1,b-1,2,4);
     }
     const end=x+round(len*sway/4);
     box(X(end)-1,Y(v+2*len-1),3,2,c[4]);
     lock(end,v+2*len+2,1,1,2);
   }
   function pony(x,v,dir){
     const high=style==='high_pony';
     const curve=side||angle?dir*3:dir;
     for(let i=5;i>=0;i--){
       const a=x+round(curve*Math.sin((i+1)*.42)+sway*i/4);
       const b=v+2*i-(high?2:0),r=i===5?2:3;
       lock(a,b,r,r,1);lock(a-1,b-1,r-1,r-1,3);streak(a-1,b-r,2,4);
     }
     box(X(x-2),Y(v-2),4,2,c[4]);
   }
   function looseHair(front){
     const drift=side?-3:angle?-1:0;
     if(!front&&(long||bobbed)){
       const end=style==='bob'?23:style==='lob'?26:30;
       lock(drift,19,10,7,1);
       for(let i=-9;i<=9;i+=3){
         const xx=i+drift+round(sway*.7);
         const bottom=end-(i===9||i===-9?2:0)+(i%2);
         stroke(X(i+drift),Y(18),X(xx),Y(bottom-1),2,h[1]);
         stroke(X(i+drift),Y(18),X(xx),Y(bottom-1),1,h[2]);
         if(waves)curl(xx,bottom-2,2,2);
       }
     }
     if(tails){
       for(const k of [-1,1]){
         if((side||angle)&&front!==(k===-1))continue;
         if(!side&&!angle&&front!==rear)continue;
         const a=side?(k<0?-7:-9):angle?(k<0?-9:6):10*k;
         if(braided)plait(a,18,5,k);
         else pony(a,16,k);
       }
     }else if(is('high_pony','low_pony','braid','half_up')&&front===rear){
       const a=side?-10:angle?-8:0;
       if(braided&&(side||rear))plait(a,19,6,-1);else if(braided)return;
       else pony(a,style==='high_pony'?10:style==='half_up'?16:19,-1);
       if(!front&&!side&&!angle&&style==='high_pony'){
         lock(-3,9,5,5,2);lock(-4,7,3,3,3);streak(-5,5,3,4);
         lock(-8,11,4,4,2);lock(-10,14,3,3,2);
         streak(-10,9,2,4);streak(-12,13,2,3);
       }
       if(!front&&style==='low_pony'&&!side&&!angle)pony(-7,19,-1);
     }
   }
   const layer=activity?.paint({p,colors,dir,step,side,rear,angle,back,
     y,cap,ink,white,cloth,stroke,box,oval,dot,shoe,mix});
   layer?.behind?.();
   looseHair(false);
   // The ankle, shoe collar and toe all travel with the contact point.
   // Keep the original two-row cream shoes for legacy campus profiles.
   function shoe(f,z,k){
     const toe=side||angle?1:0;
     if(shoeStyle==='sneakers'&&!p.shoes){
       box(f-1,z-2,3,1,0xe8c49a);
       box(f-2+toe,z-1,5,2,ink);
       box(f-2,z-1,4+toe,1,rear?0xb78767:0xe3a56a);
       box(f-1,z-1,3+toe,1,rear?0xe4c19e:white);
       box(f-1+toe,z,3,1,0xe9cbaa);
       return;
     }
     const flat=shoeStyle==='flats',boot=shoeStyle==='boots';
     const stud=f+(side||angle?-1:k);
     box(f-2,z-1,5+toe,2,ink);
     if(boot){
       box(f-2,z-3,5,2,ink);
       box(f-1,z-3,3,2,b[2]);box(f-1,z-3,2,1,b[4]);
       dot(f,z-2,b[3]);dot(stud,z-3,brass);
     }else if(flat){
       box(f-1,z-2,3,1,white);dot(stud,z-2,brass);
     }else{
       box(f-1,z-2,3,1,b[2]);dot(f+toe,z-2,rear?b[4]:white);
     }
     box(f-1,z-1,3+toe,1,b[3]);
     dot(f-1,z-1,b[4]);
     box(f-1,z,3+toe,1,boot?0x574048:flat?0x715044:rear?0xe9cbaa:white);
   }
   function leg(k){
     const far=k>0,base=side?(walking?0:-k):k*mid;
     const raised=k>0?up:down;
     // Bend the raised ankle back in profile so the high boot clears
     // the planted leg and its cuff during the two passing poses.
     const f=base+k*swing-(dressed&&side?round(raised/2):0);
     const z=41-raised-(activity?.air||0)-(walking&&!side&&k*stride*(rear?-1:1)<0?1:0);
     const l=side?0:base;
     stroke(l,33+cap,f,z-2,2,ink);
     if(bottom==='shorts'||bottom==='skirt'){
       stroke(l,33+cap,f,z-2,1,s[far&&side?2:3]);
       stroke(l-1,33+cap,f-1,z-3,0,s[far&&side?3:4]);
       if(bottom==='shorts'){
         const cuff=l+round((f-l)*.45),v=35+cap-(raised>1?1:0);
         stroke(l,33+cap,cuff,v,1,j[1]);
         box(cuff-2,v-1,5,3,j[1]);box(cuff-2,v-1,4,1,j[far&&side?2:3]);
         box(cuff-2,v,4,1,j[4]);
       }
     }else{
       stroke(l,33+cap,f,z-2,1,j[far&&side?1:dressed?3:2]);
       stroke(l-1,33+cap,f-1,z-3,0,j[far&&side?2:4]);
       box(f-1,z-3,3,1,j[1]);
     }
     shoe(f,z,k);
   }
   if(layer?.legs)layer.legs();
   else {leg(1);leg(-1)}
   // A continuous flared hem rides above both knees. The pleats fan out
   // on contact and trail the hips by a frame on the passing poses.
   if(bottom==='skirt'){
     const drift=walking?[0,0,1,1,0,0,-1,-1][step]:0;
     for(let row=0;row<5;row++){
       const w=cloth-1+Math.floor((row+1)/2)+(row>=3&&Math.abs(swing)>=3?1:0);
       const x=round(drift*row/4),v=32+cap+row+(layer?.hem||0);
       box(x-w,v,2*w+1,1,j[1]);
       box(x-w+1,v,2*w-2,1,j[3]);
       for(const k of [-1,0,1]){
         const fold=x+round(k*w*.6);
         dot(fold,v,j[2]);dot(fold+1,v,j[4]);
       }
       if(row===4){
         box(x-w,v+1,w*2+1,1,ink);
         box(x-w+1,v,w*2-1,1,j[2]);
         for(let i=x-w+2;i<x+w;i+=3)box(i,v,2,1,j[4]);
       }
     }
   }
   function arm(k){
     const wave=k<0&&lift>0;
     const ax=side?0:k*cloth,ay=27+y;
     const along=walking&&!side&&!angle&&k*stride*(rear?-1:1)>0;
     let ex=wave?-10:ax-round(k*swing/2)+(!side?k:0);
     let ey=wave?(lift===1?30:28):ay+3;
     let wx=wave?[-7,-13,-14,-16,-13][lift]:ax-k*swing+(side?0:along?-k:2*k);
     let wy=wave?[33,29,25,22,21][lift]+y:ay+6-(along?3:walking?round(Math.abs(stride)/5):0);
     const target=layer?.arm?.(k,wave,ax,ay);
     if(target)[ex,ey,wx,wy]=target;
     stroke(ax,ay,ex,ey,2,c[0]);stroke(ex,ey,wx,wy,2,c[0]);
     stroke(ax,ay,ex,ey,1,c[2]);stroke(ex,ey,wx,wy,1,c[2]);
     stroke(ax-1,ay,ex-1,ey,0,c[4]);stroke(ex-1,ey,wx-1,wy,0,c[3]);
     if(hoodie){
       // Extra fabric bunches around the elbow.
       oval(ex,ey,2,2,c[1]);oval(ex,ey-1,2,1,c[3]);
       box(ex-2,ey-1,2,1,c[4]);box(ex-1,ey+1,2,1,c[2]);
     }else if(jacket){
       stroke(ax,ay,ex,ey,0,c[3]);
       stroke(ax-1,ay,ex-1,ey,0,c[5]);
     }else if(shirt){
       stroke(ax,ay,ex,ey,0,c[3]);stroke(ex,ey,wx,wy,0,c[3]);
     }
     if(wave){
       oval(wx,wy-1,2,2,s[1]);oval(wx,wy-1,2,1,s[3]);
       box(wx-1,wy-3,3,3,s[4]);dot(wx,wy-4,s[3]);dot(wx+2,wy-2,s[3]);
     }else{
       box(wx-1,wy,3,2,s[2]);box(wx-1,wy,2,1,s[4]);
     }
     const cuff=wy+(wave?1:-1);
     box(wx-1,cuff,3,1,hoodie?c[1]:jacket?c[0]:c[4]);
     if(shirt)dot(wx+1,cuff,white);
     if(jacket)dot(wx,cuff,brass);
     if(hoodie)dot(wx-1,cuff,c[3]);
   }
   const nearRight=layer?.rightInFront??(walking&&!side&&!angle&&stride*(rear?-1:1)>0);
   if(!nearRight)arm(1);
   const w=cloth+(hoodie||jacket?1:0);
   box(-w,26+y,w*2+1,8,c[0]);
   box(-w,27+y,w*2+1,5,c[1]);box(1-w,25+y,w*2-1,8,c[2]);
   box(1-w,26+y,w*2-3,6,c[3]);box(1-w,27+y,1,4,c[4]);
   box(1-w,32+y,2*w-1,1,c[1]);box(1-w,33+y,2*w-1,1,c[2]);
   for(let i=2-w;i<w-1;i+=2)dot(i,33+y,c[3]);
   if(!side&&!rear&&top==='sweater'&&adorn.flower){
     const d=angle?3:2;
     box(d,28+y,1,3,white);box(d-1,29+y,3,1,white);dot(d,29+y,0xf5b24f);
     box(1-w,26+y,3,1,c[5]);
   }
   const collar=side||angle?1:0;
   oval(collar,25+y,3,2,c[1]);oval(collar,24+y,3,2,c[4]);
   box(collar-2,24+y,5,2,s[2]);box(collar-1,26+y,3,1,s[2]);
   // The placket turns towards the silhouette in profile. On rear
   // views the corresponding seam turns away with the shoulders.
   const front=side?w-1:angle?2:0,spine=angle||side?-2:0;
   if(hoodie){
     const roll=rear?spine:side?-3:0;
     if(rear||side){
       oval(roll,26+y,4,3,c[0]);oval(roll,26+y,4,2,c[2]);
       box(roll-2,25+y,5,2,c[1]);box(roll-2,28+y,4,1,c[3]);
       box(roll-3,27+y,2,1,c[4]);dot(roll,29+y,c[1]);
     }else{
       oval(-4,26+y,2,1,c[2]);box(-5,25+y,3,1,c[4]);
       box(front-3,26+y,6,1,c[1]);
       for(const k of [-1,1]){
         const x=front+k*2;
         box(x,27+y,1,3,white);dot(x,29+y,brass);
       }
     }
     if(!rear){
       const x=side?2:front;
       box(x-2,30+y,5,1,c[4]);box(x-3,31+y,7,2,c[1]);
       box(x-2,31+y,5,2,c[3]);box(x-2,32+y,4,1,c[2]);
     }
   }else if(shirt){
     // Button-down, folded collar, chest pocket and a curved shirttail.
     box(1-w,31+y,2*w-1,2,c[3]);box(2-w,33+y,2*w-3,1,c[2]);
     if(rear){
       box(1-w,27+y,2*w-1,1,c[2]);
       box(spine-2,25+y,5,2,c[4]);box(spine,28+y,1,4,c[4]);
     }else{
       box(front-1,27+y,1,6,c[2]);
       for(let v=28;v<=32;v+=2)dot(front,v+y,white);
       for(const k of side?[-1]:[-1,1]){
         box(front+k*2-1,26+y,3,1,c[5]);
         dot(front+k*2,27+y,c[5]);dot(front+k,27+y,c[4]);
       }
       const x=front+(angle||side?-3:3);
       box(x-1,29+y,3,2,c[2]);dot(x,31+y,c[2]);box(x-1,29+y,3,1,c[4]);
     }
   }else if(jacket){
     box(1-w,32+y,2*w-1,2,c[1]);box(1-w,32+y,2*w-1,1,c[2]);
     if(rear){
       box(1-w,28+y,2*w-1,1,c[2]);box(1-w,27+y,2*w-1,1,c[4]);
       box(spine-2,25+y,5,2,c[1]);box(spine-2,26+y,5,1,c[4]);
     }else{
       // Open shell over a cream tee, with raised lapels and a brass zip.
       box(front-1,27+y,side?2:3,7,white);
       box(front-1,33+y,side?2:3,1,0xe8c4a0);
       for(const k of side?[-1]:[-1,1]){
         const x=front+k*2;
         box(x,27+y,1,7,c[0]);box(x-1,26+y,3,1,c[5]);
         dot(x+k,27+y,c[4]);dot(x+k,30+y,c[1]);dot(x+2*k,31+y,c[1]);
       }
       dot(front-2,30+y,brass);dot(front-2,31+y,0xe08c44);
     }
   }
   if(nearRight)arm(1);
   if(!lift)arm(-1);

   function bun(x,v,r){
     lock(x,v,r,r,1);lock(x-1,v-1,r-1,r-1,3);
     streak(x-1,v-r+1,3,4);streak(x-2,v-r+2,1,5);
     streak(x,v+1,2,2);
   }

   function spectacles(eyes,v){
     const tinted=adorn.glasses==='tinted',square=adorn.glasses==='square';
     const frame=tinted?0x282031:square?0x655046:0x91644a;
     if(side)box(X(0),Y(v-2),5,1,frame);
     else box(X(eyes[0]+2),Y(v-1),eyes[1]-eyes[0]-3,1,frame);
     for(const xx of eyes){
       const x=X(xx),y=Y(v);
       const r=square?3:2;
       box(x-r,y-3,2*r+1,1,frame);box(x-r,y+2,2*r+1,1,frame);
       box(x-3,y-2,1,4,frame);box(x+3,y-2,1,4,frame);
       if(tinted){
         box(x-2,y-2,5,4,0x453c56);box(x-2,y-2,5,2,0x595674);
         box(x-1,y-2,2,1,0xafaabe);dot(x-2,y-1,0xafaabe);
       }else dot(x-2,y-2,0xfff0cc);
     }
   }
   function catHead(){
     const cream=0xfffbf1,tuft=0xf4eadf,shadow=0xd9cbd0;
     const fur=(x,y,w,d,col)=>oval(X(x),Y(y),w,d,col);
     // Paired ear tips turn edge-on in profile. The ear backs stay cream.
     for(const k of [1,-1]){
       const x=side?(k>0?5:-3):angle?(k>0?8:-5):k*8;
       for(let i=0;i<9;i++){
         const u=x-k*Math.floor(i/4),r=Math.floor((i+1)*(side ? .37 : .5));
         box(X(u-r),Y(i+3),2*r+1,1,k>0?tuft:cream);
         if(!rear&&i>1&&i<8&&(!side||k<0))
           box(X(u-r+1),Y(i+3),2*r-1,1,i<5?0xe5959c:0xf4bab0);
       }
     }
     fur(0,16,11,9,shadow);fur(0,15,11,9,tuft);
     fur(-1,15,10,8,cream);
     for(const k of [-1,1]){
       if(side&&k===1)continue;
       for(const [r,v] of [[11,15],[12,18],[10,21],[7,23]]){
         box(X(k*r-(k<0?1:3)),Y(v),5,1,shadow);
         box(X(k*r-2),Y(v-1),5,1,k>0?tuft:cream);
         fur(8*k,v-2,3,1,k>0?tuft:cream);
       }
     }
     const mark=part*(side?1:3)+(side?4:angle?2:0);
     fur(mark,9,3,2,mix(tuft,shadow,.52));
     dot(X(mark-1),Y(12),tuft);dot(X(mark+2),Y(11),shadow);
     box(X(mark-2),Y(6),3,1,cream);dot(X(mark-2),Y(5),cream);
     if(side)box(X(-4),Y(6),2,3,0xe9a0a2);
     if(rear)return;
     const muzzle=side?10:angle?4:0;
     const eyes=side?[7]:angle?[0,7]:[-4-spacing,4+spacing];
     fur(muzzle,19,side?2:4,2,cream);
     for(const xx of eyes){
       const x=X(xx),v=Y(16);
       if(blink||activity?.emotion==='laugh'||activity?.reading){
         box(x-1,v,3,1,ink);dot(x+1,v+1,ink);
       }else{
         const edge=mix(iris,ink,.66);
         box(x-1,v-1,3,2,edge);box(x,v,2,2,edge);
         dot(x-1,v-1,0xffffff);dot(x+1,v-1,mix(edge,tuft,.29));
         dot(x-1,v+1,mix(edge,tuft,.51));dot(x,v+1,mix(iris,0xa77953,.46));
       }
       const d=xx<=0||side?-1:1;
       box(x+2*d-1,v+2,3,1,0xf9cec5);
       if(!angle||d<0){
         box(x+4*d-1,v+3,4,1,0xc5acaa);box(x+5*d-1,v+5,3,1,0xc5acaa);
       }
     }
     box(X(muzzle-1),Y(18),3,1,0xe68d91);dot(X(muzzle),Y(19),0xb3636b);
     dot(X(muzzle),Y(20),0xae7067);
     for(const k of side?[-1]:[-1,1]){
       dot(X(muzzle+k),Y(21),0x875558);dot(X(muzzle+2*k),Y(20),0xb08073);
     }
     if(activity?.speaking||lift>1)box(X(muzzle-1),Y(21),2,1,0xe28789);
     if(p.glasses===true)spectacles(eyes,16);
   }
   if(style==='double_buns'){bun(side?4:8,8,4);bun(side?-7:-8,8,4)}
   if(style==='coils')lock(0,12,10,8,2);
   // Ears, warm half-tone around the jaw and one clipped highlight.
   const faceX=side?2:angle?1:0;
   const skin=(x,v,w,d,t)=>oval(X(x),Y(v),w,d,s[t]);
   if(style==='cat')catHead();
   else humanFace();
   function humanFace(){
     const shape=Math.sign(adorn.face||0),ears=side?[]:angle?[-8]:[-9,9];
     for(const x of ears){skin(x,19,1,2,1);skin(x,18,1,1,3);dot(X(x),Y(19),blush)}
     const cheekWidth=(side?8:9)+shape;
     skin(faceX,16,cheekWidth,9,1);skin(faceX,16,cheekWidth,8,2);
     skin(faceX,15,8+shape,8,3);skin(faceX,19,7+shape,4,3);
     if(!rear){
       skin(faceX-2,14,5,4,4);
       box(X(faceX-5),Y(15),9,5,s[3]);
       if(side){const n=adorn.nose?1:0;box(X(10),Y(18),2+n,2,s[2]);dot(X(11+n),Y(18),s[4])}
       const eyes=side?[7]:angle?[-spacing,7]:[-4-spacing,4+spacing];
       const emotion=activity?.emotion;
       const joy=emotion==='laugh',surprise=emotion==='wow',shy=emotion==='shy',thought=emotion==='think';
       for(const xx of eyes){
         const x=X(xx),v=Y(17);
         box(x-1,v-(surprise||thought&&xx>0?3:2),3,1,mix(liner,s[3],.24));
         if(joy){
           dot(x-1,v+1,liner);dot(x,v,liner);dot(x+1,v+1,liner);
         }else if(activity?.reading){
           box(x-1,v+1,3,1,liner);box(x,v+2,2,1,mix(iris,0x24162a,.55));
           dot(x-1,v+2,s[5]);
         }else if(shy){
           box(x-1,v+1,3,1,liner);dot(x,v+2,liner);
         }else if(blink){box(x-1,v+1,3,1,liner);dot(x,v,liner)}
         else{
           const shadow=mix(iris,0x24162a,.55);
           box(x-1,v,3,1,liner);box(x-1,v+1,1,2,s[5]);box(x,v,2,3,shadow);
           dot(x,v,0xfffdf0);dot(x+1,v+2,mix(iris,0xf89f5b,.29));
         }
         if(!blink&&!joy&&!shy&&!activity?.reading&&adorn.eyes>0){dot(x-1,v+1,iris);if(adorn.eyes>1)dot(x-1,v+2,liner)}
         if(!blink&&adorn.eyes<0)box(x,v+2,2,1,s[3]);
         const cheek=x+(xx<=0||side?-2:1);
         box(cheek-1,v+3,3,1,blush);
         if(shy||joy)box(cheek-1,v+4,3,1,mix(blush,0xff6357,.4));
         if(surprise)dot(x-1,v+1,mix(iris,0x24162a,.55));
         if(p.freckles){dot(cheek,v+3,s[1]);dot(cheek-2,v+4,s[1])}
       }
       const mouth=X(side?9:angle?4:0);
       if(p.beard){
         const beard=mix(h[2],s[2],.28);
         oval(mouth-(side?3:1),Y(22),side?3:4,2,beard);
         box(mouth-2,Y(21),4,2,s[2]);
         if(!side)box(mouth-1,Y(23),2,1,h[3]);
       }
       const lip=mix(0x872f3b,ink,.39);
       if(!side){
         const r=adorn.mouth>0?2:1;
         box(mouth-r,Y(21),2*r+1,lift>1?2:1,lip);
         if(!lift&&(adorn.mouth??0)>=0){dot(mouth-r-1,Y(20),s[1]);dot(mouth+r+1,Y(20),s[1])}
       }
       else box(mouth-1,Y(21),2,1,lip);
       if(lift>1)dot(mouth,Y(22),0xfa8b68);
       if(!side){dot(mouth+1,Y(19),s[2]);dot(mouth-1,Y(20),s[4]);if(adorn.nose)dot(mouth,Y(19),s[2])}
       if(joy&&activity?.action==='chat'&&!activity.speaking){
         box(mouth-1,Y(21),3,1,lip);dot(mouth,Y(22),lip);
       }else if(joy||activity?.speaking){
         const r=side?1:joy?2:1;
         box(mouth-r,Y(21),r*2+1,2,lip);
         box(mouth-r+1,Y(22),2*r-1,1,0xff937d);
         if(joy)box(mouth-r+1,Y(21),r*2-1,1,white);
       }else if(surprise){
         box(mouth-1,Y(20),3,3,lip);
         dot(mouth,Y(22),0xff9f87);
       }else if(shy||thought){
         box(mouth-2,Y(20),side?2:5,2,s[3]);
         box(mouth-1,Y(21),2,1,lip);
       }
       if(p.glasses===true)spectacles(eyes,18);
     }
   }

   // Individual fringe lengths measured from the crown. Rotate the hair
   // line with the eyes, exposing a temple at three-quarter and profile.
   if(!is('bald','cat')){
     const crew=is('buzz','fade','mohawk'),tall=style==='mohawk';
     const straightBangs=long&&['full','straight'].includes(adorn.fringe);
     const fringe=straightBangs||style==='fringe'||style==='bob';
     const parted=style==='parted',quiff=style==='quiff',swept=quiff||style==='sweep';
     const split=!straightBangs&&(parted||swept||is('straight','waves','low_pony','high_pony'));
     const dir=part||(mirrored!==rear?-1:1);
     const seam=(swept?part*4:part*3)+(side?6:angle?3:0);
     const radius=crew?9:10;
     const centre=side?-1:0;
     const tips=fringe?[19,18,14,14,14,14,13,14,14,14,14,14,13,14,13,14,14,17,19]:
       style==='pixie'?[18,16,15,14,15,14,13,13,12,11,12,13,12,13,14,14,16,17,18]:
       crew||style==='slick'?[17,15,13,12,11,11,11,11,11,11,11,11,11,11,11,12,13,15,17]:
       long||bobbed||tails?[20,18,16,14,14,13,13,12,11,12,12,13,13,14,14,15,16,18,20]:
       [17,16,13,14,14,13,14,14,13,13,12,13,13,13,12,13,14,16,18];
     for(let i=-radius;i<=radius;i++){
       const dx=i+centre;
       const edge=Math.abs(i);
       const q=Math.sqrt(1-(edge/(radius+.2))**2);
       const offset=i-seam;
       // A rising quiff exposes the forehead. A sweep hangs over one
       // temple, while the two banks of a parted fringe curve outwards.
       const ridge=quiff?3.2:parted?1.65:swept?1.25:0;
       const lift=ridge*q*(swept?(dir*offset<0?1:0):1);
       const notch=split&&Math.abs(offset)<2?1:0;
       const top=round(15-(crew?8:9.6)*q-lift+notch);
       const key=i-(side?6:angle?4:0);
       let end=tips[Math.max(0,Math.min(18,key+9))];
       if(split&&!rear&&Math.abs(key)<=7){
         const distance=Math.abs(offset);
         if(swept)end=dir*offset>=0?10+round(distance*.63):
           quiff?9+round(distance*.26):10+Math.min(4,round(distance*.65));
         else end=(parted?10:11)+Math.min(4,round(distance*.69));
         if(parted&&adorn.narrowPart)end=Math.min(15,11+distance+(distance%3?0:1));
         if(parted&&distance===5&&!adorn.narrowPart)end++;
         if(!parted&&long&&adorn.fringe==='side'&&offset*dir<0)end+=1;
       }
       if(rear)end=round(16+q*(long?10:8))-(angle&&i>=6?(i-5):0);
       else if(side&&dx<2)end=round(17+6*q);
       else if(angle&&i<-5)end=20+round((9+i)*.3);
       if(edge===radius)end-=2;
       if(crew&&!rear&&i<-4)end-=1;
       if(end<top)continue;
       const shade=dx>4||edge>7?2:3;
       box(X(dx),Y(top),1,end-top+1,h[1]);
       if(end>top)box(X(dx),Y(top),1,end-top,h[shade]);
       if(end>top+2)dot(X(dx),Y(top),h[4]);
       if(end>top+4&&i%4!==0)dot(X(dx),Y(end-2),h[2]);
       if(!crew&&end>top+7&&i%4===1)box(X(dx),Y(top+4),1,3,h[2]);
     }
     if(split){
       const pivot=Math.max(-7,Math.min(7,seam+centre));
       const crown=quiff?4:parted||swept?5:6;
       const height=side?crown+2:crown;
       if(!rear){
         for(const sign of [-1,1]){
           const reach=Math.min(8,9-pivot*sign);
           for(let m=1;m<=reach;m++){
             const x=pivot+sign*m;
             const valley=round(2*(1-Math.sin(Math.PI*m/reach)));
             const v=height+valley+1+(quiff&&sign===dir?2:0);
             dot(X(x),Y(v),h[m===4&&sign<0?5:4]);
             if(m>2&&m<reach)dot(X(x),Y(v+2),h[sign<0?3:2]);
           }
         }
         box(X(pivot),Y(height+2),1,quiff?2:3,h[1]);
         if(quiff||swept){
           const u=side?3:-dir*3,z=quiff?4:6;
           lock(u,z+2,4,2,3);lock(u+dir,z+1,3,2,3);
           streak(u-1,z-1,3,4);streak(u-2,z,2,5);streak(u-3,z+1,2,4);
           streak(u+1,z+1,3,4);
           if(!quiff&&!side&&part){
             const x=pivot-6*dir;
             for(let i=0;i<4;i++)streak(x-i*dir-1,11+i,3,2);
           }
         }else if(parted&&!side){
           for(const k of [-1,1]){
             const edge=pivot+k*5;
             if(Math.abs(edge)>8)continue;
             streak(edge-1,12,3,2);streak(edge-1,13,2,3);
             streak(edge,14,1,2);
           }
         }
       }else{
         for(const k of [-1,1]){
           for(let m=1;m<8;m++){
             const dx=round(pivot*.6)+k*m;
             if(Math.abs(dx)<9)dot(X(dx),Y(8+round(m*m*.085)),h[4]);
             if(m===2||m===5){
               const v=17+m%3;
               box(X(k*m),Y(v),1,long?5:3,h[2]);
               dot(X(k*(m+1)),Y(v-1),h[2]);
               dot(X(k*(m-1)),Y(v+(long?5:3)),h[2]);
             }
           }
         }
       }
     }else if(!crew){
       streak(-6,9,3,4);streak(-3,8,5,4);streak(-5,9,2,5);streak(3,9,2,4);
       if(!fringe&&style!=='slick'){
         lock(-3,7,3,1,3);streak(-4,6,3,4);streak(-5,7,2,4);
       }
       if(style==='slick'){
         for(let i=-4;i<=5;i+=3)streak(i,9+(i===5),1,4);
       }
       if(is('short','tousled','pixie')){
         for(const [xx,yy] of [[-8,10],[-7,9],[2,7],[6,9]]){
           lock(xx,yy,2,1,3);streak(xx-1,yy-1,2,4);
         }
         if(style==='tousled'){
           streak(-6,5,3,3);streak(-6,4,1,4);streak(2,5,3,3);streak(4,4,2,4);
           lock(9,12,2,1,2);lock(-9,12,2,1,3);
         }
       }
     }else{
       if(tall){
         for(let i=-3;i<=3;i++){
           const u=round(i*(side?2:1))+centre;
           lock(u,8-Math.floor(2*Math.cos(i*.5)),1,3,3);streak(u,5+(i%2===0?0:1),1,5);
         }
       }else if(style==='fade'){
         for(const k of [-1,1]){streak(k*8-1,13,2,2);streak(k*8-1,14,2,1)}
       }else for(let i=-5;i<6;i+=2)streak(i,9+(i%3+3)%2,1,4);
     }
     if(long||bobbed||style==='coils'){
       for(const k of [-1,1]){
         if((side||angle)&&k>0)continue;
         const dx=(side?6:angle?7:9)*k;
         const v=style==='bob'?22:style==='lob'?25:style==='coils'?18:27;
         for(let m=12;m<=v;m++){
           const u=dx+(m>20?round(sway*(m-20)/7):0)+
             (waves?round(Math.sin(m*.68)):0);
           streak(u-1,m,3,1);streak(u-1,m,2,3);
           if(m%8===0)streak(u-1,m,1,4);
         }
         if(is('curls','locs','coils'))for(let m=13;m<=v;m+=4)curl(dx,m,2);
       }
     }
     if(is('coils','curls','locs','waves')){
       const r=2;
       for(let i=-2;i<=2;i++){
         const xx=i*4,yy=style==='coils'?8+Math.abs(i):9+Math.abs(i)*2;
         curl(xx,yy,r);
         if(style==='coils')curl(xx-1,yy-1,r,2);
       }
       if(style==='coils'){curl(-9,13,2);if(!side)curl(9,13,2);if(!rear&&!side){lock(-2,12,1,2,3);streak(-3,14,2,1)}}
       if(style==='locs')for(let i=-5;i<=5;i+=3)lock(i,12,1,2,2);
     }
     // Use the sides of the fitted haircut which fall in front of the shoulders.
     if(long&&!rear&&!side&&adorn.frontLocks?.length===2){
       for(const k of [-1,1]){
         if(!adorn.frontLocks[(mirrored?-k:k)<0?0:1])continue;
         const x0=k*(angle&&k>0?9:8),x1=k*(angle&&k>0?6:4);
         for(let v=20;v<=29;v++){
           const q=(v-20)/9;
           const x=round(x0+(x1-x0)*q+(waves ? .95*Math.sin(q*Math.PI*2) : 0)+sway*q*.7);
           streak(x-1,v,3,1);streak(x-1,v,2,3);
           if(v===23||v===27)streak(x-1,v,1,4);
         }
       }
     }
     if(side||angle){
       const ear=side?1:-5;
       if(!rear||angle){skin(ear,19,1,2,2);skin(ear,18,1,1,3);dot(X(ear),Y(19),blush)}
     }
     if(style==='braid'&&!side&&!rear)plait(-7,20,5,-1);
     if(style==='bun')bun(side?-5:angle?-3:0,7,4);
     looseHair(true);
     if(tails||style==='double_buns'){
       for(const k of [-1,1]){
         if((angle||side)&&k===1)continue;
         box(X(k*9-1),Y(style==='double_buns'?11:16),3,2,c[3]);
         dot(X(k*9-1),Y(style==='double_buns'?11:16),c[5]);
       }
     }
   }
   if(adorn.hat&&adorn.hat!=='none'){
     const cap=adorn.hat==='cap',brim=cap?0x194644:0x79313b,col=cap?0x277669:0xc85346;
     oval(X(0),Y(10),11,6,brim);
     oval(X(-1),Y(9),10,5,col);
     oval(X(-3),Y(8),5,2,mix(col,white,.22));
     box(X(-10),Y(12),21,2,brim);
     if(cap){
       const x=side?10:angle?8:0;
       if(!rear){box(X(x-6),Y(13),14,2,col);box(X(x-4),Y(14),11,1,brim);oval(X(x),Y(9),1,1,white)}
       dot(X(0),Y(3),white);
     }else{box(X(-2),Y(3),2,2,brim);dot(X(-8),Y(12),brass)}
   }
   if(adorn.earrings&&!back){
     for(const x of side?[1]:angle?[-6]:[-9,9]){
       box(X(x),Y(20),1,3,brass);oval(X(x),Y(23),1,1,white);
     }
   }
   if(adorn.bag){
     const leather=0x965543,face=0xd89259;
     if(rear||side){
       const x=side?-7:angle?-4:0;
       oval(x,y+29,side?3:5,5,leather);
       oval(x,y+28,side?2:4,4,face);box(x-2,y+28,5,1,leather);dot(x,y+29,brass);
     }else for(const x of [-4,4])box(x,y+25,1,6,leather);
   }
   if(adorn.necklace&&!rear&&!side){
     const x=angle?2:0;
     for(const k of [-1,1])stroke(x+k*3,y+25,x,y+28,0,brass);
     box(x-1,y+28,3,2,0x427d71);dot(x,y+28,white);
   }
   if(lift)arm(-1);
   layer?.front?.();
   return a;
 }
 function bake(a,mirror,width=N,height=N){
   const canvas=document.createElement('canvas');
   canvas.width=width;canvas.height=height;
   const ctx=canvas.getContext('2d'),im=ctx.createImageData(width,height);
   // A single connected plum outline survives both pale sand and night grass.
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
     const i=y*width+x,k=4*(y*width+(mirror?width-1-x:x));
     const col=a[i]||((a[i-1]||a[i+1]||a[i-width]||a[i+width])?ink:0);
     if(!col)continue;
     im.data[k]=col>>16;im.data[k+1]=col>>8&255;im.data[k+2]=col&255;im.data[k+3]=255;
   }
   ctx.putImageData(im,0,0);
   return canvas;
 }
 return (profile,pose,yaw,t,activity)=>{
   let family=families.get(profile);
   // Dressing controls can edit a profile in place. Invalidate its frames
   // and dye ramps together, without touching any other walker.
   const outfit=[profile.top,profile.shirt,profile.bottom,profile.pants,profile.shoeStyle,profile.shoes,profile.hair,profile.skin,profile.eyes,profile.freckles,profile.beard,profile.style,profile.glasses===true,profile.adorn&&JSON.stringify(profile.adorn)].join('|');
   if(!family||family.outfit!==outfit){
     family={outfit,colors:palette(profile),frames:new Map()};families.set(profile,family);
   }
   const direction=(roundDir(yaw)+8)%8;
   const walking=pose==='walk',step=walking?Math.floor(t*8)%8:0;
   const phase=t%2.45;
   const lift=activity?.lift??(pose!=='wave'||phase<.08||phase>2.19?0:phase<.21||phase>2.07?1:
     phase<.34||phase>1.94?2:3+(Math.floor((phase-.34)*5)%2));
   const blink=activity?.blink??(pose==='stand'&&t%3.95>3.77);
   const breathe=activity?.breathe??(pose==='stand'&&t%2.7>1.68?-1:0);
   const key=[direction,pose,step,lift,+blink,breathe,activity?.key].join(',');
   if(!family.frames.has(key)){
     const cells=draw(profile,family.colors,Math.min(direction,8-direction),step,walking,lift,blink,breathe,activity,direction>4);
     if(family.frames.size>=40)family.frames.delete(family.frames.keys().next().value);
     family.frames.set(key,activity?bake(cells,direction>4,96,72):bake(cells,direction>4));
   }
   return family.frames.get(key);
 };
 function roundDir(yaw){return Math.round(yaw*4/Math.PI)%8}
})();
export function spriteFrame(profile,pose,yawRadians,t){
 return campusPixels(profile,pose,yawRadians,t);
}

// Companion feet stay on the same projected ground as their owner.
function customizePixelPet(ctx,p,yaw,t,x,y,size){
 const kind=p.adorn?.pet;
 if(!kind||kind==='none')return;
 const side=Math.sin(yaw)>.18?-1:1,cat=kind==='cat',rabbit=kind==='rabbit';
 const ink='#402839',fur=cat?'#827283':rabbit?'#e6c49e':'#d67831',white='#fff1d0';
 const u=size/44,beat=Math.sin(t*6.28),bounce=beat>.1?1:0;
 const ax=Math.round(x+side*18*u),ay=Math.round(y-bounce*u);
 function rect(i,j,w,h,c){
   const X=a=>ax+Math.round(a*u),Y=a=>ay+Math.round(a*u);
   ctx.fillStyle=c;ctx.fillRect(X(i),Y(j),Math.max(1,X(i+w)-X(i)),Math.max(1,Y(j+h)-Y(j)));
 }
 ctx.save();
 rect(-4,-7,8,7,ink);rect(-3,-6,6,5,fur);
 rect(-3,-2,2,bounce?1:2,white);rect(1,-2,2,bounce?2:1,white);
 rect(-5,-11,10,7,ink);rect(-4,-10,8,5,fur);
 for(const i of [-5,2]){
   const h=rabbit?6:3;
   rect(i,-10-h,3,h+2,ink);rect(i+1,-9-h,1,h+1,fur);
   rect(i<0?-3:2,-8,1,2,ink);
 }
 rect(-2,-6,4,2,white);rect(-1,-6,2,1,ink);
 rect(-3,-3,6,1,'#2e7365');rect(-1,-3,2,1,'#ffce69');
 rect(side>0?4:-6,-6+Math.round(beat),2,4,ink);rect(side>0?4:-5,-6+Math.round(beat),1,3,fur);
 ctx.restore();
}

function paintCampusActivity(g){
 const {p,colors,dir,side,rear,back,angle,y,cap,ink,white,stroke,box,oval,dot,shoe,mix}=g;
 const {action,tick,personality,rain,emotion,lift,phase}=this;
 const {skin,shirt,pants}=colors;
 const {round,sin,cos,PI}=Math;
 const cycle=tick*PI/(action==='bike'?8:4),beat=round(sin(cycle)),hop=round(Math.abs(sin(cycle)));
 const dx=side?1:angle?Math.SQRT1_2:0,dz=side?0:(rear?-1:1)*(angle?Math.SQRT1_2:1);
 const mellow=personality==='quiet'||personality==='shy',bold=personality==='lively'||personality==='energetic';
 const picnic=action==='picnic',bench=action==='bench';
 const bike=action==='bike',dog=action==='dog',read=action==='read',coffee=action==='coffee'||picnic;
 const lemon=0xffcf66,coral=0xee6650,teal=0x398c89;
 const accent=[coral,teal,0x8087cd,0xe29436][(shirt[3]>>8)&3];
 const waveSign=side?1:-1;
 const holder=action==='wave'?-waveSign:action==='stretch'?1:-1;
 const handle=holder*(side?9:10);
 const leashX=side?10:11;
 const cupX=(side?12:angle?10:8)-(tick>=19&&tick<23?2:0);
 const cupY=27+y-[0,2,4,5,5,4,2,0][Math.max(0,Math.min(7,tick-17))];
 const bookX=side?10:angle?5:0,bookY=28+y;
 function grip(x,v){
   oval(x,v,2,1,skin[1]);box(x-1,v-1,3,2,skin[3]);box(x-1,v-1,2,1,skin[5]);
 }
 function umbrella(){
   // A clip on the handlebars, or a spike beside the picnic rug, leaves
   // both hands free. The pole passes behind the head.
   const x=bike?round(dx*10):read?-8:handle;
   const top=Math.max(-15,-11+y),cx=round(x*.45),end=bike?23:read?41:30+y;
   stroke(cx,top+6,x,end,0,ink);
   stroke(cx+1,top+6,x+1,end,0,0xcda872);
   const fabric=[0xffb63c,0x6dc2b7,0xff856d,0x9b98e5][shirt[3]&3];
   const dark=mix(fabric,ink,.39),light=mix(fabric,white,.55);
   box(cx-1,top-2,3,3,dark);dot(cx,top-2,white);
   for(let i=-20;i<=20;i++){
     const start=round(11-11*Math.sqrt(1-(i/20.3)**2));
     const hem=12-round(Math.cos(i*PI/5));
     const panel=Math.abs(i)>12?dark:i<0?light:fabric;
     box(cx+i,top+start,1,hem-start+1,panel);
     dot(cx+i,top+start,mix(panel,white,.35));
     dot(cx+i,top+hem,dark);
   }
   for(const k of [-1,1]){
     stroke(cx+k*4,top+1,cx+k*8,top+5,0,dark);
     stroke(cx+k*8,top+5,cx+k*10,top+11,0,dark);
     box(cx+k*15-1,top+12,3,1,lemon);
   }
   box(cx-4,top+2,4,1,white);box(cx-6,top+3,2,1,white);
   dot(cx-14,top+5,white);dot(cx-13,top+4,white);
   if(!bike&&!read){box(x-1,end,3,2,0xa15a40);box(x-2,end+1,2,1,lemon)}
 }
 function blanket(){
   oval(0,41,16,3,0xac4650);
   for(let v=-2;v<=2;v++){
     const w=15-v*v;
     for(let i=-w;i<=w;i++)
       dot(i,41+v,Math.abs(i)%6<2?(v%3?0xffad8d:0xffe8bc):v%3?coral:0xffbc8f);
   }
   for(let i=-12;i<=12;i+=3)box(i,44,1,1,white);
 }
 function pages(){
   const w=side?4:7,x=bookX,v=bookY;
   const page=tick>=21&&tick<25?tick-21:-1;
   for(let i=-w;i<=w;i++){
     const z=v+(Math.abs(i)<3?1:0);
     box(x+i,z,1,8,ink);box(x+i,z+1,1,6,i<0?0x387676:0x245569);
     box(x+i,z,1,2,i>0?0xf5d798:0xfff8d5);
     if(i===0)box(x,z+1,1,6,0xe0ab54);
   }
   box(x+2,v+3,w-2,1,lemon);dot(x+3,v+4,white);
   box(x-3,v,1,3,coral);
   if(page>=0){
     const end=x+round(w*cos(page*PI/3));
     stroke(x,v+1,end,v-2,0,white);stroke(x,v+2,end,v-1,0,0xffe8bd);
   }
   grip(x-w,v+5);grip(x+w,v+5);
 }
 function cup(){
   const x=cupX,v=cupY;
   box(x-3,v,7,5,ink);box(x-2,v+4,5,3,ink);
   box(x-2,v,5,5,white);box(x-1,v+4,3,2,0xf9deba);
   box(x-3,v-1,7,1,0x693448);box(x-2,v-2,5,1,0x934d3d);
   box(x-2,v+1,5,3,0xbd6745);
   box(x-1,v+1,3,1,lemon);dot(x,v+2,lemon);
   grip(x-2,v+5);
   if(v-y>24){
     const drift=tick%5;
     for(let i=0;i<3;i++)dot(x+1+round(sin(i+drift)),v-3-i-round(drift/2),white);
   }
 }
 function puppy(){
   const foot=back?39:rear?40:42, x=24+beat, v=foot-6-hop;
   const fur=0xe28e3f,light=0xffc36a,brown=0x965138;
   // The loose section hangs under its endpoints; attach to the harness.
   for(let i=0;i<=x-leashX;i++){
     const u=i/(x-leashX);
     dot(leashX+i,round((29+y)*(1-u)+v*u+12*u*(1-u)),0xe5b162);
   }
   for(const k of [-1,1])for(const far of [1,-1]){
     const a=k*far*beat;
     box(x+3*k+a,v+1,2,foot-v-1-a,far===1?brown:fur);
     box(x+3*k+a,foot-1-a,2,1,far===1?0xf1ba6d:white);
   }
   stroke(x-4,v-1,x-7,v-3+beat,1,fur);
   oval(x-7,v-4+beat,1,1,white);
   oval(x,v,5,3,brown);oval(x,v-1,5,3,fur);
   oval(x-2,v-2,2,1,light);box(x-2,v+1,5,2,white);
   const a=x+round(4*dx)+(side?1:0),b=v-4-round(-2*dz);
   for(const k of [-1,1]){
     const ex=a+k*3;
     box(ex-1,b-5,3,5,brown);box(ex,b-6,1,4,light);box(ex-1,b-3,2,2,0xff9484);
   }
   oval(a,b,4,4,brown);oval(a,b,4,3,fur);
   if(!rear){
     oval(a+round(2*dx),b+1,3,2,white);
     box(a+round(2*dx),b-3,1,4,white);
     for(const k of side?[1]:[-1,1]){
       const eye=a+2*k+round(dx);
       box(eye,b-1,2,2,ink);dot(eye,b-1,white);
     }
     box(a+round(3*dx),b+1,2,1,ink);dot(a+round(3*dx),b+3,coral);
   }else box(a-1,b-2,3,1,light);
   box(a-3,b+4,6,1,0xbe393c);dot(a,b+5,lemon);
 }
 // Orthographic projection along the frame and across the two pedals.
 // Wheels, frame, hands and feet share the same axles in all eight views.
 function project(along,across,lift){
   return [round(dx*along+dz*across),41-round(lift+Math.abs(dz)*2-.2*dz*along+.16*dx*across)];
 }
 // k is the screen-side of a shoulder, while across is relative to
 // the bicycle. Reverse that axis in rear views so limbs never cross.
 const across=k=>dir>=2?-k:k;
 const pedal=project(2,0,7),seat=project(0,0,13);
 function tube(a,b,col){
   stroke(...a,...b,1,ink);
   stroke(...a,...b,0,col);
 }
 function wheel(at){
   const [x,v]=project(at,0,7),rx=Math.max(1,round(7*dx));
   for(let i=0;i<3;i++){
     const t=cycle+i*PI/3;
     const u=round(rx*cos(t)),w=round(7*sin(t)+dz*cos(t));
     stroke(x-u,v-w,x+u,v+w,0,i===0?white:0xb6a8a8);
   }
   for(let i=0;i<48;i++){
     const t=i*PI/24;
     box(x+round(rx*cos(t)),v+round(7*sin(t)+dz*cos(t)),1,1,ink);
     const u=round((rx-1)*cos(t)),w=round(6*sin(t)+dz*cos(t));
     if(rx>1)dot(x+u,v+w,i<24?0xbd9986:white);
   }
   oval(x,v,1,1,lemon);dot(x,v,ink);
   if(rx>1)dot(x+round(5*dx*cos(cycle)),v+round(5*sin(cycle)),lemon);
 }
 function bicycle(){
   const rearHub=project(-9,0,7),frontHub=project(13,0,7),fork=project(10,0,14);
   wheel(-9);wheel(13);
   for(const [a,b] of [[rearHub,seat],[rearHub,pedal],[seat,pedal],[pedal,fork],[frontHub,fork]])
     tube(a,b,accent);
   tube(fork,project(10,0,18),0xc4c1bf);
   tube(project(10,-6,18),project(10,6,18),white);
   box(seat[0]-4,seat[1]-1,9,2,0x63333c);
   oval(...pedal,2,2,ink);oval(...pedal,1,1,0xcbada6);
   for(const [x,v] of [rearHub,frontHub])dot(x,v,lemon);
 }
 function basket(){
   const [x,v]=project(14,0,16),w=side?3:5;
   box(x-w,v-1,2*w+1,6,ink);box(x-w+1,v,2*w-1,4,0xd3884f);
   for(let i=-w+1;i<w;i+=2)box(x+i,v+1,1,3,0xf7b868);
   box(x-w,v,2*w+1,1,lemon);box(x-w+1,v+2,2*w-1,1,0xb3624c);
   dot(x,v+1,white);dot(x+w-1,v+3,lemon);
 }
 function limbs(){
   for(const k of [1,-1]){
     let foot,knee;
     const hip=[round(k*3*Math.abs(dz)),33+cap];
     if(bike){
       const u=round(3*k*cos(cycle)),lift=-round(3*k*sin(cycle));
       foot=project(2+u,across(k)*4,7+lift);
       knee=project(6+round(u*.5),across(k)*4,12+round(lift*.8));
       stroke(...pedal,...foot,0,0xbcbac8);box(foot[0]-2,foot[1]+1,5,1,ink);
      }else if(bench){
       foot=[round(dx*6+k*4*Math.abs(dz)),41+round(k*sin(cycle*.5))];
       knee=[round(dx*5+k*4*Math.abs(dz)),34+(k<0?1:0)];
     }else if(read||picnic){
       foot=[round(dx*10+k*5*Math.abs(dz)),41+(k<0?1:0)];
       knee=[round(dx*6+k*9*Math.abs(dz)),37+(k>0?0:1)];
     }else{
       // Touch down, plant, push off, then fold the heel under the seat.
       // At frames 2 and 6 neither foot is on the ground.
       const f=(tick+(k<0?4:0))%8;
       const reach=[0,-5,-8,-7,-4,1,6,6][f],up=[0,0,2,5,6,5,2,0][f];
       foot=[hip[0]+round(dx*reach),41-up+Math.min(0,round(dz*reach*.2))];
       knee=[hip[0]+round(dx*[2,-1,-2,0,2,5,6,5][f]),36+cap-(f===5||f===6?1:0)];
     }
     const ankle=[foot[0],foot[1]-2],shade=side&&k===1?2:3;
     const legs=p.bottom==='shorts'||p.bottom==='skirt'?skin:pants;
     stroke(...hip,...knee,2,ink);stroke(...knee,...ankle,2,ink);
     stroke(...hip,...knee,1,pants[shade]);stroke(...knee,...ankle,1,legs[shade]);
     stroke(knee[0]-1,knee[1],ankle[0]-1,ankle[1],0,legs[shade+1]);
     shoe(...foot,k);
   }
 }
 return {
   behind(){
     if(rain)umbrella();
     if(read){blanket();if(rear)pages()}
     if(bike){bicycle();if(rear)basket()}
     if(coffee&&rear)cup();
   },
   legs:read||picnic||bench||bike||action==='run'?limbs:null,
   hem:read||picnic||bench?-2:0,
   rightInFront:!rear&&(bike||read||coffee||dog||action==='chat'||action==='stretch')?true:undefined,
   arm(k,wave,ax,ay){
     if(bike){
       const [x,v]=project(10,across(k)*6,18);
       return [round((ax+x)*.55),ay+4,x,v];
     }
     if(read)return [ax+k,ay+3,bookX+k*(side?4:7),bookY+5];
     if(rain&&(action==='wave'?k===1:k===holder))return [ax+Math.sign(handle)*3,ay+4,handle,ay+2];
     if(coffee&&k===(side&&!rain?-1:1))return [ax+2,ay+4,cupX-2,cupY+5];
     if(dog&&k===(side&&!rain?-1:1))return [ax+3,ay+4,leashX,ay+2];
     if(action==='run'){
       const u=round(k*sin(cycle)*6);
       const wx=side?u+2:ax+round(dx*u)-k*round(u*.45);
       return [ax+round(dx*u)-2,ay+3,wx,ay+2-round(u*.5)];
     }
     if(action==='stretch'){
       const reach=[0,1,3,5,7,9,10,10,10,10,9,7,5,3,1,0][tick%16];
       return [k*(8+round(reach*.36)),ay+3-round(reach*.8),k*(10+round(reach*.4)),ay+6-round(reach*1.8)];
     }
     if(action==='chat'||bench||action==='stand'&&emotion==='think'){
       const l=emotion==='think'?4:mellow?1:2+beat+Number(bold);
       if(k===(side&&!rain?-1:1)){
         const hand=emotion==='think'?(side?10:angle?6:1):side?10+hop:ax+4+hop;
         return [ax+(side?5:2),ay+4,hand,ay+5-2*l];
       }
     }
     if(wave){
       const reach=mellow?-2:bold?1:0;
       const oscillate=sin((phase-5)*(mellow ? .67 : personality==='outgoing'?1.3:1));
       const sway=lift<3?0:round((mellow?1:2)*oscillate);
       return [waveSign*(9+reach),ay+(lift<2?3:1),waveSign*([7,11,14,15,15][lift]+reach+sway),
         ay+[6,2,-2,-5,-6][lift]-reach];
     }
   },
   front(){
     if(read&&!rear)pages();
     if(coffee&&!rear)cup();
     if(bike&&!rear)basket();
     if(dog)puppy();
     if(rain&&!read&&!bike)grip(handle,29+y);
   }
 };
}

// x, y are the actor's feet, size is the scaled width of a 44px base
// sprite. Use seconds for idle gestures and one cycle per unit for travel.
export function drawLifeSprite(ctx,profile,action,yaw,t,x,y,size,extras={}){
 const {rain=false,emotion='',personality=''}=extras;
 const classic=!rain&&!emotion&&(action==='stand'||action==='walk'||action==='wave'&&!personality);
 let frame;
 if(classic)frame=spriteFrame(profile,action,yaw,t);
 else{
   const travel=action==='run'||action==='bike'||action==='dog'||action==='walk';
   const mellow=personality==='quiet'||personality==='shy',bold=personality==='lively'||personality==='energetic';
   const tick=action==='bike'?Math.floor(t*16)%16:Math.floor(t*8)%(travel?8:32);
   const read=action==='read',wave=action==='wave',chat=action==='chat';
   const side=Math.abs(Math.sin(Math.round(yaw*4/Math.PI)*Math.PI/4));
   const phase=Math.floor(t*10)%24;
   const lift=wave?(phase<1||phase>=22?0:phase<3||phase>=20?1:phase<5||phase>=18?2:
     3+(Math.floor(phase/(mellow?4:2))%2)):0;
   const air=wave&&bold?[0,1,2,2,1,0][Math.max(0,Math.min(5,phase-5))]:0;
   const height=read||action==='picnic'?5:action==='bench'?-2:action==='bike'?-5:action==='run'?[0,-1,-2,-1][tick%4]:-air;
   const sway=action==='run'?[0,-1,-1,0,-1,-2,-2,-1][tick]:0;
   const speaking=(chat||action==='bench')&&(!emotion||emotion==='laugh')&&[1,2,4,6,7,9,14].includes(tick%16);
   const nod=read||emotion==='shy'||chat&&(tick===11||tick===12||tick===29)?1:0;
   const lean=action==='run'||action==='bike'?Math.round(side*2):emotion==='think'?-1:0;
   const pose=action==='walk'||action==='dog'?'walk':'stand';
   const blink=!travel&&tick===29;
   const breathe=!travel&&tick>19&&!read?-1:0;
   const still=read&&(tick<21||tick>24)||action==='stand';
   const sample=wave?phase:still?0:tick;
   const key=[action,sample,+rain,emotion,personality].join('/');
   frame=campusPixels(profile,pose,yaw,t,{key,paint:paintCampusActivity,action,tick,rain,air,sway,phase,
     personality,emotion,reading:read,speaking,lift,height,lean,nod,blink,breathe});
 }
 const unit=size/44, smooth=ctx.imageSmoothingEnabled;
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(frame,Math.round(x-frame.width*unit/2),Math.round(y-(classic?42:62)*unit),
   Math.round(frame.width*unit),Math.round(frame.height*unit));
 if(action!=='dog'&&typeof customizePixelPet==='function')customizePixelPet(ctx,profile,yaw,t,x,y,size);
 ctx.imageSmoothingEnabled=smooth;
}

// One small pixel stage. The pet follows a ball along parabolic bounce
// segments and returns to the avatar selected in the style editor.
export function campusPetPark(canvas,profile,pet,view){
 const lit=view.night||view.daylight==='dusk';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
 ctx.imageSmoothingEnabled=false;
 const ink='#583645',milk='#fff8d6',night=view.night,dusk=view.daylight==='dusk',wet=view.weather==='rain';
 const winter=view.season==='winter',fall=view.season==='autumn';
 const green=night?'#24556a':winter?'#c9dde6':fall?'#cca152':'#8dbb62';
 const glow=night?'#fffabb':'#fff0bb';
 function box(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
 function oval(x,y,w,h,c){
   for(let i=-h;i<=h;i++){const r=Math.round(w*Math.sqrt(1-i*i/(h+.3)**2));box(x-r,y+i,2*r+1,1,c)}
 }
 const sky=ctx.createLinearGradient(0,0,0,44);
 sky.addColorStop(0,wet?night?'#222842':'#809aaf':night?'#243257':dusk?'#b780ab':'#6ec8e4');
 sky.addColorStop(1,night?'#487e9b':dusk?'#ffc780':'#fff2c4');
 box(0,0,W,H,sky);
 if(!wet){
   oval(137,15,8,8,glow);
   if(night){
     oval(140,12,6,6,'#2b446b');
     for(let i=0;i<42;i++)box(i*49%W,(i*i+21)%31,1,1,milk);
   }
 }
 const cloud=night?'#3f5a7f':wet?'#9db6c0':dusk?'#ffcaaf':'#fffbea';
 for(const [x,y] of [[11,17],[56,10],[112,20],[165,13]]){
   oval(x,y,7,3,cloud);oval(x+8,y+1,5,2,cloud);box(x-13,y+2,29,2,cloud);
 }
 for(let i=0;i<10;i++)oval(i*24,42,26,8+(i*5%9),night?'#304f69':wet?'#6c979f':'#6caba0');
 const wall=night?'#a06a67':'#f8bf7d',roof=night?'#723949':'#db6646',shade=night?'#442e49':'#ab5843';
 box(114,32,67,16,shade);box(115,35,65,12,wall);box(111,32,73,3,roof);
 for(let i=1;i<=4;i++)box(111+i,32-i,73-i*2,1,roof);
 box(115,28,65,1,night?'#d56e60':'#ffb468');
 for(let i=0;i<8;i++){
   const x=119+i*8;
   oval(x,40,3,3,shade);box(x-3,40,7,8,shade);
   oval(x,41,2,3,night?glow:ink);box(x-2,42,5,5,night?glow:ink);
 }
 box(45,17,15,31,ink);box(46,17,13,31,wall);box(55,17,4,31,shade);
 for(let y=25;y<43;y+=4)for(let x=47;x<55;x+=3)box(x,y,1,2,ink);
 box(43,22,19,2,roof);box(44,21,17,1,milk);
 box(45,13,15,8,shade);box(46,13,11,8,wall);
 for(let x=47;x<57;x+=3)box(x,15,2,5,night?glow:ink);
 box(43,13,19,1,ink);for(let n=0;n<8;n++)box(43+n,12-n,19-2*n,1,roof);
 box(52,2,1,4,ink);
 for(let i=0;i<8;i++)oval(12+i*26,48,19,3+i%5,night?'#173e4a':'#4b7964');
 box(0,48,W,20,green);box(0,52,W,1,night?'#438a82':winter?'#eff9fb':'#bbd367');
 box(0,55,W,7,night?'#69768b':winter?'#bed4d9':'#ecc580');
 for(let i=0;i<125;i++){
   const x=i*39%W,y=i*17%26+46;
   if((y>54&&y<62)||y<49)continue;
   box(x,y,2,1,night?'#70b18f':winter?'#faffff':'#c5d960');
   if(i%3===0)box(x,y-1,1,1,i%2?'#ffa394':'#fff8bd');
 }
 const tree=night?['#203747','#255966','#3a7982']:({
    spring:['#835265','#eb929e','#ffbebe'],summer:['#275c4b','#4e9453','#8dbe4d'],
    autumn:['#914537','#d35e38','#f49732'],winter:['#4b7486','#8abdc6','#eaf9fa']
 })[view.season];
 for(const [x,y] of [[8,30],[32,37],[162,35],[185,28]]){
   box(x-2,y-2,6,54-y,ink);box(x,y,3,52-y,'#97503d');oval(x+2,52,12,2,'#18352041');
   for(let i=-1;i<2;i++){
     const a=x+i*8,b=y+Math.abs(i)*6-10;
     oval(a,b,12,12,tree[0]);oval(a-1,b-2,11,10,tree[1]);oval(a-3,b-7,9,5,tree[2]);
     for(let k=0;k<5;k++)box(a-7+k*3,b+((k*5+i)%9)-6,2,2,tree[2]);
   }
 }
 if(lit){
   for(const off of [0,135])for(let i=0;i<58;i++){
     const y=12+Math.round(6*Math.sin(Math.PI*i/58));
     box(i+off,y,1,1,ink);
     if(i%8===6){box(i+off-1,y+1,3,4,i%3?'#ff9663':'#86f2c1');box(i+off,y+2,1,2,glow)}
   }
 }
 if(wet||view.weather==='snow')for(let i=0;i<80;i++)box(i*53%W,(i*19+i%3)%H,1,wet?3:1,'#ffffffe0');
 const background=ctx.getImageData(0,0,W,H);
 const helper={adorn:{pet}};
 return (action,t)=>{
   ctx.putImageData(background,0,0);
   const ball=action==='ball',snack=action==='snack',pat=action==='pat';
   const run=ball?Math.min(1,t/.41):0,home=ball?clamp((t-.6)/.39,0,1):0;
   const progress=run-home,lean=pat?Math.sin(Math.PI*t):0;
   const x=Math.round(106+39*progress-9*lean),jump=ball?Math.max(0,Math.sin(t*6*Math.PI))*4:2*lean;
   const hero='stand',reach=pat?clamp(lean*1.25,0,1):action?clamp(1-t*2,0,1):0;
   oval(73,59,14,2,'#40213751');oval(x,59,8,2,'#4021374c');
   ctx.drawImage(spriteFrame(profile,hero,.78,t*2.6),51,17);
   if(reach>.02){
     const hand=[81+Math.round(reach*9),48-Math.round(reach*(ball?8:3))];
     for(let i=0;i<2;i++)for(let n=0;n<11;n++){
       const arm=n/10,bend=3*Math.sin(arm*Math.PI)*(1-reach);
       const px=79+(hand[0]-79)*arm,py=41+(hand[1]-41)*arm+bend;
       oval(px,py,2-i,2-i,!i?ink:arm<.81?profile.shirt:profile.skin);
     }
   }
   customizePixelPet(ctx,helper,0,t*4,x-22,59-jump,54);
   if(pat&&lean>.65)for(const side of [-1,1]){
     box(x-1+side*3,49-jump,2,2,'#fff1d0');box(x-1+side*3,49-jump,2,1,'#402839');
   }
   if(ball){
     const k=Math.min(t/.4,1),r=1-k;
     const u=t<.4?86+59*k:x-5;
     const v=t<.4?42+10*k-89*k*r:52-jump;
     oval(u,v,3,3,ink);oval(u,v,2,2,'#f68054');box(u-1,v-1,3,1,milk);
   }
   if(snack&&t<.62){
     const p=Math.min(1,t/.48);
     oval(86+p*14,42+p*10-p*(1-p)*22,3,2,ink);box(84+p*14,41+p*10-p*(1-p)*22,4,2,'#ffae56');
   }
   if(action&&t>.45){
     const a=x-2,b=36-Math.round(13*(t-.45));
     box(a-2,b,2,1,'#ff6076');box(a+1,b,2,1,'#ff6076');box(a-3,b+1,7,2,'#ff6076');
     box(a-2,b+3,5,1,'#ff6076');box(a-1,b+4,3,1,'#ff6076');box(a,b+5,1,1,'#ff6076');box(a-2,b+1,1,1,milk);
   }
 };
}
