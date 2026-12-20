/* Place-specific artistic sets, built from geometry. They are not surveyed interiors. */
(function(root){
root.ParallelEnvironment={build(T,world,h,o){
 const {box,sphere,cylinder,mesh,material}=h,rounded=h.roundedBox||box,env=o.environment||({home:'room',evgr:'residence',lake:'lagunita',green:'library',bookstore:'library',coho:'cafe',cantor:'gallery',anderson:'gallery',bing:'gallery',quad:'quad',white:'quad',rodin:'sculpture',aoerc:'court',stadium:'court',paloalto:'street',towncountry:'street',stanfordshopping:'street',calave:'street',menlopark:'street',burgess:'garden'}[o.place])||(o.kind==='class'?'classroom':'garden');
 const indoor=['room','cafe','library','gallery','classroom','cinema','party','memory-room','boardgame','karaoke','kitchen','studio','music-room','yoga-studio','dance-studio','shops','bookshop','workshop'].includes(env),wood=material('#ad8763'),stone=material('#ddc6a0'),cream=material('#f3efde'),metal=material('#4e615d'),green=material('#859668'),leaf=material('#718357'),glass=material('#b9d4d3');
 if(o.manual&&o.position&&!indoor)return {environment:'campus-walk',indoor:false};
 // Subtle local grain, rather than large flat-colored furniture surfaces.
 const grain=document.createElement('canvas');grain.width=256;grain.height=256;const gc=grain.getContext('2d');gc.fillStyle='#e0d4c3';gc.fillRect(0,0,256,256);for(let i=0;i<180;i++){const y=i*31%256;gc.strokeStyle=i%3?'rgba(95,68,43,.10)':'rgba(255,255,255,.25)';gc.lineWidth=.5;gc.beginPath();gc.moveTo(0,y);gc.bezierCurveTo(70,y+Math.sin(i)*6,180,y+Math.cos(i)*4,256,y);gc.stroke();}const woodMap=new T.CanvasTexture(grain);woodMap.colorSpace=T.SRGBColorSpace;woodMap.wrapS=woodMap.wrapT=T.RepeatWrapping;wood.map=woodMap;wood.roughness=.58;
 const curve=(points,r,mat)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),32,r,8,false),mat);
 const bookColors=['#768e85','#b98f71','#c6b780','#68798b'].map(material),terracotta=material('#bb806c'),fabric=material('#d4c6b0');
 function texture(draw,size=512){const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;}
 // Outdoor views add depth to the windows without another network request.
 glass.map=texture((c,n)=>{const sky=c.createLinearGradient(0,0,0,n);sky.addColorStop(0,'#a9c6d0');sky.addColorStop(.65,'#d9dfc2');sky.addColorStop(1,'#9caa85');c.fillStyle=sky;c.fillRect(0,0,n,n);for(let layer=0;layer<3;layer++){c.fillStyle=['#afc0a3','#91a98a','#789478'][layer];c.beginPath();c.moveTo(0,n);for(let x=0;x<=n;x+=8)c.lineTo(x,n*.54+layer*42+Math.sin(x*.010+layer*2)*24);c.lineTo(n,n);c.fill();}for(let i=0;i<5;i++){const x=i*143%512;c.fillStyle='#65745b';c.fillRect(x,160+i*31,7,340);c.fillStyle=i%2?'#829f75':'#9eb28b';for(let j=0;j<4;j++){c.beginPath();c.ellipse(x+Math.sin(j*2)*25,160+i*31+j*17,45,36,0,0,Math.PI*2);c.fill();}}});glass.color.set('#ffffff');glass.roughness=.58;
 function floorMaterial(outside=false){const mat=material('#ffffff');mat.roughness=outside?.93:.68;mat.map=texture((c,n)=>{c.fillStyle=outside?'#b5aa98':'#bfa07b';c.fillRect(0,0,n,n);const rows=outside?4:8,cols=outside?4:2;for(let y=0;y<rows;y++)for(let x=-1;x<cols+1;x++){const xx=x*n/cols+(y%2)*n/cols/2,yy=y*n/rows;c.fillStyle=(x+y)%3?(outside?'#d7c8af':'#c6a780'):(outside?'#cabb9e':'#b49673');c.fillRect(xx+(outside?3:1),yy+(outside?3:1),n/cols-(outside?6:2),n/rows-(outside?6:2));if(!outside){c.strokeStyle='rgba(96,66,41,.12)';c.lineWidth=.8;for(let g=0;g<6;g++){const gy=yy+g*n/rows/6;c.beginPath();c.moveTo(xx,gy);c.bezierCurveTo(xx+70,gy+3,xx+140,gy-2,xx+n/cols,gy);c.stroke();}}}});mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping;mat.map.repeat.set(outside?6:3,outside?6:3);return mat;}
 function pendant(x,z){const brass=material('#a38e68');cylinder(.012,.012,1.36,metal,x,4.18,z);cylinder(.09,.09,.046,brass,x,4.855,z);const shade=mesh(new T.SphereGeometry(.31,32,18,0,Math.PI*2,0,Math.PI/2),cream,x,3.23,z);shade.material=shade.material.clone();shade.material.side=T.DoubleSide;const bulb=material('#fff0cd');bulb.emissive=new T.Color('#e7bb76');bulb.emissiveIntensity=.3;sphere(.065,bulb,x,3.20,z);cylinder(.05,.05,.10,brass,x,3.48,z);}
 function framedPrint(x,y,z){rounded(.86,.66,.045,wood,x,y,z);const paper=material('#eee6d1');box(.76,.56,.05,paper,x,y,z+.018);const art=texture((c,n)=>{c.fillStyle='#eee6d1';c.fillRect(0,0,n,n);c.fillStyle='#bec8a7';c.beginPath();c.arc(n*.46,n*.45,n*.27,0,Math.PI*2);c.fill();c.strokeStyle='#74876e';c.lineWidth=5;c.beginPath();c.moveTo(n*.51,n*.88);c.quadraticCurveTo(n*.30,n*.53,n*.59,n*.19);c.stroke();for(let i=0;i<5;i++){c.beginPath();c.ellipse(n*(.44+Math.sin(i*2)*.1),n*(.3+i*.1),n*.09,n*.035,i*.8,0,Math.PI*2);c.fillStyle='#849974';c.fill();}});mesh(new T.PlaneGeometry(.69,.49),new T.MeshBasicMaterial({map:art}),x,y,z+.047);}
 fabric.map=texture((c,n)=>{c.fillStyle='#f6f3ea';c.fillRect(0,0,n,n);c.strokeStyle='rgba(130,114,91,.10)';c.lineWidth=1;for(let i=0;i<n;i+=4){c.beginPath();c.moveTo(i,0);c.lineTo(i,n);c.moveTo(0,i);c.lineTo(n,i);c.stroke();}},128);
 let bedPillow;const windowTrim=[],windowViews=[],motion=[],breeze=[],leafGeometry=new T.IcosahedronGeometry(1,2);
 function sign(text,x,y,z,width=1.7){const canvas=document.createElement('canvas');canvas.width=768;canvas.height=160;const c=canvas.getContext('2d');c.fillStyle='#eee9d8';c.fillRect(0,0,768,160);c.fillStyle='#58645b';c.font='600 64px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(text,384,80,700);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const m=new T.MeshBasicMaterial({map:texture});mesh(new T.PlaneGeometry(width,width*160/768),m,x,y,z);}
 function plant(x,z,large=false,ground=indoor&&env!=='room'?-.02:0){
  const scale=large?1.6:1;
  if(o.manual)h.solid?.(x,z,.72*scale,.66*scale);
  cylinder(.24*scale,.18*scale,.38*scale,stone,x,ground+.19*scale,z);
  cylinder(.254*scale,.248*scale,.046*scale,terracotta,x,ground+.37*scale,z);
  cylinder(.213*scale,.213*scale,.012*scale,wood,x,ground+.391*scale,z);
  // All leaves grow from the soil. Render the stems and foliage in two
  // batches even when a saved room contains a dozen potted plants.
  const stems=new T.InstancedMesh(new T.CylinderGeometry(.005,.011,1,6),leaf,14);
  const foliage=new T.InstancedMesh(new T.SphereGeometry(1,10,7),material('#ffffff'),14);
  const twig=new T.Object3D(),axis=new T.Vector3(0,1,0),end=new T.Vector3(),color=new T.Color();
  const soil=new T.Vector3(x,ground+.386*scale,z);
  for(let i=0;i<14;i++){
   const th=i*2.4,reach=.22-i*.012,high=.474+i*.033;
   end.set(Math.sin(th)*reach,high-.386,Math.cos(th)*reach).multiplyScalar(scale);
   twig.position.copy(soil).addScaledVector(end,.5);
   twig.scale.set(scale,end.length(),scale);
   twig.quaternion.setFromUnitVectors(axis,end.clone().normalize());
   twig.updateMatrix();stems.setMatrixAt(i,twig.matrix);
   twig.position.copy(soil).add(end);
   twig.rotation.set(0,th,0);
   twig.rotateX(1.18-.068*i);
   twig.translateY(.047*scale);
   twig.scale.set(.071*scale,.132*scale,.026*scale);
   twig.updateMatrix();foliage.setMatrixAt(i,twig.matrix);
   foliage.setColorAt(i,color.set(['#517555','#427056','#749551','#8da258'][i%4]));
  }
  foliage.castShadow=foliage.receiveShadow=true;
  world.add(stems,foliage);
 }
 function bench(x,z){h.solid?.(x,z-.02,2.1,.82);for(let n=0;n<4;n++)box(2,.075,.10,wood,x,.75,z+(n-1.5)*.12);for(let n=0;n<3;n++)box(2,.105,.055,wood,x,1.04+n*.14,z-.26);for(const side of[-1,1]){box(.08,.74,.44,metal,x+side*.8,.37,z);box(.07,1.4,.065,metal,x+side*.8,.70,z-.28);curve([[x+side*.9,.7,z+.2],[x+side*.9,1,z+.1],[x+side*.9,1,z-.28]],.035,metal);}}
 function tree(x,z,seed){
  cylinder(.12,.23,2.7,wood,x,1.35,z);
  for(let i=0;i<4;i++){const th=i*2.4+seed;curve([[x,1.45,z],[x+Math.sin(th)*.28,2.05,z+Math.cos(th)*.28],[x+Math.sin(th)*.8,2.75,z+Math.cos(th)*.8]],.038,wood);}
  // Two instanced leaf layers make a broken, organic outline with fewer draw calls than separate crowns.
  for(let layer=0;layer<2;layer++){const crown=new T.InstancedMesh(leafGeometry,layer?green:leaf,8),dummy=new T.Object3D();crown.position.set(x,2.8,z);for(let i=0;i<8;i++){const th=i*2.4+seed+layer*.8;dummy.position.set(Math.sin(th)*(.48+layer*.24),Math.sin(th*1.7)*.33+layer*.26,Math.cos(th)*(.52+layer*.22));dummy.rotation.set(th*.2,th,th*.17);dummy.scale.set(.62+i%3*.10,.53+i%2*.15,.64);dummy.updateMatrix();crown.setMatrixAt(i,dummy.matrix);}crown.castShadow=true;crown.receiveShadow=true;world.add(crown);breeze.push(crown);}
 }
 function lamp(x,z){h.solid?.(x,z,.18,.18);cylinder(.045,.09,3.1,metal,x,1.55,z);box(.32,.32,.32,cream,x,3.05,z);box(.4,.055,.4,metal,x,3.24,z);box(.27,.05,.27,metal,x,2.88,z);}
 // All books on a shelf share a box and an instanced material. Narrow gold
 // spine rules are part of the material rather than extra meshes.
 let spines;
 function bookshelf(x,z,libraryTrim){
  // Include the projecting shelf fronts, not just the back panel.
  if(libraryTrim){
   h.solid?.(x,z+.073,1.71,.65);
   box(1.7,2.66,.08,wood,x,1.31,z-.21);
   for(const s of[-1,1])libraryTrim(x+s*.817,1.31,z+.045,.066,2.66,.59,'#80513a');
  }else{
   h.solid?.(x,z+.045,1.7,.59);
   box(1.7,2.65,.5,wood,x,1.325,z);
  }
  if(!spines){
   spines=material('#ffffff');
   spines.map=texture((ctx,n)=>{
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,n,n);
    for(const y of [9,15,112,117]){ctx.fillStyle='#bdb092';ctx.fillRect(0,y,n,3);}
    ctx.fillStyle='#fff1bb';ctx.fillRect(14,35,100,21);
   },128);
  }
  const books=new T.InstancedMesh(new T.BoxGeometry(1,1,1),spines,55),book=new T.Object3D();
  const binding=[bookColors[0],terracotta,bookColors[3],bookColors[2],metal,bookColors[1]];
  for(let level=0;level<5;level++){
   const y=.20+level*.5;
   if(libraryTrim)libraryTrim(x,y,z+.054,1.65,.055,.57,'#b67e53');
   else box(1.65,.055,.57,cream,x,y,z+.054);
   for(let i=0;i<11;i++){
    const k=i+level*11;
    if(libraryTrim){
     // Bound sets follow one another along the shelf, with small gaps
     // between volumes. Keep the shorter top row clear of the cornice.
     const series=Math.floor((i+level%3)/3)+level*7+Math.round(8*(x+5));
     const h=.26+Math.abs(Math.sin(series*1.7))*(level===4?.096:.146)+.021*Math.sin(k+x);
     book.position.set(x-.71+i*.142,y+.0275+h*.5,z+.11+.013*Math.sin(k+x));
     book.scale.set(.124+.011*Math.cos(k*3+x),h,.406);
     books.setColorAt(k,binding[(series*19%23)%binding.length].color);
    }else{
     const h=.26+Math.abs(Math.sin(k*7+x))*.16;
     book.position.set(x-.715+i*.142,y+.03+h*.5,z+.212);
     book.scale.set(.116+i%3*.01,h,.21+Math.cos(level+i)*.04);
     books.setColorAt(k,bookColors[(k+Math.floor(k/3))%4].color);
    }
    book.updateMatrix();books.setMatrixAt(k,book.matrix);
   }
  }
  books.castShadow=true;books.receiveShadow=true;world.add(books);
 }
 if(o.preview){box(80,.12,80,material('#e9e8dc'),0,-.08,0);return {indoor:false,environment:'preview',bench};}
 if(indoor){
  // The wall and view keep separate mipmapped textures to support parallax.
  // Keep each activity's focal wall free of windows behind screens and mirrors.
  const music=env==='music-room',evening=['cinema','party','karaoke','boardgame'].includes(env)||(env==='room'&&o.kind==='sleep');
  const [plaster,panel,rugColor]=({
   'music-room':['#ecd5b6','#775046','#42615b'],
   cafe:['#f8e7c6','#57766a','#b3674c'],kitchen:['#eee7d2','#86a59a'],
   library:['#e4d4b9','#524037','#8e5144'],bookshop:['#f5dba6','#794936','#617369'],
   classroom:['#eddcbb','#627c6f'],studio:['#fbe1c7','#769494','#bf7656'],
   'yoga-studio':['#efe5c9','#8fa98b'], 'dance-studio':['#fae1da','#997975'],
   gallery:['#f7f4ea','#d2baa1'],workshop:['#e3e6db','#55717a','#597078'],
   shops:['#f5dcce','#a0716b','#7a8780'],'memory-room':['#efddce','#739381'],
   'boardgame':['#907167','#563a39','#995c45'],cinema:['#583542','#321d2b'],
   party:['#735573','#423452'],karaoke:['#414163','#292843']
  })[env]||(evening?['#5c6782','#514558']:['#efdfcc','#a67556']);
  const rearWindows=({
   cafe:[-3.8,3.8],kitchen:[2.35],classroom:[-3.8,3.8],workshop:[3.8],
   library:[0],bookshop:[0],studio:[],gallery:[],cinema:[],karaoke:[-3.8,3.8],
   'dance-studio':[],'yoga-studio':[-3.8,0,3.8],'memory-room':[],boardgame:[3.8],
   room:[3.8],shops:[]
  })[env]||[-3.8,0,3.8];
  // Foreground casements are cut out of the plaster. The courtyard behind
  // them is a separate plane, so the mullions move over the view on orbit.
  function bays(isRear){
   const windows=env==='cinema'?[]:isRear?rearWindows.map(x=>512+x*1024/12):[174,512,850];
   const canvas=view=>{
    const el=document.createElement('canvas');el.width=1280;el.height=view?400:640;
    const ctx=el.getContext('2d');ctx.scale(1.25,1.25);if(view)ctx.translate(0,-144);
    return ctx;
   };
   const surface=canvas(false),vista=windows.length?canvas(true):null;
   let c=surface,seed=isRear?867:629;
   const rand=()=>((seed=seed*16807%2147483647)/2147483647);
   const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
   const oval=(x,y,rx,ry,col,a=0)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,a,0,2*Math.PI);c.fill();};
   const line=(x,y,u,v,w,col)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();};
   function fade(y,h,colors){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
   }
   function courtyard(){
    c=vista;
    rect(0,0,1024,512,fade(92,266,evening?['#1d2345','#453c75','#d98585']:music?['#6288b4','#aaccde','#ffd9ac','#f6ae76']:['#679cc1','#a5d8e9','#fff3cd']));
    if(evening){
     for(let i=0;i<195;i++)oval(rand()*1024,rand()*190+130,.55+rand(),.55+rand(),'#fff4cc');
    }else{
     for(let i=0;i<38;i++){
      const x=rand()*1024,y=154+rand()*142;
      for(let j=-3;j<4;j++)oval(x+12*j,y+rand()*2,16+rand()*14,2+rand()*((4-Math.abs(j))*2),'#fffcef73');
     }
    }
    const sx=isRear?450:575,sy=evening?237:273;
    const haze=c.createRadialGradient(sx,sy,8,sx,sy,108);
    haze.addColorStop(0,'#fffcdc');haze.addColorStop(1,'#ffe28600');
    rect(sx-108,sy-108,216,216,haze);oval(sx,sy,19,19,'#fff9d8');
    const hills=evening?['#745574','#553d65','#3e3c5c']:music?['#dfa582','#b88c79','#7d8a87']:['#b4c8be','#8eada4','#669488'];
    hills.forEach((col,i)=>{
     const top=x=>295+i*23+Math.sin(x*.019+i*2.2)*16+Math.sin(x*.071+i*1.1)*5+Math.cos(x*.005+i)*11;
     c.fillStyle=col;c.beginPath();c.moveTo(0,440);
     for(let x=0;x<=1024;x+=2)c.lineTo(x,top(x)+rand()*2);
     c.lineTo(1024,440);c.fill();
     if(i)for(let j=0;j<400;j++){
      const x=rand()*1024;
      oval(x,top(x),1+rand()*2,1+rand()*5,col);
     }
     rect(0,300+i*19,1024,60,fade(300+i*19,60,['#fff3e200',evening?'#c68f982b':'#fff3e298']));
    });
    rect(0,376,1024,136,fade(376,98,evening?['#986889','#303356']:['#f5d5a8','#76b6bf','#7f9f86']));
    for(let i=0;i<220;i++)rect(rand()*1024,378+rand()*57,5+rand()*25,1,'#fff9ce73');
    const adobe=evening?'#654356':'#f1c998',roof=evening?'#3a3249':'#be6549',shade=evening?'#2e2b45':'#986b59';
    for(const x of (isRear?[72,542,789]:[23,380,712])){
     const y=361+rand()*7;
     rect(x,y-26,185,31,adobe);rect(x,y-25,185,6,shade);
     rect(x-4,y-33,193,9,roof);rect(x-4,y-33,193,2,evening?'#ce7478':'#f9b273');
     for(let j=0;j<11;j++){
      const u=x+11+j*16,col=evening&&rand()>.38?'#ffcc83':shade;
      oval(u,y-10,6,7,col);rect(u-6,y-10,12,12,col);
     }
     const tower=x+51+rand()*60;
     rect(tower,y-70,26,37,adobe);rect(tower,y-70,7,37,shade);rect(tower-2,y-61,30,2,roof);
     rect(tower-3,y-73,32,5,roof);rect(tower+3,y-78,20,5,adobe);
     for(const u of[10,19])rect(tower+u,y-56,4,12,evening?'#ffd983':shade);
    }
    for(let i=0;i<85;i++){
     const x=rand()*1024,y=361+rand()*17;
     const col=evening?'#272b43':music?'#5b7463':'#527e65';
     oval(x,y-9,2+rand()*5,9+rand()*23,col,-.06+rand()*.12);
     oval(x+8,y+2,12,5+rand()*8,col);
    }
    const shore=evening?'#272638':music?'#5a6953':'#50745f';
    c.beginPath();c.moveTo(0,373);
    for(let u=0;u<=1024;u+=2)c.lineTo(u,380+Math.sin(u*.013)*6+Math.sin(u*.064)*3+rand()*3);
    c.lineTo(1024,366);c.lineTo(0,366);c.fillStyle=shore;c.fill();
    for(let i=0;i<160;i++){
     const x=rand()*1024;
     rect(x,390+rand()*8,3+rand()*11,1,evening?'#47334e9c':'#4b776d65');
    }
    // Overhanging branches give the skyline asymmetric foreground silhouettes.
    const leaves=evening?['#202740','#302c4b','#514063']:music?['#456558','#758256','#a39651','#edb862']:['#37605a','#5b805b','#8aae61','#ccca6a'];
    for(let i=0;i<windows.length;i++){
     const side=(i+(isRear?0:1))%2?1:-1;
     c.save();c.translate(windows[i]+side*131,445);c.scale(-side,1);
     c.strokeStyle=evening?'#27253b':'#655440';c.lineWidth=8;
     c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(60,-99,21,-232);c.stroke();
     for(let n=1;n<9;n++){
      const y=-58-n*21,x=36+rand()*63;
      line(29,y+58,x,y,2,c.strokeStyle);
      for(let j=0;j<5;j++){
       const a=x+rand()*32-16,b=y+rand()*24-14;
       oval(a,b,10+rand()*10,7+rand()*8,leaves[j%2],-.35);
       for(let k=0;k<14;k++)oval(a+rand()*36-18,b+rand()*20-15,1+rand()*4,1+rand()*2,leaves[Math.floor(rand()*leaves.length)],rand()*3);
      }
     }
     c.restore();
    }
    c=surface;
   }
   function opening(x){
    c.save();c.translate(x,0);
    const arch=(r,w,col)=>{
     c.beginPath();c.moveTo(-r,428);c.lineTo(-r,296);c.arc(0,296,r,Math.PI,2*Math.PI);c.lineTo(r,428);c.closePath();
     c.lineWidth=w;c.strokeStyle=col;c.stroke();
    };
    const trim=evening?'#724751':music?'#8a5239':'#e7c495';
    arch(111,23,'#52351e30');arch(111,17,evening?'#be8d70':'#fff2d5');
    arch(111,12,panel);arch(111,3,'#d49d69');arch(104,5,trim);
    c.save();c.clip();c.clearRect(-104,192,208,236);c.restore();
    for(const dx of[-43,43]){
     rect(dx-3,294,6,136,trim);rect(dx-3,294,1.5,136,'#ffdda7');rect(dx+2,294,1.5,136,panel);
    }
    for(const y of[293,364]){
     rect(-107,y,214,6,trim);rect(-107,y,214,1.5,'#ffdda7');rect(-107,y+5,214,1.5,panel);
    }
    for(const a of[-.81,0,.81]){
     c.save();c.translate(0,294);c.rotate(a);rect(-2,-105,4,107,trim);rect(-2,-105,1,105,'#ffdda7');c.restore();
    }
    c.beginPath();c.arc(0,295,31,Math.PI,2*Math.PI);c.lineWidth=4;c.strokeStyle=trim;c.stroke();
    oval(0,295,6,6,panel);oval(0,294,4,4,'#e7b56e');
    c.restore();
   }
   rect(0,0,1024,512,plaster);
   rect(0,0,1024,430,fade(0,430,['#44312c88','#48321d16','#fff7de55','#67472c21']));
   for(let n=0;n<4500;n++)rect(rand()*1024,rand()*440,1+rand()*2,1,n%2?'#5736210e':'#ffffff24');
   rect(0,434,1024,78,panel);
   for(let n=0;n<16;n++){
    const u=n*64;
    rect(u+2,445,60,51,'#2d161343');rect(u+4,447,56,47,'#fff0be41');
    rect(u+6,449,52,43,panel);rect(u+6,449,52,43,fade(449,43,['#32110946','#efe0a50b']));
   }
   for(const y of[94,431,501]){
    rect(0,y,1024,10,panel);rect(0,y,1024,2,'#ffcf8e');rect(0,y+6,1024,1,'#ffe7b54d');
    rect(0,y+10,1024,12,fade(y+10,12,['#271e274a','#271e2700']));
   }
   if(vista) courtyard();
   for(const x of windows)opening(x);
   function finish(ctx){
    const map=new T.CanvasTexture(ctx.canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return new T.MeshBasicMaterial({map,alphaTest:.48});
   }
   return [finish(surface),vista&&finish(vista)];
  }
  function wall(w,x,z,angle,[trim,view]){
   // Stretch only the upper plaster beyond the cornice. This prevents
   // the clear colour showing above the wall on a pulled-back camera.
   const panel=new T.PlaneGeometry(w,12,1,2),uv=panel.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setY(i,Math.min(1,uv.getY(i)*2));
   const plane=mesh(panel,trim,x,6,z);plane.rotation.y=angle;
   plane.castShadow=false;plane.receiveShadow=false;
   if(view){
    // Match the courtyard's projected edges to the plaster even at an
    // oblique angle. Keep its texture in world space for window parallax.
    const height=3.75,mid=2.4375,s=Math.sin(angle),c=Math.cos(angle);
    const back=mesh(new T.PlaneGeometry(w,height),view,x-.29*s,mid,z-.29*c);
    back.name='window-view';
    back.rotation.y=angle;back.castShadow=false;back.receiveShadow=false;
    const coords=back.geometry.attributes.uv;
    windowViews.push(eye=>{
      const dx=x-eye.x,dy=mid-(eye.y??mid),dz=z-eye.z;
      const distance=-dx*s-dz*c;
      back.visible=distance>0;
      if(!back.visible)return;
      const offset=.29/Math.max(distance,1);
      back.position.set(x+offset*dx,mid+offset*dy,z+offset*dz);
      back.scale.set(1+offset,1+offset,1);
      const u=.5+offset*(dx*c-dz*s)/w,v=.5+offset*dy/height;
      for(let i=0;i<4;i++){
        coords.setXY(i,u+(i%2?.5:-.5)*back.scale.x,v+(i<2?.5:-.5)*back.scale.y);
      }
      coords.needsUpdate=true;
    });
   }
  }
  // The plaster is single-sided. Its projecting sills must also cut away
  // when orbiting behind a wall, especially at the bedroom writing desk.
  for(const x of rearWindows)windowTrim.push([box(2.95,.085,.26,wood,x,.94,-4.76),'z',-4.9]);
  const rear=bays(true),lateral=bays(false);
  wall(12,0,-4.9,0,rear);
  wall(10,-5.9,0,Math.PI/2,lateral);wall(10,5.9,0,-Math.PI/2,lateral);
  wall(12,0,4.98,Math.PI,env==='classroom'?rear:lateral);
  // A single instanced batch for cabinet trim and small wood strips.
  const details=[];
  function strip(x,y,z,w,height,d,tint){details.push([x,y,z,w,height,d,tint]);}
  // The skirting is already painted into the wall. Free-standing rails
  // here would hang in the foreground when viewing through the cutaway.
  function art(x,y,z,w,height,variant){
   const paper=texture((ctx,n)=>{
    const disc=(u,v,r,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.arc(u,v,r,0,Math.PI*2);ctx.fill();};
    const fill=variant%3;
    ctx.fillStyle=['#f2e2c4','#d7d8c1','#183e42'][fill];ctx.fillRect(0,0,n,n);
    disc(variant%2?189:343,146,88,fill===1?'#de8460':'#f4bd64');
    const colors=fill===2?['#e29259','#be5c3e','#6a7870','#213b44']:['#cf9877','#b56044','#718272','#34544f'];
    for(let i=0;i<4;i++){
     ctx.beginPath();ctx.moveTo(0,n);
     for(let j=0;j<=512;j+=4)ctx.lineTo(j,234+i*56+55*Math.sin(j*.01+variant*.82+i*.74));
     ctx.lineTo(n,n);ctx.fillStyle=colors[i];ctx.fill();
    }
    if(variant===1){
     for(let j=0;j<8;j++){
      ctx.fillStyle='#f0dab0';ctx.fillRect(60+j*52,294,50,91);
      ctx.fillStyle='#34544f';ctx.fillRect(68+j*52,333,34,52);disc(85+j*52,333,17,'#34544f');
     }
     ctx.fillStyle='#a24735';ctx.fillRect(55,276,423,24);
    }else if(variant===2){
     disc(281,312,159,'#183032');disc(281,312,58,'#ea9c52');disc(281,312,12,'#4b3b3c');
     ctx.strokeStyle='#c29d70';ctx.lineWidth=3;
     for(let k=0;k<5;k++){ctx.beginPath();ctx.arc(281,312,69+k*17,.25,2.75);ctx.stroke();}
    }else{
     ctx.strokeStyle='#163c37';ctx.lineWidth=8;
     for(let j=0;j<3;j++){
      ctx.beginPath();ctx.moveTo(66+116*j,512);ctx.quadraticCurveTo(55+98*j,280,123+j*116,181-j*28);ctx.stroke();
      for(let k=0;k<8;k++){
       const s=k%2?1:-1;ctx.beginPath();ctx.ellipse(99+j*109+27*s,211-j*21+k*26,39,13,s*-.88,0,Math.PI*2);ctx.fillStyle='#183f38';ctx.fill();
      }
     }
    }
   });
   rounded(w+.074,height+.074,.067,wood,x,y,z);
   box(w,height,.025,cream,x,y,z+.043);
   mesh(new T.PlaneGeometry(w-.075,height-.075),new T.MeshBasicMaterial({map:paper}),x,y,z+.058);
  }
  function cushion(x,y,z,tint,roll){
   const cloth=material(tint);cloth.map=fabric.map;
   const puff=rounded(.52,.51,.19,cloth,x,y,z);
   puff.rotation.set(-.20,.01,roll);
   const center=sphere(.225,cloth,x,y,z+.045);center.scale.set(1.15,1.07,.50);
   center.rotation.copy(puff.rotation);
   sphere(.023,cloth,x,y,z+.154);
  }
  function libraryShelf(x,z){
   bookshelf(x,z,env==='library'?strip:null);
   const dark='#673f2e',brass='#ce985b';
   strip(x,2.66,z,1.79,.10,.65,dark);
   strip(x,2.73,z,1.82,.04,.68,brass);
   strip(x,.105,z+.07,1.70,.20,.59,dark);
   for(const side of[-1,1])strip(x+side*.82,1.41,z+.34,.068,2.44,.085,dark);
   for(let j=0;j<5;j++){
    strip(x,.19+j*.5,z+.34,1.65,.05,.034,dark);
    strip(x,.209+j*.5,z+.36,1.65,.008,.014,brass);
   }
   // Little catalogue labels are brass insets on the lower kickplate.
   strip(x,.11,z+.38,.38,.11,.014,brass);strip(x,.11,z+.39,.31,.072,.01,'#ede1bf');
  }
  // The orbit camera can stand outside the cutaway. Keep the planks at
  // their original scale right through the foreground, even in portrait.
  const boards=env==='cinema'?material('#ffffff'):floorMaterial();
  if(evening&&env!=='cinema')boards.color.set('#9a86a2');
  if(env==='cinema'){
   const carpet=texture((c,n)=>{
    c.fillStyle='#452838';c.fillRect(0,0,n,n);c.strokeStyle='#764555';c.lineWidth=2;
    for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
     const x=i*32,y=j*32;
     c.beginPath();c.moveTo(x-16,y);c.lineTo(x,y+16);c.lineTo(x+16,y);c.lineTo(x,y-16);c.closePath();c.stroke();
     c.fillStyle='#995859';c.fillRect(x-1,y-1,3,3);
    }
   },256);
   boards.map=carpet;boards.map.wrapS=boards.map.wrapT=T.RepeatWrapping;
  }
  boards.map.repeat.set(16,20);
  const grainCtx=boards.map.image.getContext('2d');
  if(env!=='cinema')for(let n=0;n<1900;n++){
   const x=(n*173)%512,y=(n*109.39)%512;
   grainCtx.fillStyle=n%3?'#622a1011':'#ffefc828';grainCtx.fillRect(x,y,9+n%39,.77);
  }
  const floor=box(48,.14,40,boards,0,-.09,0);
  floor.castShadow=false;
  // Seen only from below. The overhead view still looks into the room.
  const ceiling=mesh(new T.PlaneGeometry(12,10),new T.MeshBasicMaterial({color:evening?'#372234':'#f6e5c9'}),0,4.88,0);
  ceiling.rotation.x=Math.PI/2;ceiling.castShadow=ceiling.receiveShadow=false;
  if(env!=='cinema')for(const z of[-3.3,0,3.3]){
   windowTrim.push([box(.22,.08,2.5,wood,-5.78,.94,z),'x',-5.9]);
  }
  plant(env==='room'?4.9:4.95,env==='room'?-2.0:-1.1,true);plant(-4.3,2.8);
  if(!evening&&env!=='library')for(const x of[-2.5,2.5])pendant(x,-.7);
  if(rugColor){
   const rug=material('#fffaf1');
   rug.map=texture((ctx,n)=>{
    ctx.fillStyle=rugColor;ctx.fillRect(0,0,n,n);
    ctx.strokeStyle='#efd7a4';
    for(const inset of[7,12,33,37]){ctx.lineWidth=inset===12?4:1.6;ctx.strokeRect(inset,inset,n-inset*2,n-inset*2);}
    ctx.translate(n/2,n/2);ctx.fillStyle='#edd4a1';
    for(let side=0;side<4;side++){
     for(let i=-11;i<=11;i++){
      ctx.save();ctx.translate(i*20,-233);ctx.rotate(Math.PI/4);
      ctx.fillRect(-3,-3,6,6);ctx.restore();
     }
     ctx.rotate(Math.PI/2);
    }
    for(const r of [86,92,158,161]){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();}
    for(let j=0;j<24;j++){ctx.rotate(Math.PI/12);ctx.beginPath();ctx.ellipse(0,-124,10,29,0,0,2*Math.PI);ctx.stroke();}
   });
   const loom=rug.map.image.getContext('2d');
   loom.resetTransform();
   for(let j=0;j<512;j+=2){
    loom.fillStyle=j%4?'#feeec612':'#2b241709';loom.fillRect(0,j,512,.8);
    loom.fillRect(j,0,.8,512);
   }
   const large=o.participants?.length>=3;
   const mat=mesh(new T.PlaneGeometry(large?(music?7.6:6.05):music?5.6:4.6,large?5.3:music?4.5:3.65),rug,0,-.010,large?.82:music?.93:1.02);
   mat.rotation.x=-Math.PI/2;mat.castShadow=false;
  }
  if(!evening){
   // Soft light pools move with the floor during orbit. A single decal keeps the
   // shadows legible without adding dynamic spotlights or a new postprocess pass.
   const sun=texture((ctx,n)=>{
    ctx.fillStyle='#ffe69e';ctx.shadowBlur=7;ctx.shadowColor='#ffcf8f';ctx.transform(1,-.36,0,1,0,175);
    for(const row of[16,177,338])for(let i=0;i<3;i++)for(let j=0;j<2;j++){
     ctx.globalAlpha=.58-.1*i;ctx.fillRect(8+i*137,row+j*46,126,42);
    }
   });
   const glow=mesh(new T.PlaneGeometry(10.9,9.5),new T.MeshBasicMaterial({map:sun,transparent:true,opacity:.50,depthWrite:false}),-.28,.001,.15);
   glow.rotation.x=-Math.PI/2;glow.castShadow=false;
  }
  if(env==='kitchen'){
   // Flush units along the tile wall. Stove and sink are separated by a
   // dry counter; the island in front stays clear for the cooking motion.
   const tiles=material('#ffffff');
   tiles.map=texture((c,n)=>{
    c.fillStyle='#c7bda9';c.fillRect(0,0,n,n);
    for(let i=0;i<20;i++)for(let j=0;j<7;j++){
     c.fillStyle=['#fffae9','#d7e8d9','#eee5cd','#fff7df'][(i*13+j*41)%4];
     c.fillRect(i*n/20,j*n/7,n/20-1.7,n/7-4);
    }
   });
   mesh(new T.PlaneGeometry(5.72,1.44),tiles,-1.79,1.70,-4.854);
   const sage='#769487',iron='#36454a',brass='#d59c53';
   strip(-1.8,.467,-4.303,5.67,.974,1.14,'#83573c');
   strip(-1.8,1,-4.298,5.8,.10,1.19,'#f5e7d0');
   h.solid?.(-1.8,-4.298,5.8,1.19);
   for(let i=0;i<4;i++){
    const x=-3.9+i*1.4;
    if(i===0){
     // Vent hood, inset window, oven door and controls.
     strip(x,2.68,-4.646,.74,.858,.482,iron);
     strip(x,2.281,-4.455,1.37,.18,.846,iron);
     strip(x,2.219,-4.03,1.31,.045,.026,brass);
     strip(x,.55,-3.711,1.311,.813,.084,iron);
     strip(x,.47,-3.658,1.09,.46,.032,'#242834');
     strip(x,.752,-3.612,.983,.05,.099,'#d5cab6');
     strip(x,1.061,-4.255,1.18,.022,.884,iron);
     for(const dx of[-.31,.31])for(const dz of[-.209,.209]){
      const burner=mesh(new T.TorusGeometry(.158,.011,6,24),metal,x+dx,1.082,-4.255+dz);
      burner.rotation.x=Math.PI/2;
     }
     for(const dx of[-.42,-.14,.14,.42])cylinder(.049,.049,.069,cream,x+dx,.88,-3.644).rotation.x=Math.PI/2;
     continue;
    }
    strip(x,2.65,-4.645,1.38,.85,.468,'#5f7e74');
    for(const s of [-1,1]){
     strip(x+.344*s,2.65,-4.392,.671,.824,.065,'#9eb79b');
     strip(x+.11*s,2.351,-4.35,.089,.041,.054,brass);
     strip(x+.344*s,.539,-3.71,.662,.8,.094,i===2?sage:'#b48255');
     strip(x+.11*s,.788,-3.642,.096,.045,.068,brass);
    }
   }
   // Dark inset and steel lip; the tap rises from the ledge behind it.
   strip(-1.1,1.058,-4.13,1.065,.021,.693,'#859799');
   strip(-1.1,1.07,-4.13,.96,.014,.586,'#495c62');
   curve([[-1.1,1.05,-4.59],[-1.1,1.46,-4.59],[-1.1,1.54,-4.39],[-1.1,1.44,-4.23]],.029,metal);
   cylinder(.064,.074,.08,metal,-1.1,1.09,-4.59);
   const pantry=material('#f7ddab');
   for(let i=0;i<3;i++){
    const x=.008+i*.309,height=.26+i*.042;
    cylinder(.119,.114,height,pantry,x,1.05+height/2,-4.251);
    cylinder(.121,.121,.041,wood,x,1.067+height,-4.251);
    strip(x,1.18,-4.135,.137,.077,.02,sage);
   }
   // A brass utensil rail with three suspended wooden ladles.
   strip(-2.51,1.968,-4.63,1.155,.034,.045,brass);
   for(const side of[-1,1])strip(-2.51+side*.529,1.968,-4.745,.047,.046,.23,iron);
   for(let j=0;j<3;j++){
    const x=-2.855+j*.34;
    strip(x,1.749,-4.60,.037,.454,.051,'#a46442');
    sphere(.094,j===0?metal:wood,x,1.47,-4.599).scale.set(.72,1.18,.394);
   }
   rounded(1.18,2.56,1.012,cream,4.48,1.282,-4.271);
   strip(4.48,1.852,-3.757,1.176,.027,.041,iron);
   for(const [y,h] of [[1.359,.48],[2.141,.306]]){
    strip(4.056,y,-3.69,.057,h,.072,iron);
    for(const s of[-1,1])strip(4.056,y+s*(h-.051)/2,-3.737,.057,.051,.098,iron);
   }
   for(const s of[-1,1]){
    strip(4.656+s*.135,1.397+s*.204,-3.752,.233,.319,.029,s===1?'#e89a73':'#a7b98d');
    sphere(.038,metal,4.656+s*.135,1.51+s*.204,-3.732);
   }
   plant(2.37,-3.88,true);
  }
  if(env==='studio'){
   libraryShelf(-4.7,-3.1);
   for(const x of[-2.4,0,2.4]){art(x,2.47,-4.74,1.35,x===0?1.66:1.34,x===0?1:x>0?2:0);rounded(1.45,.07,.60,wood,x,.84,-3.65);for(const dx of[-.55,.55])box(.05,.82,.05,metal,x+dx,.41,-3.65);for(let n=0;n<3;n++){const pot=cylinder(.07+n*.015,.06,.18+n*.04,terracotta,x-.32+n*.3,1.0,-3.65);}}
  }
  if(music){
   // A walnut listening cabinet, a pair of brass-trimmed monitors and record sleeves.
   const walnut=material('#754437'),brass=material('#d6aa5d'),ink=material('#263638');
   brass.metalness=.55;brass.roughness=.36;
   rounded(3.32,.68,.68,walnut,-3.18,.50,-3.45);
   rounded(3.46,.085,.77,wood,-3.18,.87,-3.45);
   for(const x of[-4.55,-1.81])box(.12,.18,.53,walnut,x,.08,-3.45);
   for(const x of[-4.2,-3.18,-2.16]){
    rounded(.97,.54,.05,wood,x,.50,-3.09);box(.28,.035,.042,brass,x,.66,-3.05);
   }
   for(const x of[-4.44,-1.93]){
    rounded(.59,.89,.45,walnut,x,1.36,-3.43);rounded(.54,.84,.035,ink,x,1.36,-3.195);
    for(const [y,r] of [[1.20,.19],[1.60,.095]]){
     mesh(new T.CircleGeometry(r,36),brass,x,y,-3.17);
     mesh(new T.CircleGeometry(r*.87,36),metal,x,y,-3.164);
     mesh(new T.CircleGeometry(r*.43,36),ink,x,y,-3.159);
    }
   }
   rounded(1.15,.105,.56,ink,-3.2,.96,-3.41);
   cylinder(.255,.255,.03,brass,-3.32,1.026,-3.41);
   cylinder(.247,.247,.019,ink,-3.32,1.049,-3.41);
   cylinder(.082,.082,.005,terracotta,-3.32,1.062,-3.41);
   box(.028,.022,.36,cream,-2.88,1.069,-3.41).rotation.y=-.42;
   const record=texture((ctx,n)=>{
    ctx.fillStyle='#163a3e';ctx.fillRect(0,0,n,n);
    ctx.fillStyle='#eaa563';ctx.beginPath();ctx.arc(275,203,128,0,2*Math.PI);ctx.fill();
    ctx.lineWidth=6;ctx.strokeStyle='#ffe2a0';
    for(let j=0;j<10;j++){
     ctx.beginPath();ctx.moveTo(0,118+j*19);
     ctx.bezierCurveTo(227,102+j*13,176,437+j*11,512,285+j*19);ctx.stroke();
    }
   });
   box(.85,1.21,.06,walnut,-1.9,2.37,-4.8);
   mesh(new T.PlaneGeometry(.76,1.12),new T.MeshBasicMaterial({map:record}),-1.9,2.37,-4.76);
   art(1.9,2.37,-4.8,.78,1.14,2);
   for(const x of[-4.2,-2.16]){
    strip(x,.49,-3.057,.91,.469,.025,'#67412d');
    for(let j=0;j<17;j++)strip(x-.419+j*.052,.49,-3.036,.03,.452,.024,'#aa704a');
   }
   for(let j=0;j<4;j++){
    const u=-3.62+.233*j;
    strip(u,.47,-3.044,.205,.329,.03,['#415f5c','#cd9b65','#aa5e42','#29494f'][j]);
    strip(u,.56,-3.026,.148,.026,.012,'#eac490');
   }
   // A branching ficus in a glazed, tapered pot. Its flexible leaves
   // share one gently folded mesh, including the lighter new growth.
   const px=-4.97,pz=-1.76;
   cylinder(.295,.195,.46,cream,px,.235,pz);
   for(const y of[.418,.47])cylinder(.31,.31,.022,brass,px,y,pz);
   cylinder(.278,.278,.012,walnut,px,.464,pz);
   curve([[px,.42,pz],[px-.11,1.1,pz],[px+.04,1.91,pz]],.031,walnut);
   const blade=new T.SphereGeometry(1,10,8),points=blade.attributes.position;
   for(let j=0;j<points.count;j++){
    const u=points.getX(j),v=points.getY(j);
    points.setXYZ(j,u*.093*(1-v*.27),v*.205,.012*points.getZ(j)+.038*Math.abs(u)-.071*v*v);
   }
   blade.computeVertexNormals();
   const leaves=new T.InstancedMesh(blade,material('#ffffff'),48);
   const leafPose=new T.Object3D(),pigment=new T.Color();
   for(let j=0;j<8;j++){
    const a=j*2.4,r=.39-j*.026,b=.84+j*.149;
    const x=px+Math.cos(a)*r,z=pz+Math.sin(a)*r;
    curve([[px-.07,b-.28,pz],[x,b,z]],.011,walnut);
    for(let k=0;k<6;k++){
     const yaw=a+k*2.4,scale=.82+.23*Math.sin(yaw*7);
     leafPose.position.set(x+.13*Math.sin(yaw),b+.062*k,z+.13*Math.cos(yaw));
     leafPose.rotation.set(1.77-k*.24,yaw,.29*Math.sin(yaw),'YXZ');
     leafPose.scale.setScalar(scale);leafPose.updateMatrix();
     leaves.setMatrixAt(j*6+k,leafPose.matrix);
     leaves.setColorAt(j*6+k,pigment.set(['#456854','#739257','#61805c','#96aa60'][(k+2*j)%4]));
    }
   }
   leaves.receiveShadow=true;world.add(leaves);
  }
  if(env==='yoga-studio'||env==='dance-studio'){
   const yoga=env==='yoga-studio';
   if(yoga){
    // Reserve the windows for natural light and leave the centre clear.
    // Low storage holds rolled mats, foam blocks and folded towels.
    for(const side of[-1,1]){
     const x=side*3.37;
     strip(x,.389,-4.2,2.41,.82,.57,'#997252');
     strip(x,.393,-3.901,2.25,.643,.035,'#604537');
     strip(x,.82,-4.126,2.49,.07,.81,'#d8ac74');
     for(const s of[-1,0,1])strip(x+.565*s,.406,-3.797,.042,.66,.20,'#bf855b');
     for(let i=0;i<4;i++){
      const u=x-.846+i*.564;
      const mat=bookColors[(i+(side>0?2:0))%4];
      cylinder(.215,.215,.428,mat,u,.39,-3.739).rotation.x=Math.PI/2;
      cylinder(.073,.073,.020,wood,u,.39,-3.518).rotation.x=Math.PI/2;
     }
     for(let n=0;n<6;n++)strip(x-.78+Math.floor(n/3)*.37,.92+n%3*.13,-4,.324,.13,.278,n%2?'#dc9e71':'#b68266');
     for(let j=0;j<3;j++)rounded(.635,.099,.39,j%2?fabric:cream,x+.52,.91+.115*j,-4);
    }
    plant(-1.36,-3.78,true);plant(1.36,-3.78,true);
   }else{
    const mirror=material('#ecfcff');mirror.metalness=.22;mirror.roughness=.26;
    mirror.map=texture((ctx,n)=>{
     const g=ctx.createLinearGradient(0,0,0,n);
     for(const [y,col] of [[0,'#91afb8'],[.62,'#ede6db'],[.63,'#bb9987'],[1,'#e2be94']])g.addColorStop(y,col);
     ctx.fillStyle=g;ctx.fillRect(0,0,n,n);
     ctx.fillStyle='#fffaed99';
     for(let i=0;i<3;i++){
      const x=85+i*170;
      ctx.beginPath();ctx.arc(x,146,48,Math.PI,2*Math.PI);ctx.lineTo(x+48,278);ctx.lineTo(x-48,278);ctx.fill();
      ctx.fillStyle='#c0b9ae';ctx.fillRect(x-2,98,4,180);ctx.fillRect(x-48,146,96,4);ctx.fillStyle='#fffaed99';
     }
     ctx.transform(1,0,-.45,1,0,0);ctx.fillStyle='#ffffff42';
     for(const x of[122,225,536])ctx.fillRect(x,0,x===225?14:84,n);
    });
    for(const x of[-3.21,0,3.21]){
     strip(x,1.82,-4.785,3.21,3.34,.219,'#8d5d47');
     box(3.158,3.24,.05,mirror,x,1.82,-4.646);
    }
    for(const x of[-4.18,-1.4,1.4,4.18]){
     cylinder(.035,.035,1.39,metal,x,.675,-3.93);
     cylinder(.161,.161,.043,metal,x,.001,-3.93);
    }
    for(const y of[1.09,1.39])cylinder(.042,.042,9.24,wood,0,y,-3.93).rotation.z=Math.PI/2;
    // Speakers sit at either end of the barre, outside the dance floor.
    for(const x of[-4.93,4.93]){
     strip(x,.58,-3.34,.51,1.20,.47,'#3e3841');
     for(const y of[.36,.896]){
      cylinder(.178,.178,.043,metal,x,y,-3.092).rotation.x=Math.PI/2;
      cylinder(.08,.08,.044,wood,x,y,-3.071).rotation.x=Math.PI/2;
     }
    }
   }
  }
  if(env==='shops'||env==='bookshop'){
   const books=env==='bookshop',oak='#8b5942',maple='#d29666',brass='#be8a51';
   if(books){
    for(const x of[-4.4,-2.5,2.5,4.4])libraryShelf(x,-3.88);
    bench(0,-3.5);
    cushion(-.62,1.07,-3.60,'#d78156',.12);
   }else{
    // A campus gift shop. Fitted cabinets and a backboard hold the displays.
    // Small folded goods, ribbons and labels share the room's instance batch.
    const colors=['#689589','#bd6d52','#f7ce75','#7587a1','#d99787','#ecdfb4'];
    for(const [row,x] of [-4.19,-1.4,1.4,4.19].entries()){
     strip(x,1.61,-4.788,2.73,3.26,.14,'#b78058');
     strip(x,1.62,-4.702,2.54,3.06,.04,'#f1ce9e');
     for(const s of [-1,1])strip(x+s*1.318,1.62,-4.448,.087,3.28,.67,oak);
     strip(x,.393,-4.35,2.63,.826,.85,oak);
     for(const side of [-1,1]){
      strip(x+side*.637,.432,-3.913,1.247,.69,.053,'#bc7652');
      strip(x+side*.206,.62,-3.868,.088,.052,.08,'#f2c883');
     }
     for(const y of [.85,1.65,2.42,3.25]){
      strip(x,y,-4.39,2.77,.09,.97,oak);
      strip(x,y,-3.89,2.79,.072,.042,maple);
     }
     for(let i=0;i<3;i++){
      const u=x+(i-1)*.793;
      for(let f=0;f<2+(i+row)%3;f++){
       strip(u,.961+f*.132,-4.267,.625,.132,.501,colors[(i+row+f)%6]);
       strip(u+.15,.961+f*.132,-4.01,.056,.047,.014,'#fff4dd');
      }
      const boxColor=colors[(row*2+i)%6],h=.35+((i+row)%2)*.115;
      strip(u,1.695+h/2,-4.27,.529,h,.48,boxColor);
      strip(u,1.74+h,-4.27,.56,.09,.503,boxColor);
      strip(u,1.74+h/2,-4.014,.079,h+.09,.018,'#fff2d9');
      strip(u,1.79+h,-4.27,.079,.03,.515,'#fff2d9');
      strip(u,2.697,-4.28,.46,.464,.27,colors[(i+2*row+4)%6]);
      const loop=mesh(new T.TorusGeometry(.116,.014,6,18,Math.PI),wood,u,2.927,-4.255);
      loop.castShadow=false;
      strip(u,2.703,-4.139,.15,.084,.015,'#fff3da');
      strip(u,1.639,-3.86,.23,.074,.026,brass);
     }
     h.solid?.(x,-4.36,2.79,1);
    }
   }
   // A supported checkout, with a stand tilted towards the shopkeeper.
   const x=4.04,z=1.36;
   rounded(1.46,1.02,.81,wood,x,.49,z);
   rounded(1.53,.078,.904,cream,x,1.043,z);
   strip(x,1.109,z,.42,.048,.25,oak);
   strip(x,1.202,z,.076,.188,.065,metal.color);
   box(.5,.31,.062,metal,x,1.363,z).rotation.x=-.17;
   box(.423,.246,.066,glass,x,1.363,z).rotation.x=-.17;
   for(let i=0;i<21;i++)strip(x-.68+i*.068,.511,z+.406,.019,.901,.048,oak);
   plant(-4.57,.57,true);
  }
  if(env==='workshop'){
   // A shared project bench with filing drawers, a parts rack and a
   // project plan. The preview on the monitor matches the pinned sketch.
   const ink='#355760',mint='#77a399',gold='#d3974d',coral='#cc7058';
   const puzzle=o.motion==='puzzle';
   function landscape(c,x,y,w,d){
    c.fillStyle='#f5d399';c.fillRect(x,y,w,d);
    c.fillStyle=coral;c.beginPath();c.arc(x+w*.68,y+d*.32,d*.21,0,Math.PI*2);c.fill();
    [mint,ink].forEach((tint,i)=>{
     c.fillStyle=tint;c.beginPath();c.moveTo(x,y+d);
     for(let j=0;j<=32;j++)c.lineTo(x+j*w/32,y+d*(.57+i*.21+.15*Math.sin(j*.18+i*3)));
     c.lineTo(x+w,y+d);c.fill();
    });
   }
   studyPanel(4.55,1.96,-.55,2.48,-4.88,(c,w,d)=>{
    c.fillStyle='#c89264';c.fillRect(0,0,w,d);
    for(let i=0;i<1000;i++){
     c.fillStyle=i%2?'#8d573448':'#ffe7ab42';c.fillRect(i*311%w,i*173%d,3,3);
    }
    function pin(x,y,width,height,tilt,tint,draw){
     c.save();c.translate(x,y);c.rotate(tilt);
     c.fillStyle='#55322a55';c.fillRect(4,6,width,height);
     c.fillStyle=tint;c.fillRect(0,0,width,height);draw();
     c.fillStyle=coral;c.beginPath();c.arc(width/2,6,6,0,Math.PI*2);c.fill();c.restore();
    }
    pin(35,56,270,188,-.06,'#fff7dd',()=>landscape(c,14,17,242,150));
    pin(338,34,154,238,.04,'#fffaec',()=>{
     c.strokeStyle=ink;c.lineWidth=5;c.strokeRect(18,23,118,192);
     c.fillStyle=mint;c.fillRect(31,41,92,74);
     c.fillStyle=ink;
     for(let i=0;i<3;i++)c.fillRect(31,133+16*i,88-i*11,6);
     c.fillStyle=coral;c.fillRect(31,183,68,18);
    });
    for(let i=0;i<4;i++)pin(535+i%2*105,49+Math.floor(i/2)*116,88,86,Math.sin(i*4)*.1,
     ['#f3d482','#acd1bf','#efafa0','#c3dce7'][i],()=>{
      c.fillStyle='#405864aa';for(const j of [0,1,2])c.fillRect(14,24+j*12,56-j*8,4);
     });
   },0,'#86563a');
   h.solid?.(-1.75,-4.04,6.68,1.02);
   box(6.68,.10,1.02,wood,-1.75,.95,-4.04);
   for(const x of[-4.52,-1.75,1.02]){
    box(.84,.92,.84,metal,x,.44,-4.04);
    for(const y of[.16,.45,.74]){
     strip(x,y,-3.60,.78,.25,.05,mint);strip(x,y+.04,-3.556,.21,.035,.04,'#e3c188');
    }
   }
   for(const y of[2.43,3.01]){
    strip(-4.03,y,-4.68,1.75,.075,.44,'#aa7249');
    for(let i=0;i<3;i++){
     const x=-4.56+i*.53;
     strip(x,y+.188,-4.67,.46,.30,.36,[mint,gold,coral][(i+(y>3?2:0))%3]);
     strip(x,y+.217,-4.482,.21,.08,.017,'#fff2d7');
    }
   }
   if(!puzzle){
    strip(-3.45,1.025,-4.18,.65,.05,.38,ink);strip(-3.45,1.15,-4.18,.15,.22,.10,ink);
    rounded(1.49,.88,.10,metal,-3.45,1.69,-4.18);
    studyPanel(1.4,.78,-3.45,1.69,-4.125,(c,w,d)=>{
     c.fillStyle='#233d50';c.fillRect(0,0,w,d);landscape(c,202,39,162,130);
     for(let i=0;i<10;i++){
      const x=14+(i%4)*10;
      c.fillStyle=[mint,'#f7ba81','#add2ee'][i%3];c.fillRect(x,22+18*i,40+i%3*12,7);
      c.fillStyle='#f6e2ba';c.fillRect(x+51+i%3*12,22+18*i,50-i%4*8,7);
     }
    });
    strip(-3.45,1.02,-3.76,.77,.04,.27,ink);
   }else stack(-3.45,1,-4.04,3);
   stack(.9,1,-4.04,3);stack(-1.67,1,-4.06,2);
   cylinder(.12,.10,.25,terracotta,-2.37,1.125,-4.09);
   for(let i=0;i<3;i++)strip(-2.42+i*.05,1.32,-4.09,.025,.20+i*.06,.025,[gold,ink,mint][i]);
  }
  // Keep diagrams on single-sided panels. The camera can look into the
  // room through the backs of these walls without seeing floating frames.
  function studyPanel(w,height,x,y,z,draw,yaw=0,frame){
   const canvas=document.createElement('canvas');
   canvas.width=w>2?768:384;canvas.height=Math.round(canvas.width*height/w);
   const c=canvas.getContext('2d');
   c.save();draw(c,canvas.width,canvas.height);c.restore();
   if(frame){
    c.strokeStyle=frame;c.lineWidth=canvas.width*.11/w;
    c.strokeRect(0,0,canvas.width,canvas.height);
   }
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   const face=mesh(new T.PlaneGeometry(w,height),new T.MeshBasicMaterial({map}),x,y,z);
   face.rotation.y=yaw;face.castShadow=false;face.receiveShadow=false;
   return face;
  }
  function stack(x,y,z,count){
   for(let i=0;i<count;i++){
    const cover=['#4f7773','#bb6551','#d2a060'][i%3],u=x+(i%2)*.04;
    strip(u,y+.035,z,.40,.07,.28,cover);
    strip(u,y+.035,z+.01,.37,.045,.27,'#f6e6bf');
    y+=.07;
   }
  }
  if(env==='classroom'){
   // The occupied desks face +Z. Keep the chalk rail in the same single-
   // sided panel as the writing so an orbit outside the wall sees through it.
   studyPanel(4.52,1.96,0,2.33,4.94,(c,w,d)=>{
    c.fillStyle='#955e3b';c.fillRect(0,0,w,d);
    c.fillStyle='#34544c';c.fillRect(10,10,w-20,d-26);
    c.fillStyle='#dcc290';c.fillRect(0,d-20,w,6);
    c.fillStyle='#fff6d9';c.fillRect(156,d-26,31,6);c.fillRect(195,d-26,16,6);
    c.fillStyle='#ba7655';c.fillRect(635,d-37,62,17);
    c.strokeStyle='#fff6d9';c.lineWidth=2;
    c.beginPath();c.moveTo(270,157);c.lineTo(734,157);c.moveTo(310,40);c.lineTo(310,278);c.stroke();
    c.font='23px Georgia';c.fillStyle='#fff6d9';
    c.fillText('0',290,185);c.fillText('π',502,185);c.fillText('2π',692,185);
    for(const i of[0,1]){
     c.strokeStyle=c.fillStyle=i?'#ffb99b':'#f4db80';
     c.font='italic 36px Georgia';c.fillText(i?'y = cos x':'y = sin x',48,114+i*66);
     c.lineWidth=3;c.beginPath();
     for(let x=0;x<=400;x+=2)c.lineTo(310+x,157-96*Math.sin(x*Math.PI/200+i*Math.PI/2));
     c.stroke();
    }
   },Math.PI).name='classroom-chalkboard';
   // Matching lesson prints on the back wall, with a clock in the aisle.
   for(const side of[-1,1]){
    const x=side*1.28;
    studyPanel(1.92,1.62,x,2.34,-4.88,(c,w,d)=>{
     c.fillStyle=side<0?'#34574e':'#ffedca';c.fillRect(0,0,w,d);
     c.translate(w/2,d/2);c.lineWidth=4;
     c.strokeStyle=side<0?'#edd5af':'#38675f';
     c.beginPath();c.moveTo(-158,0);c.lineTo(158,0);c.moveTo(0,-128);c.lineTo(0,128);c.stroke();
     if(side<0){
      c.beginPath();c.arc(0,0,106,0,Math.PI*2);c.stroke();
      c.fillStyle='#f5c27d88';c.strokeStyle='#ffcf83';c.lineWidth=7;
      c.beginPath();c.moveTo(0,0);c.lineTo(70,-80);c.lineTo(70,0);c.closePath();c.fill();c.stroke();
     }else for(const i of[0,1]){
      c.strokeStyle=i?'#c46349':'#447a72';c.lineWidth=7;c.beginPath();
      for(let u=-150;u<=150;u++)c.lineTo(u,-87*Math.sin(u*Math.PI/136+i*Math.PI/2));
      c.stroke();
     }
    },0,'#9c663d');
   }
   const clock=texture(c=>{
    c.translate(64,64);
    c.fillStyle='#fff4d9';c.fillRect(-64,-64,128,128);
    c.strokeStyle='#965e42';c.lineWidth=11;c.beginPath();c.arc(0,0,59,0,Math.PI*2);c.stroke();
    c.fillStyle=c.strokeStyle='#384b45';
    for(let i=0;i<12;i++){c.fillRect(-2,-49,4,8);c.rotate(Math.PI/6);}
    c.lineWidth=6;c.beginPath();c.moveTo(-22,-13);c.lineTo(0,0);c.lineTo(29,-18);c.stroke();
   },128);
   mesh(new T.CircleGeometry(.35,32),new T.MeshBasicMaterial({map:clock}),0,3.67,-4.88);
   for(const x of[-3.32,-1.56,1.56,3.32]){
    const seat=-2.96,desk=seat+.81,frame='#455650',oak='#ad7751';
    h.solid?.(x,desk,1.27,.78);h.solid?.(x,seat,.63,.67);
    box(1.27,.08,.78,wood,x,1,desk).name='spare-desktop';
    strip(x,.46,seat,.60,.12,.58,oak);
    strip(x,.95,seat-.28,.60,.32,.065,oak);
    for(const s of[-1,1]){
     for(const end of[-1,1])strip(x+s*.51,.47,desk+end*.28,.055,.98,.055,frame);
     strip(x+s*.23,.19,seat+.21,.05,.42,.05,frame);
     strip(x+s*.23,.44,seat-.24,.05,.92,.05,frame);
    }
    if(x<0||x>3)stack(x+.23,1.04,desk,x< -3?2:1);
   }
  }
  if(env==='memory-room'){
   libraryShelf(-4.6,-3.1);
   if(!(o.decor||[]).some(entry=>entry.object==='poster'))art(0,2.48,-4.75,2.22,1.49,1);
   const sofa=material('#b3bf9e');sofa.map=fabric.map;
   rounded(3.4,.34,1,sofa,0,.4,-2.7);rounded(3.4,.85,.24,sofa,0,.95,-3.15);
   for(const side of[-1,1]){
    rounded(1.39,.15,.84,sofa,side*.715,.635,-2.63);
    cushion(side*1.1,.976,-2.87,side===1?'#bd7654':'#f3d597',side*.18);
   }
   for(const x of[-1.6,1.6])box(.25,.75,1.1,sofa,x,.7,-2.7);
   box(2.1,.10,1.05,wood,0,.6,-.8);for(const x of[-.9,.9])for(const z of[-1.2,-.4])box(.06,.55,.06,metal,x,.28,z);
   box(4.3,.025,2.5,material('#d9c6a6'),0,.02,-1.2);
   for(const [i,d]of (o.decor||[]).slice(0,5).entries()){const x=-2.4+i*1.15;
    if(d.object==='plant')plant(x,-3.8,true);
    else if(d.object==='books'){for(let j=0;j<4;j++)box(.5,.065,.32,material(['#879c8a','#c8ad88','#e3dac4','#a2b5bb'][j]),x,.73+j*.065,-.8);}
    else if(d.object==='mug'){cylinder(.12,.1,.23,cream,x,.77,-.8);cylinder(.095,.095,.005,material('#5c4030'),x,.89,-.8);}
    else if(d.object==='poster'){box(.86,1.04,.04,wood,x,2.43,-4.65);box(.75,.93,.045,material('#c5d5c4'),x,2.43,-4.62);sphere(.19,material('#d9af7a'),x,2.55,-4.58);}
   }
  }
  if(env==='boardgame'){
   libraryShelf(-4.6,-3.1);bench(3.8,-2.5);art(0,2.3,-4.67,2.14,1.38,1);
  }
  if(env==='room'){
   // A furnished virtual EVGR room, inspired by its public furnishing list, not an actual room survey.
   const {BED:bed,ROOM:{standing,desk}}=ParallelSceneLayout;
   const resting=!o.manual&&['sleep','nap','rest'].includes(o.kind);
   const writing=!o.manual&&['study','class','journal'].includes(o.kind);
   const floor=-.02,brass=material('#d6a766'),sage=material('#678575');
   const decor=(o.roomDecor||[]).slice(0,12).filter(d=>d&&Number.isFinite(Number(d.x))&&Number.isFinite(Number(d.z)));
   // Keep the route to the door, the standing row and the two ends of the
   // bed clear. These extra margins constrain decor, never avatar movement.
   const reserved=[
    [standing.x,-.36,1.52,7.28],[-3.7,standing.z,4.2,1.60],
    [0,-2.41,5.45,1.5],[0,2.65,2.70,1.50],
    [2.9,-.29,1.10,1.02],[-4.8,-3.285,1.71,.65],
    [4.9,-2,1.152,1.056],[-4.3,2.8,.72,.66]
   ];
   function furniture(x,z,w,d){
    reserved.push([x,z,w,d]);h.solid?.(x,z,w,d);
   }
   bookshelf(-4.8,-3.358,strip);
   strip(-4.8,2.67,-3.30,1.71,.06,.64,'#84583b');
   strip(-4.8,.08,-3.28,1.62,.20,.53,'#85573d');

   // Only the fixtures attached to the back wall cut away with it.
   // Keep the freestanding shelf and the doormat visible on either side.
   const wallStart=world.children.length;
   const curtain=material('#ffffff');curtain.alphaTest=.5;
   curtain.map=texture((ctx,n)=>{
    ctx.fillStyle='#a67b49';ctx.fillRect(6,11,n-12,7);
    for(const side of[-1,1]){
     ctx.save();ctx.translate(side===1?n:0,0);ctx.scale(-side,1);
     ctx.fillStyle='#ca9859';ctx.beginPath();ctx.arc(9,14,8,0,Math.PI*2);ctx.fill();
     for(let i=0;i<5;i++){
      const x=17+i*14;
      ctx.fillStyle='#946d3a';ctx.fillRect(x+5,9,5,25);
      const pleat=ctx.createLinearGradient(x,0,x+14,0);
      pleat.addColorStop(0,'#d0b698');pleat.addColorStop(.6,'#fff5df');pleat.addColorStop(1,'#e2d4bc');
      ctx.fillStyle=pleat;ctx.fillRect(x,24,14,n-27);
      ctx.fillStyle='#8da495';ctx.fillRect(x,n-32,14,12);
     }
     ctx.restore();
    }
   });
   mesh(new T.PlaneGeometry(3.30,2.79),curtain,3.8,2.38,-4.65).castShadow=false;
   const posters=decor.filter(d=>d.object==='poster');
   const memories=(o.mementos||[]).slice(0,3);
   if(!posters.length)art(.50,2.49,-4.867,1.96,1.34,1);
   // Each row of the room editor gets a different row of frames. Allow a
   // fourth row for older saves and keep all frames off the door and glass.
   const slots=[2,2.80,3.60,4.40].flatMap((y,row)=>[-.46,.50,1.46].map((x,col)=>[x,y,(row*3+col)%4]));
   for(const d of posters){
    const dist=([x,y])=>(x-.50-d.x*.565)**2+(y-2.8+d.z*.47)**2;
    slots.sort((a,b)=>dist(a)-dist(b));
    const [x,y,style]=slots.shift();
    if(style===0)framedPrint(x,y,-4.878);
    else art(x,y,-4.867,.786,.586,style-1);
   }
   if(memories.length){
    box(2.95,.07,.24,wood,.50,1.04,-4.78);
    for(const [i,m] of memories.entries()){
     const x=.50+(i-(memories.length-1)/2)*.96;
     box(.88,.54,.055,wood,x,1.345,-4.855);
     box(.80,.46,.012,bookColors[i],x,1.345,-4.823);
     sign(String(m.title||'').slice(0,28),x,1.345,-4.815,.745);
    }
   }
   // Matching jambs in the occupied room and during takeover. Only the
   // interactive exit gets a sign, and its collision face stays at -4.24.
   const entry=standing.x;
   box(1.74,2.65,.51,material('#776047'),entry,1.305,-4.645);
   rounded(1.51,2.52,.13,sage,entry,1.26,-4.36);
   const inset=material('#769482');
   for(const y of [.61,1.68])rounded(1.23,y>1?1.08:.74,.045,inset,entry,y,-4.273);
   h.solid?.(entry,-4.35,1.74,.22);h.solid?.(entry+.53,-4.17,.13,.13);
   box(.07,.07,.13,brass,entry+.53,1.13,-4.235);
   sphere(.065,brass,entry+.53,1.13,-4.17);
   if(o.manual&&o.position)sign(o.language==='en'?'EXIT   •   EVGR':'出门   ·   EVGR',entry,1.77,-4.247,1.1);
   for(const part of world.children.slice(wallStart))windowTrim.push([part,'z',-4.9]);
   box(1.63,.057,.79,material('#b07048'),entry,.0085,-3.77);
   for(let i=0;i<7;i++)box(1.37,.0016,.018,cream,entry,.037,-4.05+i*.092);

   // Embed the weave in the rug, with a small depth offset for its top face.
   box(3.1,.0505,4.3,fabric,0,.00525,.4);
   for(let n=0;n<13;n++)box(2.95,.0016,.017,cream,0,.0305,-1.50+n*.31);
   for(const x of[-1.44,1.44])for(let n=0;n<14;n++)box(.14,.0016,.016,cream,x,.0305,-1.56+n*.3);
   rounded(2,.95,.13,wood,0,.50,-1.45);rounded(1.86,.72,.09,fabric,0,.59,-1.37);
   const deskTop=writing?1.08:1.055;
   box(1.3,.07,writing?.95:.6,wood,desk.x,deskTop-.035,-3.5);
   for(const x of[3.05,4.15]){
    const height=deskTop-.07-floor;
    box(.06,height,.5,metal,x,floor+height/2,-3.5);
   }
   if(!writing){
    box(.46,.025,.32,metal,3.55,deskTop+.0125,-3.43);
    const lid=box(.46,.29,.018,metal,3.55,deskTop+.167,-3.606);
    lid.rotation.x=-.12;
    mesh(new T.PlaneGeometry(.41,.24),glass,0,0,.010,lid);
   }
   furniture(desk.x,-3.5,1.3,writing?.95:.66);
   furniture(desk.x,desk.z,.72,.68);
   rounded(.60,.07,.56,wood,desk.x,.44,desk.z);rounded(.56,.05,.52,fabric,desk.x,.486,desk.z);
   rounded(.58,.62,.08,fabric,desk.x,.87,-2.35);
   for(const x of[3.36,3.84]){
    box(.05,.45,.05,metal,x,.205,-2.88);
    box(.05,.68,.05,metal,x,.32,-2.385);
   }
   furniture(2.9,-1.126,1.10,.648);
   box(1.1,1.27,.6,wood,2.9,.615,-1.15);
   for(let i=0;i<3;i++){
    const y=.255+i*.385;
    strip(2.9,y,-.839,1.015,.357,.026,'#b48059');
    strip(2.9,y+.057,-.814,.18,.035,.024,'#edc283');
   }
   for(const [i,mat] of [sage,cream,terracotta].entries()){
    rounded(.45,.072,.33,mat,3.145,1.298+i*.096,-1.145);
   }
   function tableLamp(x,y,z){
    cylinder(.13,.13,.036,sage,x,y+.018,z);
    cylinder(.017,.017,.36,brass,x,y+.216,z);
    const shade=material('#ffdeb0');
    shade.emissive=new T.Color('#ffbf72');shade.emissiveIntensity=evening?.58:.09;
    cylinder(.119,.19,.205,shade,x,y+.435,z);
    sphere(.028,brass,x,y+.545,z);
   }
   tableLamp(2.626,1.25,-1.15);

   const duvet=material('#ffffff');
   duvet.map=texture((ctx,n)=>{
    ctx.fillStyle=evening?'#7c8d98':'#a6b293';ctx.fillRect(0,0,n,n);
    ctx.strokeStyle=evening?'#6f808f':'#999f87';ctx.lineWidth=2;
    for(let i=-n;i<2*n;i+=64){
     ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i-n,n);ctx.moveTo(i,0);ctx.lineTo(i+n,n);ctx.stroke();
    }
    if(resting){
     ctx.fillStyle='#e8e1cc';ctx.fillRect(0,0,n,42);
     ctx.fillStyle=evening?'#8698ab':'#91a182';
     for(const y of[8,14,33])ctx.fillRect(0,y,n,2);
    }
   });
   box(bed.width,.5,bed.depth-.022,wood,bed.x,.25,bed.z-.011);
   for(const side of[-1,1]){
    const front=bed.z+bed.depth/2;
    strip(side*.463,.273,front-.014,.875,.326,.018,'#a07554');
    strip(side*.463,.32,front-.005,.18,.034,.010,'#e4b477');
   }
   rounded(1.78,.20,3.08,cream,bed.x,.61,bed.z);
   rounded(1.80,.10,2.87,resting?fabric:duvet,bed.x,bed.surface-.10*2/3,.30);
   bedPillow=sphere(.38,cream,bed.x,.835,bed.pillowZ);bedPillow.scale.set(1.42,.20,.72);
   if(resting){
    // One quilt, tucked into the sides of the mattress. The profile allows
    // room for the full range of fitted garments, knees and raised toes.
    const quilt=new T.PlaneGeometry(1.78,1.88,48,54);
    quilt.rotateX(-Math.PI/2);
    const points=quilt.attributes.position;
    for(let i=0;i<points.count;i++){
     const x=points.getX(i),z=points.getZ(i)+.76;
     const side=1-T.MathUtils.smoothstep(Math.abs(x),.37,.89);
     const foot=1-T.MathUtils.smoothstep(z,1.5,1.7);
     const cuff=Math.sin(Math.PI*T.MathUtils.smoothstep(z,-.18,.015));
     const rise=.459-.22*x*x-.064*Math.exp(-((z-1.01)**2)/.048);
     const fold=.011*Math.cos(25*x+Math.sin(z*5));
     points.setXYZ(i,x,(rise+fold+.023*cuff)*side*foot,z);
    }
    quilt.computeVertexNormals();
    const cloth=mesh(quilt,duvet,bed.x,bed.surface,0);
    cloth.name='EVGR quilt';
   }else rounded(1.76,.08,.18,fabric,bed.x,bed.surface+.05,1.626);
   h.solid?.(bed.x,bed.z,bed.width,bed.depth);

   // Saved coordinates are preferences. When a square lies under the bed,
   // in the aisle or on another item, use the closest free display spot.
   const spots=[
    ...[-2.27,-1.04].flatMap(z=>[-4.88,-3.46].map(x=>[x,z])),
    ...[-.40,.94,2.2].map(x=>[x,-3.95]),
    ...[.94,2.22].flatMap(z=>[2.35,3.68,5].map(x=>[x,z])),
    ...[-4.9,-3.58,-2.26,-.94,.38,1.70,3.02,4.34].map(x=>[x,4.08])
   ];
   function saucer(x,z,r){
    cylinder(r,r*.96,.022,terracotta,x,-.009,z);
   }
   saucer(4.9,-2,.32);saucer(-4.3,2.8,.21);
   for(const d of decor){
    if(!['plant','books','lamp','mug'].includes(d.object))continue;
    const pot=d.object==='plant',w=pot?1.152:.59,depth=pot?1.056:.50;
    const valid=([x,z])=>Math.abs(x)<5.25&&Math.abs(z)<4.25&&
     // Foliage can reach over the edge of the rug, but the pot must sit flat.
     (Math.abs(x)>1.55+(pot?.39:w/2)||Math.abs(z-.4)>2.15+(pot?.39:depth/2))&&
     reserved.every(([u,v,a,b])=>Math.abs(x-u)>(a+w)/2+.04||Math.abs(z-v)>(b+depth)/2+.04);
    const dist=([x,z])=>(x-d.x)**2+(z-d.z)**2;
    const target=[[Number(d.x),Number(d.z)],...spots].sort((a,b)=>dist(a)-dist(b)).find(valid);
    if(!target)continue;
    const [x,z]=target;
    if(pot){reserved.push([x,z,w,depth]);saucer(x,z,.32);plant(x,z,true);continue;}
    furniture(x,z,w,depth);
    box(.54,.70,.46,wood,x,.33,z);
    strip(x,.70,z,w,.04,depth,'#c1946c');
    strip(x,.55,z+.235,.47,.18,.018,'#ad7356');
    strip(x,.55,z+.247,.10,.036,.014,'#ffd290');
    if(d.object==='books'){
     for(let i=0;i<4;i++){
      const y=.75+i*.06;
      box(.42,.06,.28,bookColors[i],x,y,z);
      strip(x,y,z+.139,.39,.037,.004,'#fff0cf');
     }
    }else if(d.object==='mug'){
     cylinder(.126,.11,.012,cream,x,.726,z);
     cylinder(.09,.07,.18,cream,x,.822,z);
     cylinder(.075,.075,.004,material('#644b35'),x,.914,z);
     mesh(new T.TorusGeometry(.046,.011,8,24),cream,x+.097,.827,z);
    }else tableLamp(x,.72,z);
   }
  }
  if(env==='party'||env==='karaoke'){
   // A small virtual gathering room: no generic crowd models or invented participants.
   const cord=material('#5c655a'),bulb=new T.MeshStandardMaterial({color:'#fff1bd',emissive:'#e6bb6e',emissiveIntensity:.7,roughness:.25});
   for(let row=0;row<3;row++){const z=-3.7+row*2.1;curve([[-5,3.5,z],[0,3.12,z],[5,3.5,z]],.008,cord);for(let n=0;n<13;n++){const x=-4.7+n*.78,y=3.14+.35*(x/5)**2;cylinder(.016,.016,.07,cord,x,y-.04,z);sphere(.045,bulb,x,y-.10,z);}}
   box(3,.78,.7,wood,-3.5,.39,-2.8);box(3.1,.06,.8,cream,-3.5,.81,-2.8);for(let n=0;n<5;n++){cylinder(.09,.065,.17,cream,-4.5+n*.4,.93,-2.8);sphere(.10,terracotta,-4.2+n*.35,.90,-2.55);}
   for(const x of[-4.8,4.8]){box(.48,1.1,.40,metal,x,.55,-4);for(const y of[.3,.78]){const speaker=mesh(new T.CircleGeometry(.14,32),material('#293a38'),x,y,-3.79);}}
   const carpet=material('#fff5de');
   carpet.map=texture((ctx,n)=>{
    const center=n/2;
    ctx.fillStyle='#554059';ctx.fillRect(0,0,n,n);
    ctx.strokeStyle='#efbe8a';ctx.lineWidth=3;
    for(const r of[108,116,202,210,238]){ctx.beginPath();ctx.arc(center,center,r,0,Math.PI*2);ctx.stroke();}
    ctx.translate(center,center);ctx.fillStyle='#ffdaae';
    for(let i=0;i<48;i++){ctx.rotate(Math.PI/24);ctx.fillRect(-3,220,6,6);}
   });
   const rug=mesh(new T.CircleGeometry(2.8,64),carpet,0,.012,1);rug.rotation.x=-Math.PI/2;
  }
  if(env==='karaoke'){
   rounded(3.4,1.65,.15,metal,0,2.25,-4.6);
   const sound=texture((ctx,n)=>{
    const sky=ctx.createLinearGradient(0,0,n,n);sky.addColorStop(0,'#201e59');sky.addColorStop(1,'#a84b85');
    ctx.fillStyle=sky;ctx.fillRect(0,0,n,n);
    for(let i=0;i<57;i++){
     const h=20+109*Math.abs(Math.sin(i*.18)*Math.sin(i*.48));
     ctx.fillStyle=i%3?'#f29caf':'#ffd681';ctx.fillRect(29+i*8,210-h,4,h*2);
    }
    ctx.fillStyle='#fff3cf';ctx.scale(1,2);ctx.textAlign='center';ctx.font='500 20px system-ui';
    ctx.fillText(o.language==='en'?'YOUR NEXT SONG':'下一首，唱你喜欢的',n/2,207);
   });
   mesh(new T.PlaneGeometry(3.28,1.53),new T.MeshBasicMaterial({map:sound}),0,2.25,-4.51);
   for(const x of[-1.2,1.2]){cylinder(.035,.035,1.35,metal,x,.675,1.7);sphere(.075,metal,x,1.40,1.7);cylinder(.15,.15,.035,metal,x,.022,1.7);h.solid?.(x,1.7,.28,.28);}
   bench(-3.3,.5);bench(3.3,.5);
  }
  if(env==='library'){
   for(const x of[-4.35,-2.46,2.46,4.35])libraryShelf(x,-3.94);
   // A padded window seat with two catalogue drawers under the sill.
   box(2.76,.58,.86,wood,0,.27,-4.29);
   rounded(2.68,.13,.83,material('#819786'),0,.605,-4.28);
   for(const s of[-1,1]){
    strip(s*.68,.29,-3.834,1.27,.40,.06,'#85523a');
    strip(s*.68,.34,-3.786,.22,.07,.04,'#d6a768');
   }
   stack(.89,.692,-4.23,2);
   // Shaded glass reading lamps stand on the reference tables.
   const brass=material('#bc8e4d'),jade=material('#277760');
   brass.metalness=.48;brass.roughness=.32;jade.roughness=.23;
   for(const s of[-1,1]){
    const x=s*3.67,z=-2.33,lampX=x-s*.42;
    h.solid?.(x,z,1.88,.93);
    box(1.88,.08,.93,wood,x,.98,z);
    for(const dx of[-.79,.79])box(.087,.96,.78,wood,x+dx,.46,z);
    strip(x,.825,z+.35,1.54,.22,.08,'#784934');
    stack(x+s*.39,1.02,z+.03,s===1?2:3);
    cylinder(.18,.21,.05,brass,lampX,1.045,z);
    cylinder(.025,.038,.48,brass,lampX,1.31,z);
    const shade=mesh(new T.SphereGeometry(.23,16,8,0,Math.PI*2,0,Math.PI/2),jade,lampX,1.53,z);
    shade.scale.set(1.46,.83,.80);
    cylinder(.235,.235,.034,cream,lampX,1.516,z).scale.set(1.45,1,.80);
   }
  }
  if(env==='cinema'){
   // One projection wall, with a dark reveal, rails and pleated side curtains.
   // The recess supports the whole screen, including when viewed from the side.
   const frame=material('#2d202c');
   box(8.82,4.60,.22,frame,0,2.28,-4.75);
   const housing=box(6.64,3.32,.18,frame,0,2.30,-4.55);
   housing.name='screen-housing';
   const velvet=texture((c,n)=>{
    for(let i=0;i<8;i++){
     const x=i*n/8,g=c.createLinearGradient(x,0,x+n/8,0);
     ['#4c142a','#88253e','#ad3d55','#78213c','#421124'].forEach((v,j)=>g.addColorStop(j*.25,v));
     c.fillStyle=g;c.fillRect(x,0,n/8,n);
    }
   },256);
   const fabric=new T.MeshBasicMaterial({map:velvet});
   for(const side of [-1,1]){
    const x=side*4.39;
    strip(x,2.19,-4.32,2.04,4.4,.41,'#501d33');
    mesh(new T.PlaneGeometry(2.02,4.4),fabric,x,2.19,-4.107).castShadow=false;
    strip(x,.17,-4.095,2.05,.043,.037,'#c39050');
    strip(side*3.37,2.22,-4.09,.065,4.48,.095,'#b97b4c');
    strip(side*3.97,.63,-3.79,.57,1.30,.51,'#28202a');
    for(const y of [.39,.96]){
     cylinder(.191,.191,.047,metal,side*3.97,y,-3.515).rotation.x=Math.PI/2;
     cylinder(.126,.126,.051,frame,side*3.97,y,-3.49).rotation.x=Math.PI/2;
    }
   }
   strip(0,4.39,-4.23,10.92,.22,.79,'#691d36');
   strip(0,4.29,-3.825,10.93,.04,.04,'#edb063');
   strip(0,.28,-4.11,6.7,.60,1.17,'#4d2e3d');
   strip(0,.56,-3.51,6.7,.023,.023,'#e0a463');
   // Original dusk landscape. Build the backdrop once, and drift a sail
   // across the water using a transparent plane instead of video or a timer.
   const film=texture((c,n)=>{
    const g=c.createLinearGradient(0,0,0,n);
    ['#303961','#925a87','#f89883','#ffdb93','#d78983','#5c6081','#263851'].forEach((v,i)=>g.addColorStop(i/6,v));
    c.fillStyle=g;c.fillRect(0,0,n,n);
    c.fillStyle='#fff2c5';c.beginPath();c.ellipse(344,176,35,71,0,0,Math.PI*2);c.fill();
    for(let i=0;i<110;i++){
     c.fillStyle='#fff2dfaa';c.fillRect(i*137%512,i*i*19%104,1,2);
    }
    for(let j=0;j<3;j++){
     c.fillStyle=['#a46772','#705273','#444368'][j];
     c.beginPath();c.moveTo(0,296);
     for(let x=0;x<=n;x+=2){
      const reach=Math.abs(x-314)*.27;
      c.lineTo(x,255+13*j-reach+16*Math.sin(x*.034+j*3)+6*Math.sin(x*.102+j)+3*Math.sin(x*.42));
     }
     c.lineTo(n,296);c.fill();
    }
    for(let i=1;i<115;i++){
     const y=295+i*1.82;
     c.fillStyle=i%2?'#ffd594b5':'#ffbc8d93';
     c.fillRect(329+Math.sin(i*34)*12,y,10+(i*31%28),2);
     c.fillStyle='#ffd09b60';c.fillRect(i*127%n,y,3+i*13%43,1.4);
    }
    c.fillStyle='#1e273f';
    for(let i=0;i<85;i++){
     const x=i*49%n,h=(Math.abs(x-265)/260)**3*280+22+i%6*12;
     c.fillRect(x,512-h,2,h);
     for(let k=0;k<5;k++){
      const y=n-h+k*h*.13;
      c.beginPath();c.moveTo(x,y);c.lineTo(x-5-k,y+h*.38);c.lineTo(x+5+k,y+h*.38);c.fill();
     }
    }
   });
   const screen=mesh(new T.PlaneGeometry(6.42,3.10),new T.MeshBasicMaterial({map:film,toneMapped:false}),0,2.3,-4.454);
   screen.name='projection';screen.castShadow=false;
   const sail=texture((c,n)=>{
    c.clearRect(0,0,n,n);
    c.fillStyle='#37294b';c.fillRect(61,4,3,95);
    c.beginPath();c.moveTo(5,92);c.lineTo(124,92);c.lineTo(100,108);c.lineTo(23,108);c.fill();
    c.fillStyle='#fff1c9';c.beginPath();c.moveTo(57,8);c.lineTo(57,85);c.lineTo(17,85);c.fill();
    c.fillStyle='#f5bb8a';c.beginPath();c.moveTo(68,29);c.lineTo(68,84);c.lineTo(110,84);c.fill();
    c.fillStyle='#ffe09a94';c.fillRect(22,114,88,3);c.fillRect(37,121,45,2);
   },128);
   const boat=mesh(new T.PlaneGeometry(.44,.44),new T.MeshBasicMaterial({map:sail,transparent:true,depthWrite:false}),0,1.76,-4.448);
   boat.castShadow=false;boat.name='screen-sail';
   motion.push(t=>{boat.position.x=1.28*Math.sin(t*.092-.7);boat.position.y=1.76+.014*Math.sin(2.3*t);});
  }
  if(env==='cafe'){
   rounded(3.5,1.05,.75,wood,-3,.525,-3.5);rounded(3.6,.09,.85,stone,-3,1.09,-3.5);
   const steel=material('#8c9993');steel.metalness=.42;steel.roughness=.34;
   rounded(.78,.54,.49,steel,-3.7,1.43,-3.5);box(.66,.20,.03,metal,-3.7,1.48,-3.24);box(.65,.035,.42,steel,-3.7,1.17,-3.42);
   for(const x of[-3.91,-3.62]){cylinder(.04,.055,.09,steel,x,1.36,-3.19);curve([[x,1.31,-3.18],[x+.14,1.31,-3.12]],.016,metal);sphere(.018,cream,x,1.53,-3.21);}
   cylinder(.12,.10,.28,metal,-4.33,1.27,-3.48);cylinder(.14,.10,.24,glass,-4.33,1.53,-3.48);
   // Ribbed oak bar front, dark stone foot rail and inset brass pinstripe.
   strip(-3,.55,-3.108,3.44,.88,.043,'#71452e');
   for(let i=0;i<52;i++)strip(-4.67+i*.0655,.55,-3.074,.044,.846,.058,i%3?'#ae7450':'#ba8053');
   for(const y of[.11,.991])strip(-3,y,-3.066,3.52,.048,.073,'#dbaf63');
   strip(-3,.057,-3.08,3.5,.115,.09,'#49392f');
   // Chalk menu with individual coffee silhouettes, no invented prices.
   const menu=texture((ctx,n)=>{
    ctx.fillStyle='#24413e';ctx.fillRect(0,0,n,n);
    ctx.strokeStyle='#ebd6a1';ctx.lineWidth=3;ctx.strokeRect(10,11,492,490);
    ctx.save();ctx.scale(1,1.38);ctx.fillStyle='#f5dfb2';ctx.font='italic 62px Georgia';ctx.textAlign='center';
    ctx.fillText(o.language==='en'?'Coffee Club':'咖啡小馆',256,86);
    ctx.fillStyle='#fff3d8';ctx.font='27px Georgia';
    for(const [i,label] of (o.language==='en'?['Espresso','Latte','Mocha']:['浓缩','拿铁','摩卡']).entries())ctx.fillText(label,100+154*i,286);
    ctx.restore();
    for(let i=0;i<3;i++){
     const x=100+i*154;
     ctx.strokeStyle='#fff1ce';ctx.lineWidth=6;
     ctx.beginPath();ctx.ellipse(x+48,247,17,24,0,0,Math.PI*2);ctx.stroke();
     ctx.fillStyle=['#edb796','#eedcc2','#91b7a0'][i];
     ctx.beginPath();ctx.moveTo(x-45,212);ctx.lineTo(x-37,294);ctx.lineTo(x+37,294);ctx.lineTo(x+45,212);ctx.fill();
     ctx.fillStyle='#241919';ctx.beginPath();ctx.ellipse(x,212,44,10,0,0,Math.PI*2);ctx.fill();
     ctx.fillStyle='#fff3de';ctx.fillRect(x-59,298,118,6);
     for(const dx of[-16,12]){ctx.beginPath();ctx.moveTo(x+dx,188);ctx.bezierCurveTo(x+dx-13,166,x+dx+13,154,x+dx,132);ctx.stroke();}
    }
   });
   rounded(1.90,1.37,.093,wood,-.34,2.36,-4.74);
   mesh(new T.PlaneGeometry(1.81,1.28),new T.MeshBasicMaterial({map:menu}),-.34,2.36,-4.682);
   for(const x of[-3.91,-3.62]){
    mesh(new T.CircleGeometry(.052,24),cream,x,1.557,-3.22);
    strip(x,1.557,-3.21,.005,.074,.01,'#433431');
    cylinder(.075,.061,.083,cream,x,1.228,-3.22);
   }
   for(const [j,x] of [-2.64,-2.27,-1.9].entries()){
    cylinder(.117,.117,.26,j===1?metal:terracotta,x,1.27,-3.67);
    cylinder(.122,.122,.03,wood,x,1.411,-3.67);
    strip(x,1.288,-3.555,.133,.08,.016,'#fff1d6');
   }
   rounded(1.17,.039,.38,wood,-2.185,1.16,-3.24);
   for(let j=0;j<3;j++){
    const roll=sphere(.128,terracotta,-2.55+j*.36,1.262,-3.23);roll.scale.set(1.19,.73,.84);
    for(const side of[-1,1]){
     const slash=sphere(.012,stone,-2.55+j*.36+side*.045,1.336,-3.219);
     slash.scale.set(1,1.25,5);slash.rotation.y=-.46;
    }
   }
   bench(3.5,-1.5);rounded(1.80,.06,.43,fabric,3.5,.82,-1.5);
   cushion(2.95,1.12,-1.63,'#9faf8c',-.15);cushion(4.01,1.12,-1.63,'#c37d5e',.15);
  }
  if(env==='gallery'){for(const [i,x] of [-3,0,3].entries())art(x,2.23,-4.72,1.78,1.96,i);box(.8,.8,.8,cream,-3.2,.4,-1.6);const sculpture=mesh(new T.TorusKnotGeometry(.35,.055,90,12),metal,-3.2,1.3,-1.6);sculpture.rotation.z=.4;}

  if(details.length){
   const batch=new T.InstancedMesh(new T.BoxGeometry(),material('#ffffff'),details.length);
   const matrix=new T.Matrix4(),tint=new T.Color();
   details.forEach(([x,y,z,w,height,d,color],i)=>{
    batch.setMatrixAt(i,matrix.makeScale(w,height,d).setPosition(x,y,z));
    batch.setColorAt(i,tint.set(color));
   });
   batch.receiveShadow=true;world.add(batch);
  }
 }else{
  const season=o.season||root.ParallelPixelMap?.season?.()||'spring',winter=season==='winter',fall=season==='autumn';
  const lake=env==='lagunita',picnic=env==='picnic',court=env==='court',jog=env==='garden'&&o.motion==='jog',arcade=['quad','street'].includes(env);
  const grass=winter?'#c6d7ce':fall?'#bdac70':'#9bb970',bright=winter?'#99ada8':fall?'#e1a75b':season==='summer'?'#82b266':'#99bc61';
  const mid=winter?'#78968f':fall?'#c8804c':'#6fa261',tip=winter?'#e9eee4':fall?'#f9d783':'#c6d982';
  const hike=o.activityKey==='hike',commute=env==='garden'&&['walk','travel'].includes(o.activityKey);
  const shade=winter?'#476e6b':fall?'#a95c3a':'#4c815d',flowers=winter?['#f4fbff','#bd4b50','#f7faff']:fall?['#f2b33d','#ad5142','#fee291']:['#ee848b','#fbd6c8','#fff5c7'];
  green.color.set(bright);leaf.color.set(shade);
  // Stable brush marks, even when a scene is rebuilt after opening a profile.
  let seed=0x4adf341;
  function rand(){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return seed/4294967296;
  }
  function dab(c,x,y,w,h,angle){
   c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill();
  }
  const canopy=texture((c,n)=>{
   c.fillStyle='#ebeeda';c.fillRect(0,0,n,n);
   for(let i=0;i<340;i++){
    const x=rand()*n,y=rand()*n,r=rand()*10+5;
    c.fillStyle=i%2?'rgba(49,113,99,.14)':'rgba(255,254,220,.48)';
    for(let k=0;k<4;k++)dab(c,x+rand()*r,y+rand()*r,rand()*4+1,1+rand()*2,rand()*3);
   }
  },192);
  for(const paint of[leaf,green])paint.map=canopy;
  // Shade foliage at the roots. Break its silhouette with individual leaves
  // and buds in batches shared by the entire scene.
  const leafy=[],sprigs=[],blossoms=[];
  function tuft(color,x,y,z,w,h,d){
   leafy.push([color,x,y,z,w,h,d]);
  }
  function spray(x,y,z,size,count){
   for(let i=0;i<count;i++){
    const a=i*2.4,k=(i+.5)/count,r=Math.sqrt(1-k*k);
    const dx=Math.cos(a)*r,dz=Math.sin(a)*r;
    sprigs.push([k<.25?shade:k>.83?tip:i%2?bright:mid,x+dx*size,y+k*size*.67,z+dz*size,
     size*.24,size*.133,size*.066,.35+k*.2,-a]);
   }
  }
  const buds=[],petals=[],blocks=[];
  const bud=(...args)=>buds.push(args),block=(...args)=>blocks.push(args);
  function batch(geometry,parts,map){
   const group=new T.InstancedMesh(geometry,material('#ffffff'),parts.length),item=new T.Object3D(),tint=new T.Color();
   if(map)group.material.map=map;
   parts.forEach(([color,x,y,z,w,height,d,roll=0,yaw=0,pitch=0],i)=>{
    item.position.set(x,y,z);item.scale.set(w,height,d);item.rotation.set(pitch,yaw,roll);item.updateMatrix();
    group.setMatrixAt(i,item.matrix);group.setColorAt(i,tint.set(color));
   });
   group.receiveShadow=true;world.add(group);
  }
  // Hazy ridgelines and distant cypresses wrap around the walkable campus.
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12;
   bud(i%2?'#82a3a2':'#acc0ae',Math.sin(a)*32,-1,Math.cos(a)*32,10,5+Math.sin(5*a)*1.9,9);
   bud(i%2?'#769886':'#a1b787',Math.sin(a)*24,-.85,Math.cos(a)*24,7,3.65+Math.cos(4*a),6);
   for(let k=0;k<5;k++){
    const angle=a+.054*k,r=14+Math.sin(i*7+k)*2,tall=k===1||k===2;
    const x=Math.sin(angle)*r,z=Math.cos(angle)*r;
    if(Math.abs(x)<2.55||(lake&&z<-5&&x<5))continue;
    const height=tall?1.5+.42*Math.cos(i+k):.58;
    tuft(tall?'#52776a':k%2?shade:bright,x,height-.15,z,tall?.55:1.12,height+.23,.84);
    if(tall){
     for(let j=0;j<3;j++)tuft(j%2?'#52776a':'#678b76',x+.17*Math.sin(i+j),height*(1+j*.25),z+.18*Math.cos(j+k),.51-j*.09,height*.45,.49);
    }else tuft(shade,x+.67,.44,z+.39,.72,.66,.75);
   }
  }
  if(hike){
   for(let i=0;i<28;i++){
    const x=(i%2?1:-1)*(1.2+rand()*8),z=-16-rand()*5;
    const h=2.64+rand()*3.62;
    block('#76624c',x,h*.25,z,.24,h*.5,.24);
    for(let j=0;j<4;j++)tuft(j%2?'#54806d':'#678c67',x,h*(.35+j*.167),z,1.23-j*.214,h*.24,1.23-j*.22);
   }
   for(let i=0;i<9;i++)tuft(mid,(i-4)*.88,.48,-18+Math.cos(i),.88,.84,.74);
  }
  for(let i=0;i<8;i++){
   const angle=i*.79-.32;
   for(let j=0;j<5;j++){
    const puff=1.1-Math.abs(j-2)*.26;
    bud('#fff7e9',Math.sin(angle)*21+(j-2)*1.2,5.9+Math.cos(i*4)*.94,Math.cos(angle)*21,1.95,puff,1.1);
   }
  }
  // A low, warm colonnade connects the path to the rest of the campus.
  if(!lake&&!hike&&env!=='residence'){
   for(const side of[-1,1]){
    const x=side*5.9;
    block('#dcc698',x,1.52,-18,9,3.04,3);
    block('#f5e0b6',x,3.09,-18,9.4,.18,3.35);
    block('#b26b4a',x,3.32,-17.12,9.52,.19,1.95,0,0,.29);
    block('#b26b4a',x,3.32,-18.88,9.52,.19,1.95,0,0,-.29);
    for(let j=0;j<8;j++){
     const px=x+j*1.1-3.85;
     block('#7a7860',px,.94,-16.48,.72,1.88,.06);
     bud('#7a7860',px,1.88,-16.45,.36,.39,.055);
    }
   }
   // A recessed entrance terminates the axis of the walk. The small
   // bell tower is offset, leaving the centre quiet behind the face.
   block('#dbb17e',0,1.85,-16.65,4.22,3.7,1.14);
   block('#f8dfa9',0,3.62,-16.63,4.42,.19,1.38);
   for(let i=0;i<9;i++)block('#e5c296',0,3.75+i*.13,-16.65,4.05-i*.45,.14,1.15);
   for(const side of[-1,1]){
    block('#ae593c',side*1.15,4.25,-16.55,2.77,.18,1.67,-side*.47);
    block('#fbdbac',side*1.15,4.10,-16.55,2.77,.12,1.66,-side*.47);
    block('#e9d2ac',side*1.81,1.64,-15.97,.31,3.28,.28);
    for(const y of[.2,2.98])block('#fff1c8',side*1.81,y,-15.97,.42,.22,.39);
    for(let j=0;j<7;j++){
     const px=side*(j*1.1+2.61);
     block('#e0c49a',px,1.32,-16.37,.25,2.65,.19);
     block('#f9e7bf',px,1.79,-16.37,.36,.15,.27);
    }
    for(let j=0;j<3;j++){
     const x=side*(2.43+j*.95);
     tuft(j%2?mid:shade,x,.35,-13.68+rand(),.78,.5+rand()*.26,.77);
    }
   }
   block('#764e3c',0,1.03,-16.02,2.33,2.06,.14);
   for(const side of[-1,1]){
    block('#4d7065',side*.57,1.44,-15.93,.81,.83,.065);
    block('#a97450',side*.57,.62,-15.93,.81,.51,.065);
    block('#ddb269',side*.17,.98,-15.87,.06,.47,.06);
    for(let j=0;j<3;j++)block('#d6b381',side*(.28+j*.29),1.43,-15.85,.027,.84,.04);
   }
   bud('#765440',0,2.03,-16.01,1.17,1.14,.09);
   mesh(new T.TorusGeometry(1.16,.119,6,26,Math.PI),cream,0,2.02,-15.91);
   for(let k=-1;k<=1;k++)block('#efdaaf',k*1.16,1.03,-15.76,k?.21:.075,2.06,.17);
   for(let j=-2;j<=2;j++)block('#d1ac74',Math.sin(j*.55)*.52,2.03+Math.cos(j*.55)*.52,-15.81,.049,1,.049,-j*.55);
   block('#efd7a8',0,2.04,-15.75,2.39,.084,.12);
   for(const z of[-15.84,-15.58,-15.32])block('#dec398',0,.065*(-z-15)*4,z,3,.11,.28);
   const clock=material('#fff6d9');
   clock.map=texture((c,n)=>{
    c.fillStyle='#f5e9ca';c.fillRect(0,0,n,n);c.translate(n/2,n/2);
    c.strokeStyle='#755042';c.lineWidth=7;c.beginPath();c.arc(0,0,59,0,Math.PI*2);c.stroke();
    c.fillStyle='#80533d';for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.fillRect(-2,-52,4,8);}
    c.beginPath();c.moveTo(-22,-13);c.lineTo(0,0);c.lineTo(26,-26);c.stroke();
   },128);
   mesh(new T.CircleGeometry(.43,24),clock,0,3.93,-15.99);
   const tower=3.68;
   block('#dfbf8c',tower,3.21,-18,1.68,6.42,1.69);
   for(const y of[3.78,4.36,5.94,6.27])block('#f6deaf',tower,y,-18,1.94,.146,1.86);
   for(let i=-1;i<=1;i++){
    const x=tower+i*.46;
    block('#645847',x,5.05,-17.12,.29,.91,.06);
    bud('#645847',x,5.5,-17.11,.147,.145,.06);
   }
   const roof=mesh(new T.ConeGeometry(1.65,1.09,4),terracotta,tower,6.99,-18);
   roof.rotation.y=Math.PI*.25;
   bud('#b87843',tower,7.63,-18,.127,.137,.127);
  }
  const lawn=material(grass);
  lawn.map=texture((c,n)=>{
   c.fillStyle='#e9ecd7';c.fillRect(0,0,n,n);
   for(let i=0;i<500;i++){
    const x=rand()*n,y=rand()*n;
    c.fillStyle=i%2?'rgba(64,102,70,.07)':'rgba(255,249,195,.29)';
    dab(c,x,y,12+rand()*28,6+rand()*17,rand()*1.1);
   }
   for(let i=0;i<3400;i++){
    const x=rand()*n,y=rand()*n;
    c.fillStyle=i%3?'rgba(35,79,59,.19)':'rgba(255,252,176,.66)';
    dab(c,x,y,rand()*4+1.4,1.12,rand()*2-1);
    if(i%5===0)dab(c,x+2,y,2.6,1,-1.2);
   }
  },384);
  lawn.map.wrapS=lawn.map.wrapT=T.RepeatWrapping;lawn.map.repeat.set(19,19);
  box(80,.12,80,lawn,0,-.07,0);
  if(!court&&!picnic){
   if(fall||season==='spring')for(let i=0;i<84;i++){
    const x=(i%2?1:-1)*(1.65-rand()**2*.61),z=rand()*13-9;
    petals.push([fall?i%3?'#c68346':'#dfb455':i%3?'#e4a29d':'#f4c1b2',x,.033,z,.03+rand()*.043,.005,.031,0,rand()*6.28]);
   }
   const path=jog?material('#bb6451'):floorMaterial(true);
   if(jog){
    path.map=texture((c,n)=>{
     c.fillStyle='#fff';c.fillRect(0,0,n,n);
     c.fillStyle='rgba(112,56,39,.24)';
     for(let i=0;i<5000;i++)c.fillRect(rand()*n,rand()*n,2,1.5);
    },256);
    path.map.wrapS=path.map.wrapT=T.RepeatWrapping;
    const paint=material('#ffecca');
    paint.map=texture((c,n)=>{
     c.fillStyle='#fff';c.fillRect(0,0,n,6);c.font='bold 54px sans-serif';c.textAlign='center';
     for(let j=0;j<3;j++)c.fillText(String(j+1),n*(j+.5)/3,68);
    },256);
    paint.alphaTest=.32;
    const line=mesh(new T.PlaneGeometry(3.02,3.02),paint,0,.019,-1.34);
    line.rotation.x=-Math.PI/2;line.castShadow=false;
    for(const side of[-1,1])for(let j=0;j<3;j++){
     const x=side*1.91,z=-2.94-j*2;
     block('#b8502a',x,.027,z,.31,.042,.31);
     mesh(new T.ConeGeometry(.134,.41,12),terracotta,x,.24,z);
     cylinder(.068,.095,.077,cream,x,.194,z);
    }
   }
   if(path.map)path.map.repeat.set(2,18);
   box(3.15,.022,34,path,0,.007,0);
   for(const side of[-1,1]){
    if(!lake)box(3.15,.022,16,path,0,.007,side*25);
    for(let i=0;i<52;i++)block(i%3?'#d9c8aa':'#e5d4ba',side*1.7,.015,-16.57+i*.65,.25,.055,.635);
    if(jog){
     block('#fff6da',side*1.49,.018,0,.035,.001,34);
     for(let i=0;i<16;i++)block('#fff6da',side*.5,.018,i*2-15,.034,.001,1.4);
    }
   }
  }
  function bloom(color,x,y,z,r){
   const turn=rand()*1.3;
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3+turn;
    petals.push([color,x+Math.cos(a)*r*.58,y+Math.sin(a)*r*.58,z,r*.69,r*.41,r*.36,a]);
   }
   petals.push(['#e38337',x,y,z+r*.34,r*.46,r*.46,r*.37]);
   petals.push(['#ffe085',x-r*.05,y+r*.09,z+r*.61,r*.34,r*.32,r*.19]);
  }
  function border(x,z,count){
   for(let i=0;i<count;i++){
    const px=x+Math.sin(i*3.5)*.27,pz=z+i*.29,y=.26+Math.cos(i*5)*.085;
    if(env==='sculpture'&&px<0&&Math.abs(pz+3)<.64)continue;
    tuft(i%3?mid:shade,px,.11,pz,.38,y,.365);
    spray(px,.066+y*.33,pz,.37,19);
    for(let k=-1;k<=1;k++){
     const fx=px+k*.12,fy=y+.14+Math.cos(i+k)*.065,fz=pz+Math.sin(i+k)*.13;
     bloom(flowers[(i+k+1)%3],fx,fy-.024,fz+.155,.052+rand()*.042);
     sprigs.push([shade,fx,fy-.128,fz+.155,.012,.11,.016]);
     petals.push([bright,fx+.057,fy-.07,fz+.19,.086,.042,.025,.6]);
    }
   }
  }
  for(const side of[-1,1]){
   const edge=court?4.3:picnic?3.1:2.48;
   border(edge*side,-4.6,13);border((edge+.1)*side,2.9,8);
   if(!court&&!picnic&&env!=='residence'){
    const px=side*4.31;
    lamp(px,-4.75);
    for(const y of[.12,.39,2.79])block('#b59661',px,y,-4.75,.19,.052,.19);
    block('#3c554f',px,.19,-4.75,.185,.38,.185);
    for(const dx of[-.145,.145])block('#3c554f',px+dx,3.06,-4.58,.028,.34,.028);
   }
   for(let i=0;i<4;i++){
    if(!i&&(arcade||lake||env==='residence'))continue;
    const x=side*(5.45+(i%2)*.95),z=-7+i*4;
    tree(x,z,i+side);
    for(let k=0;k<19;k++){
     const t=k*2.4,r=.96+.26*Math.sin(k*3.51),height=3.11+Math.cos(k*1.7)*.69;
     const px=x+r*Math.cos(t),pz=z+r*Math.sin(t);
     tuft(height<2.98?shade:k%2?mid:bright,px,height,pz,.39,.32,.42);
     spray(px,height-.07,pz,.36,7);
    }
    for(let k=0;k<6;k++){
     const a=k*1.047;
     sprigs.push(['#836039',x+Math.cos(a)*.21,.013,z+Math.sin(a)*.21,.29,.11,.086,-.36,-a]);
    }
   }
  }
  for(let i=0;i<164;i++){
   const x=(i%2?1:-1)*((court||picnic?4.4:2.16)+Math.abs(Math.sin(i*45.17))*5.56),z=Math.cos(i*52.39)*7.4;
   if((arcade&&Math.abs(z)<5)||(lake&&z<-4))continue;
   for(let k=-1;k<=1;k++)petals.push([k===0?shade:bright,x+k*.06,.048,z,.025,.123,.04,k*-.5]);
   if(i%8===0)petals.push(['#cbc5a6',x+.085,.014,z+.05,.094,.046,.079]);
   if(i%3===0)petals.push([i%2?'#f4ce5c':'#f8efc3',x,.14,z,.039,.03,.035]);
  }
  if(lake){
   // In the dry season the water recedes to expose the ochre lake bed.
   const wet=season!=='summer'&&!fall;
   const basin=mesh(new T.CircleGeometry(13,80),material(wet?'#76afaf':'#b9ae87'),-6,-.003,-12);
   basin.rotation.x=-Math.PI/2;basin.scale.set(1,.6,1);
   for(let i=0;i<70;i++){
    const angle=i/70*Math.PI*2,x=-6+Math.cos(angle)*12.5,z=-12+Math.sin(angle)*7.5;
    if(Math.abs(x)<2)continue;
    const reed=.29+.14*Math.cos(i*7.53);
    for(let j=-2;j<=2;j++)petals.push([j%2?'#95ae68':'#758244',x+j*.058,reed,z+.12*Math.sin(j),.03,reed+.07,.033,-j*.23]);
    if(i%3!==0)bud('#94653a',x,reed*2+.065,z,.036,.115,.036);
    if(wet)bud('#daede0',x+.15,.008,z-.12,.23,.008,.071);
   }
   if(wet)for(let i=0;i<82;i++){
    const a=i*2.4,r=1+i*.14,x=-6+Math.cos(a)*r;
    if(Math.abs(x)>2)bud(i%2?'#d2e4de':'#accacc',x,.01,-12+Math.sin(a)*r*.58,.31,.005,.055);
   }
   for(const side of[-1,1]){
    for(let i=0;i<9;i++)cylinder(.055,.074,.71,wood,side*1.7,.345,-5-i*1.48);
    block('#b59568',side*1.7,.71,-10.92,.126,.086,12);
   }
  }
  if(arcade){
   // Place the middle arch over the path so the walkway stays open.
   for(let i=0;i<=7;i++){
    const x=(i-3.5)*2.6;
    box(.4,3.1,.55,stone,x,1.55,-7);
    block('#f3efde',x,2.09,-7,.56,.19,.72);
    block('#d1b693',x,.18,-7,.57,.4,.68);
    if(i===7)continue;
    mesh(new T.TorusGeometry(1.12,.15,10,40,Math.PI),stone,x+1.3,2.16,-7);
    block('#e7ceb0',x+1.3,3.21,-7,.25,.34,.43);
    if(env==='street'&&i!==3){
     const shop=x+1.3;
     box(2.52,2.92,.26,wood,shop,1.46,-7.42);
     const shopPane=material('#fff1d1');
     shopPane.map=texture((c,n)=>{
      const bg=c.createLinearGradient(0,0,0,n);bg.addColorStop(0,'#674d3f');bg.addColorStop(1,'#ad8560');
      c.fillStyle=bg;c.fillRect(0,0,n,n);
      for(let j=0;j<3;j++){
       const y=92+j*69;
       c.fillStyle='#533d31';c.fillRect(0,y,n,9);
       for(let k=0;k<13;k++){
        c.fillStyle=['#dfa34f','#a8bd97','#e7d0a1','#8c5141','#d8b98e'][(j*7+k)%5];
        if(i%2)dab(c,k*20+7,y-9,10,10,0);
        else {const h=rand()*20+25;c.fillRect(k*20+1,y-h,16,h);}
       }
      }
      c.fillStyle='#ffdf8b';for(let j=0;j<4;j++)dab(c,j*62+29,21,15,11,0);
      c.fillStyle='rgba(255,255,255,.16)';c.rotate(.49);c.fillRect(116,-125,32,430);
     },256);
     box(2.2,1.7,.08,shopPane,shop,1.14,-7.25);
     sign(i%2?'BAKERY':'BOOKS',shop,2.73,-7.25,1.34);
     block('#855b43',shop,.38,-6.84,1.94,.36,.36);
     for(let k=-4;k<=4;k++){
      const x=shop+k*.20;
      tuft(mid,x,.57,-6.84,.166,.174,.18);
      bloom(flowers[(k+4)%3],x,.69,-6.71,.093);
     }
     for(const side of[-1,1])block('#547467',shop+side*.5,1.13,-7.18,.056,1.76,.09);
     for(let j=-4;j<=4;j++)block(j%2?'#fff1d4':i%2?'#bf6658':'#4a8676',shop+j*.24,2.22,-6.92,.242,.17,1,0,0,.29);
    }
   }
   box(19,.42,1.7,stone,0,3.5,-7);
   block('#b78267',0,3.63,-6.105,19.1,.068,.12);
   const roof=box(19,.15,2.1,material('#b47760'),0,3.82,-7);roof.rotation.x=.18;
   for(const side of[-1,1])box(6.5,.018,10,floorMaterial(true),side*4.95,.018,0);
  }
  if(commute||jog||hike||env==='residence'){
   for(const side of[-1,1]){
    for(let i=0;i<(env==='residence'?1:3);i++){
     const x=side*(3.46+i*.19),z=-5.28-i*3.26,y=3.16+.39*Math.cos(i*2.3);
     const trunk=material('#805b47');
     cylinder(.075,.17,y,trunk,x,y*.5,z);
     for(let k=-1;k<=1;k++){
      block('#805b47',x+k*.29,y-.77,z,.116,1.56,.104,-k*.58);
      block('#805b47',x+k*.76,y-.35,z,.067,.94,.064,-k*.96);
     }
     const sakura=season==='spring'&&i%2===0,color=sakura?'#f1bac2':bright;
     for(let j=0;j<12;j++){
      const a=j*2.4,h=y+.43*Math.sin(j*17);
      const dx=x+Math.cos(a)*.88,dz=z+Math.sin(a)*.85;
      if(sakura){
       const pink=j%2?'#e997a2':'#f2b2ac';
       blossoms.push([pink,dx,h,dz,.66,.43,.58]);
       for(let k=0;k<5;k++){
        const a=k*2.4+j,fx=dx+.55*Math.cos(a),fy=h+.23*Math.sin(k*7),fz=dz+.46*Math.sin(a);
        if(k===0)blossoms.push(['#f1aeb3',fx,fy,fz,.31,.23,.3]);
        if(fz>z-.18){
         for(let l=0;l<5;l++){
          const t=l*1.2566;
          sprigs.push([k%2?'#ffe6db':'#f8b3bb',fx+.051*Math.cos(t),fy+.051*Math.sin(t),fz+.126,.059,.041,.026,t]);
          sprigs.push([k%2?'#ee96a8':'#ffdbcc',fx+.115+.035*Math.cos(t),fy+.070+.035*Math.sin(t),fz+.11,.047,.034,.022,t]);
         }
         sprigs.push(['#e76f75',fx,fy,fz+.152,.032,.032,.022]);
        }
       }
      }else{
       tuft(j%3?color:mid,dx,h,dz,.71,.57,.69);
       spray(dx,h+.05,dz,.58,7);
      }
     }
     (sakura?blossoms:leafy).push([color,x,y+.36,z,1.22,.73,1.15]);
     tuft(shade,x-.38,.21,z+.15,.7,.46,.79);
     tuft(mid,x+.46,.15,z+.04,.63,.39,.76);
     if(env!=='residence'){
      for(let j=0;j<5;j++){
       const dx=side*(2.29+rand()*.46),dz=z-j*.53;
       tuft(j%2?mid:shade,dx,.18,dz,.5,.29+rand()*.24,.49);
       bloom(flowers[j%3],dx,.53,dz+.24,.12);
      }
     }
    }
   }
  }
  if(env==='garden'&&!jog&&!commute&&!hike){
   // Climbing roses and a cedar pergola at the far end of the path.
   for(const z of[-8.3,-6.2]){
    for(const x of[-2.2,2.2]){
     box(.22,3.35,.22,wood,x,1.67,z);box(.39,.58,.39,stone,x,.29,z);
     for(let i=0;i<13;i++){
      const dx=x+Math.sin(i)*.2;
      bud(i%2?shade:bright,dx,.42+i*.23,z,.2,.25,.24);
      bloom(flowers[i%3],dx,.48+i*.23,z+.21,.123);
     }
    }
    box(5.6,.24,.20,wood,0,3.21,z);
   }
   for(let i=0;i<13;i++){
    const x=i*.42-2.52;
    box(.13,.16,3.25,wood,x,3.38,-7.25);
    bud(i%2?bright:shade,x,3.44,-6.24,.45,.22,.52);
    for(let k=0;k<(i%4)+1;k++)bud(flowers[i%3],x+.07*Math.sin(k),3.34-.135*k,-5.84,.14-k*.019,.135,.15);
   }
  }
  if(court){
   const fence=material('#648577');
   fence.map=texture((c,n)=>{
    c.lineWidth=2;c.strokeStyle='#fff';
    for(let i=-n;i<2*n;i+=20){c.beginPath();c.moveTo(i,0);c.lineTo(i+n,n);c.moveTo(i,n);c.lineTo(i+n,0);c.stroke();}
   },256);
   fence.map.wrapS=fence.map.wrapT=T.RepeatWrapping;fence.map.repeat.set(4,1);fence.transparent=true;fence.opacity=.74;fence.depthWrite=false;fence.side=T.DoubleSide;
   mesh(new T.PlaneGeometry(10,2.5),fence,0,1.26,-6.1).castShadow=false;
   for(const x of[-5,-2.5,0,2.5,5])box(.065,2.65,.065,metal,x,1.325,-6.1);
   for(const y of[.12,2.55])box(10.1,.065,.08,metal,0,y,-6.1);
   for(const x of[-3.75,3.75]){
    box(2.35,.62,.03,material('#355a55'),x,1.23,-6.05);
    sign(o.activityKey==='tennis'?'TENNIS':o.activityKey==='badminton'?'BADMINTON':'COURTSIDE',x,1.23,-6.02,2.05);
   }
   if(o.motion==='basketball'&&!o.manual){
    // A half court. Derive the lane, arcs, rim and board from one centre.
    const base=-2.8,mid=4.38,halfWidth=3.37,lane=1.13,line=base+2.8;
    const board=base+.62,rim=board+.44,height=2.9,pole=base-.51;
    const paint=material('#ffffff');
    paint.map=texture((c,n)=>{
     c.scale(n/7.24,n/8.6);c.translate(3.62,3.86);
     c.fillStyle='#965f4c';c.fillRect(-3.62,-3.86,7.24,8.6);
     c.fillStyle='#c68362';c.fillRect(-halfWidth,base,2*halfWidth,mid-base);
     c.fillStyle='#577f81';c.fillRect(-lane,base,2*lane,line-base);
     c.strokeStyle='#fff3d5';c.lineWidth=.043;
     c.strokeRect(-halfWidth,base,2*halfWidth,mid-base);
     c.strokeRect(-lane,base,2*lane,line-base);
     c.beginPath();c.arc(0,line,.82,0,Math.PI);c.stroke();
     c.setLineDash([.13,.11]);c.beginPath();c.arc(0,line,.82,Math.PI,2*Math.PI);c.stroke();c.setLineDash([]);
     c.beginPath();c.arc(0,rim,.68,0,Math.PI);c.stroke();
     c.beginPath();c.arc(0,mid,.82,Math.PI,2*Math.PI);c.stroke();
     const start=Math.acos(3/3.86);
     c.beginPath();c.moveTo(3,base);c.arc(0,rim,3.86,start,Math.PI-start);c.lineTo(-3,base);c.stroke();
     c.fillStyle='#fff3d5';
     for(const side of[-1,1])for(const z of[.67,1.18,1.69,2.2])
      c.fillRect(side*lane,base+z,side*.13,.043);
    },768);
    box(7.24,.065,8.6,paint,0,0,.44).name='basketball-court';
    cylinder(.061,.078,3.2,metal,0,1.6,pole);
    box(.135,.13,board-pole,metal,0,3.105,(pole+board)/2);
    box(1.58,.98,.08,cream,0,height+.24,board).name='backboard';
    const red=material('#cc5637'),net=material('#fff8e4');
    for(const x of[-.30,.30])block('#ad4e35',x,height+.21,board+.042,.035,.43,.009);
    for(const y of[height,height+.42])block('#ad4e35',0,y,board+.042,.63,.035,.009);
    box(.145,.066,.17,red,0,height,board+.119);
    const hoop=mesh(new T.TorusGeometry(.266,.023,8,40),red,0,height,rim);
    hoop.name='basket-rim';hoop.rotation.x=Math.PI/2;
    net.map=fence.map.clone();net.map.repeat.set(1,.4);net.side=T.DoubleSide;net.alphaTest=.24;
    mesh(new T.CylinderGeometry(.263,.157,.425,32,1,true),net,0,height-.2125,rim).name='basket-net';
   }
  }
  if(picnic){
   // Sun-faded linen bunting, tied between two poles behind the lunch table.
   for(const x of[-4,4])cylinder(.044,.065,3.4,wood,x,1.7,-3.55);
   curve([[-4,3.24,-3.55],[0,2.73,-3.55],[4,3.24,-3.55]],.013,cream);
   const cloth=[terracotta,cream,material('#618c85'),material('#e9b257')];
   for(let i=0;i<15;i++){
    const x=(i-7)*.52;
    const flag=mesh(new T.CircleGeometry(.24,3,Math.PI/6),cloth[i%4],x,2.60+.032*x*x,-3.54);
    flag.rotation.z=x*.064;flag.castShadow=false;
   }
   for(let i=0;i<28;i++){
    const x=(i-14)*.48,z=-7+Math.cos(i*.32)*1.12;
    tuft(i%2?mid:shade,x,.16,z,.65,.48+Math.cos(i)*.13,.5);
    spray(x,.23+Math.cos(i)*.13,z,.53,16);
    bloom(flowers[i%3],x,.54+Math.cos(i)*.13,z+.35,.114);
   }
   if(!o.manual){
    const gingham=material('#ffffff');
    gingham.map=texture((c,n)=>{
     c.fillStyle='#fff3dd';c.fillRect(0,0,n,n);
     c.fillStyle='rgba(205,87,66,.4)';c.fillRect(0,0,n,n/2);c.fillRect(0,0,n/2,n);
     c.fillStyle='rgba(117,72,47,.08)';for(let i=0;i<n;i+=4)c.fillRect(0,i,n,1);
    },128);
    gingham.map.wrapS=gingham.map.wrapT=T.RepeatWrapping;gingham.map.repeat.set(11,8);
    // The table and lunch box themselves are placed by the common picnic layout.
    const clothTop=mesh(new T.PlaneGeometry(2.58,1.78),gingham,0,1.103,1.1);
    clothTop.rotation.x=-Math.PI/2;
    for(const z of[2.008,.192]){
     const hem=mesh(new T.PlaneGeometry(2.54,.21),gingham,0,.97,z);
     hem.rotation.y=z<1?Math.PI:0;
     for(let i=0;i<27;i++)petals.push(['#f8edcf',(i-13)*.094,.863,z,.057,.039,.014]);
    }
    for(const x of[-.65,.65]){
     for(let i=-1;i<=1;i++){
      bud('#b9603b',x+i*.09,1.223,1.1,.064,.029,.069);
      bud('#f7c758',x+i*.09,1.246,1.1,.051,.012,.052);
      sprigs.push([mid,x+i*.09+.02,1.26,1.11,.042,.012,.026,.27]);
     }
     block('#eee4c6',x+.275,1.11,1.18,.137,.012,.32);
     block('#939893',x+.277,1.13,1.19,.023,.017,.246);
     for(let k=-1;k<=1;k++)block('#999695',x+.277+k*.022,1.13,1.067,.011,.017,.08);
    }
    const basketX=o.participants?.length?0:-.91;
    for(let j=-3;j<=3;j++)block('#d7a371',basketX+j*.065,1.25,.882,.015,.28,.009);
    for(let i=0;i<6;i++)block(i%2?'#996f48':'#c0905e',basketX,1.135+i*.043,.7,.49,.039,.35);
    curve([[-.2,1.35],[-.2,1.54],[0,1.62],[.2,1.54],[.2,1.35]].map(([x,y])=>[basketX+x,y,.7]),.021,wood);
    bud('#d89b50',basketX+.04,1.40,.68,.225,.065,.082,-.27);
    for(const x of[-.125,.08]){
     bud('#cf493e',basketX+x,1.405,.786,.068,.08,.066);
     bud(shade,basketX+x+.028,1.495,.792,.058,.024,.02,.5);
    }
    cylinder(.11,.08,.21,cream,.065,1.17,1.54);
    for(let i=0;i<6;i++){
     const x=.065+.113*Math.cos(i*2.4),z=1.54+.1*Math.sin(i*2.4),y=1.4+.038*(i%3);
     curve([[.065,1.19,1.54],[x,y,z]],.008,leaf);
     bloom(flowers[i%3],x,y,z,.071);
    }
   }
  }

  if(!court&&!picnic){
   for(const z of[-.6,.6])for(let n=0;n<10;n++){
    const th=n*Math.PI*.2;
    block('#ece9df',3.5,.36+Math.sin(th)*.15,z+Math.cos(th)*.15,.005,.005,.31,0,0,-th);
   }
  }
  if(blossoms.length){
   const petalsMap=texture((c,n)=>{
    c.fillStyle='#fffbf6';c.fillRect(0,0,n,n);
    for(let i=0;i<360;i++){
     c.fillStyle=i%3?'rgba(199,69,96,.2)':'rgba(255,255,245,.85)';
     const x=rand()*n,y=rand()*n,r=1.5+rand()*2.3;
     for(let j=0;j<5;j++){
      const a=j*1.2566;
      dab(c,x+Math.cos(a)*r,y+Math.sin(a)*r,r,r*.69,a);
     }
    }
   },192);
   batch(new T.IcosahedronGeometry(1,1),blossoms,petalsMap);
  }
  batch(new T.IcosahedronGeometry(1,1),leafy,canopy);
  batch(new T.OctahedronGeometry(1),sprigs);
  batch(new T.IcosahedronGeometry(1,1),buds);
  batch(new T.IcosahedronGeometry(1,0),petals);
  if(blocks.length)batch(new T.BoxGeometry(1,1,1),blocks);
  if(!court&&!picnic){
   // A simple bicycle leans at the path edge, built at human scale.
   for(const z of[-.6,.6]){const wheel=mesh(new T.TorusGeometry(.32,.023,8,40),metal,3.5,.36,z);wheel.rotation.y=Math.PI/2;}curve([[3.5,.36,-.6],[3.5,.80,-.3],[3.5,.36,.28],[3.5,.36,-.6],[3.5,.68,.15],[3.5,.80,-.3]],.018,terracotta);curve([[3.5,.36,.6],[3.5,.85,.44],[3.5,.95,.52],[3.68,.95,.52]],.018,metal);box(.17,.04,.25,metal,3.5,.83,-.32);
  }
  if(env==='residence'){
   // Modern residential wings with tiled roofs, courtyard planters and recessed windows.
   const windowPane=material('#fff9e5');
   windowPane.map=texture((c,n)=>{
    const g=c.createLinearGradient(0,0,0,n);
    g.addColorStop(0,'#4e655d');g.addColorStop(.78,'#b3bba2');g.addColorStop(1,'#96a688');
    c.fillStyle=g;c.fillRect(0,0,n,n);
    c.fillStyle='#f0dfb7';for(const x of[4,110])c.fillRect(x,0,14,120);
    c.fillStyle='#76907a';for(let j=0;j<12;j++)dab(c,rand()*n,110+rand()*17,14,19,rand());
    c.fillStyle='rgba(255,255,255,.2)';c.rotate(.46);c.fillRect(80,-128,16,256);
   },128);
   for(const wing of[-1,1]){const x=wing*6;box(4.5,7.8,3.4,stone,x,3.9,-7.8);box(4.55,.18,3.65,terracotta,x,7.84,-7.8);box(4.58,.15,.18,cream,x,.16,-6.05);
    for(let floor=0;floor<5;floor++)for(let col=0;col<3;col++){const xx=x-1.45+col*1.45,y=1.1+floor*1.35;box(.97,1,.10,metal,xx,y,-6.06);box(.87,.88,.04,windowPane,xx,y,-5.99);box(.03,.91,.055,cream,xx,y,-5.96);box(1.1,.07,.19,cream,xx,y-.54,-5.95);}}
   box(7.61,5.46,2.5,stone,0,2.73,-8.1);
   for(const x of[-3,-1.51,0,1.51,3]){
    box(1.19,1.46,.16,windowPane,x,4.03,-6.7);
    box(.057,1.46,.12,metal,x,4.03,-6.59);
    box(1.29,.083,.27,cream,x,3.28,-6.65);
   }
   box(7.68,.16,2.96,terracotta,0,5.52,-8.04);
   for(const x of[-1.37,1.37]){
    box(2.64,2.02,.12,windowPane,x,1.01,-6.77);
    box(.062,2.03,.12,metal,x,1.01,-6.63);
    box(.055,.51,.11,cream,x*.16,.96,-6.64);
   }
   box(6.6,.16,2.3,terracotta,0,2.87,-6.8);
   box(6.68,.076,2.4,cream,0,2.78,-6.8);
   sign('EVGR',0,2.41,-6.81,2.52);
   bench(-3.2,1.7);bench(3.2,-1.4);for(const x of[-3.4,3.4]){box(1.8,.5,1.2,stone,x,.25,-4.2);plant(x,-4.2,true,.50);}
  }
  if(arcade){
   bench(-3.5,1.5);plant(3.6,1,true);
  }else if(court){bench(-4.7,1.4);bench(4.7,1.4);}
  else if(env!=='residence'&&!picnic){bench(-3.3,1.6);bench(3.5,-1.5);}
  if(env==='sculpture'){
   const bronze=material('#8c593b');bronze.metalness=.55;bronze.roughness=.39;
   box(.9,.64,.9,stone,-2.63,.32,-3);
   mesh(new T.TorusKnotGeometry(.43,.10,96,16),bronze,-2.63,1.4,-3);
  }
 }
 return {indoor,environment:env,bench,bedPillow,
  view(camera){
   for(const update of windowViews)update(camera.position);
   for(const [sill,axis,boundary] of windowTrim)sill.visible=camera.position[axis]>boundary;
  },
  animate(time){
   for(const update of motion)update(time);
   breeze.forEach((c,i)=>{c.rotation.z=Math.sin(time*.55+i*.7)*.006;c.rotation.y=Math.sin(time*.31+i)*.009;});
  }
 };
}};
})(globalThis);
