/* Place-specific artistic sets, built from geometry. They are not surveyed interiors. */
(function(root){
root.ParallelEnvironment={build(T,world,h,o){
 const {box,sphere,cylinder,mesh,material}=h,rounded=h.roundedBox||box,env=o.environment||({home:'room',evgr:'residence',lake:'lagunita',green:'library',bookstore:'library',coho:'cafe',cantor:'gallery',anderson:'gallery',bing:'gallery',quad:'quad',white:'quad',rodin:'sculpture',aoerc:'court',stadium:'court',paloalto:'street',towncountry:'street',stanfordshopping:'street',calave:'street',menlopark:'street',burgess:'garden'}[o.place])||(o.kind==='class'?'classroom':'garden');
 const indoor=['room','cafe','library','gallery','classroom','cinema','party','memory-room','boardgame','karaoke','kitchen','studio','music-room','yoga-studio','dance-studio','shops','bookshop','workshop'].includes(env),wood=material('#ad8763'),stone=material('#ddc6a0'),cream=material('#f3efde'),metal=material('#4e615d'),green=material('#859668'),leaf=material('#718357'),glass=material('#b9d4d3');
 // Subtle local grain, rather than large flat-colored furniture surfaces.
 const grain=document.createElement('canvas');grain.width=256;grain.height=256;const gc=grain.getContext('2d');gc.fillStyle='#e0d4c3';gc.fillRect(0,0,256,256);for(let i=0;i<180;i++){const y=i*31%256;gc.strokeStyle=i%3?'rgba(95,68,43,.10)':'rgba(255,255,255,.25)';gc.lineWidth=.5;gc.beginPath();gc.moveTo(0,y);gc.bezierCurveTo(70,y+Math.sin(i)*6,180,y+Math.cos(i)*4,256,y);gc.stroke();}const woodMap=new T.CanvasTexture(grain);woodMap.colorSpace=T.SRGBColorSpace;woodMap.wrapS=woodMap.wrapT=T.RepeatWrapping;wood.map=woodMap;wood.roughness=.58;
 const curve=(points,r,mat)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),32,r,8,false),mat);
 const bookColors=['#768e85','#b98f71','#c6b780','#68798b'].map(material),terracotta=material('#bb806c'),fabric=material('#d4c6b0');
 function texture(draw,size=512){const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;}
 // Outdoor views add depth to the windows without another network request.
 glass.map=texture((c,n)=>{const sky=c.createLinearGradient(0,0,0,n);sky.addColorStop(0,'#a9c6d0');sky.addColorStop(.65,'#d9dfc2');sky.addColorStop(1,'#9caa85');c.fillStyle=sky;c.fillRect(0,0,n,n);for(let layer=0;layer<3;layer++){c.fillStyle=['#afc0a3','#91a98a','#789478'][layer];c.beginPath();c.moveTo(0,n);for(let x=0;x<=n;x+=8)c.lineTo(x,n*.54+layer*42+Math.sin(x*.010+layer*2)*24);c.lineTo(n,n);c.fill();}for(let i=0;i<5;i++){const x=i*143%512;c.fillStyle='#65745b';c.fillRect(x,160+i*31,7,340);c.fillStyle=i%2?'#829f75':'#9eb28b';for(let j=0;j<4;j++){c.beginPath();c.ellipse(x+Math.sin(j*2)*25,160+i*31+j*17,45,36,0,0,Math.PI*2);c.fill();}}});glass.color.set('#ffffff');glass.roughness=.58;
 function floorMaterial(outside=false){const mat=material('#ffffff');mat.roughness=outside?.93:.68;mat.map=texture((c,n)=>{c.fillStyle=outside?'#b5aa98':'#bfa07b';c.fillRect(0,0,n,n);const rows=outside?4:8,cols=outside?4:2;for(let y=0;y<rows;y++)for(let x=-1;x<cols+1;x++){const xx=x*n/cols+(y%2)*n/cols/2,yy=y*n/rows;c.fillStyle=(x+y)%3?(outside?'#d7c8af':'#c6a780'):(outside?'#cabb9e':'#b49673');c.fillRect(xx+(outside?3:1),yy+(outside?3:1),n/cols-(outside?6:2),n/rows-(outside?6:2));if(!outside){c.strokeStyle='rgba(96,66,41,.12)';c.lineWidth=.8;for(let g=0;g<6;g++){const gy=yy+g*n/rows/6;c.beginPath();c.moveTo(xx,gy);c.bezierCurveTo(xx+70,gy+3,xx+140,gy-2,xx+n/cols,gy);c.stroke();}}}});mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping;mat.map.repeat.set(outside?6:3,outside?6:3);return mat;}
 function pendant(x,z){const brass=material('#a38e68');cylinder(.012,.012,1.05,metal,x,3.75,z);const shade=mesh(new T.SphereGeometry(.31,32,18,0,Math.PI*2,0,Math.PI/2),cream,x,3.23,z);shade.material=shade.material.clone();shade.material.side=T.DoubleSide;const bulb=material('#fff0cd');bulb.emissive=new T.Color('#e7bb76');bulb.emissiveIntensity=.3;sphere(.065,bulb,x,3.20,z);cylinder(.05,.05,.10,brass,x,3.48,z);}
 function framedPrint(x,y,z){rounded(.86,.66,.045,wood,x,y,z);const paper=material('#eee6d1');box(.76,.56,.05,paper,x,y,z+.018);const art=texture((c,n)=>{c.fillStyle='#eee6d1';c.fillRect(0,0,n,n);c.fillStyle='#bec8a7';c.beginPath();c.arc(n*.46,n*.45,n*.27,0,Math.PI*2);c.fill();c.strokeStyle='#74876e';c.lineWidth=5;c.beginPath();c.moveTo(n*.51,n*.88);c.quadraticCurveTo(n*.30,n*.53,n*.59,n*.19);c.stroke();for(let i=0;i<5;i++){c.beginPath();c.ellipse(n*(.44+Math.sin(i*2)*.1),n*(.3+i*.1),n*.09,n*.035,i*.8,0,Math.PI*2);c.fillStyle='#849974';c.fill();}});mesh(new T.PlaneGeometry(.69,.49),new T.MeshBasicMaterial({map:art}),x,y,z+.047);}
 fabric.map=texture((c,n)=>{c.fillStyle='#f6f3ea';c.fillRect(0,0,n,n);c.strokeStyle='rgba(130,114,91,.10)';c.lineWidth=1;for(let i=0;i<n;i+=4){c.beginPath();c.moveTo(i,0);c.lineTo(i,n);c.moveTo(0,i);c.lineTo(n,i);c.stroke();}},128);
 let bedPillow;const breeze=[],leafGeometry=new T.IcosahedronGeometry(1,2);
 function sign(text,x,y,z,width=1.7){const canvas=document.createElement('canvas');canvas.width=768;canvas.height=160;const c=canvas.getContext('2d');c.fillStyle='#eee9d8';c.fillRect(0,0,768,160);c.fillStyle='#58645b';c.font='600 64px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(text,384,80,700);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const m=new T.MeshBasicMaterial({map:texture});mesh(new T.PlaneGeometry(width,width*160/768),m,x,y,z);}
 function plant(x,z,large=false){const scale=large?1.6:1;cylinder(.24*scale,.18*scale,.38*scale,stone,x,.19*scale,z);for(let i=0;i<8;i++){const th=i*2.4,y=.5+ i*.07;curve([[x,.24,z],[x+Math.sin(th)*.20*scale,y*scale,z+Math.cos(th)*.20*scale]],.009,leaf);const l=sphere(.15*scale,green,x+Math.sin(th)*.23*scale,y*scale,z+Math.cos(th)*.23*scale);l.scale.set(.48,1,.35);l.rotation.z=Math.sin(th)*.8;}}
 function bench(x,z){h.solid?.(x,z-.02,2.1,.82);for(let n=0;n<4;n++)box(2,.075,.10,wood,x,.75,z+(n-1.5)*.12);for(let n=0;n<3;n++)box(2,.105,.055,wood,x,1.04+n*.14,z-.26);for(const side of[-1,1]){box(.08,.74,.44,metal,x+side*.8,.37,z);box(.07,1.4,.065,metal,x+side*.8,.70,z-.28);curve([[x+side*.9,.7,z+.2],[x+side*.9,1,z+.1],[x+side*.9,1,z-.28]],.035,metal);}}
 function tree(x,z,seed){
  cylinder(.12,.23,2.7,wood,x,1.35,z);
  for(let i=0;i<4;i++){const th=i*2.4+seed;curve([[x,1.45,z],[x+Math.sin(th)*.28,2.05,z+Math.cos(th)*.28],[x+Math.sin(th)*.8,2.75,z+Math.cos(th)*.8]],.038,wood);}
  // Two instanced leaf layers make a broken, organic outline with fewer draw calls than separate crowns.
  for(let layer=0;layer<2;layer++){const crown=new T.InstancedMesh(leafGeometry,layer?green:leaf,8),dummy=new T.Object3D();crown.position.set(x,2.8,z);for(let i=0;i<8;i++){const th=i*2.4+seed+layer*.8;dummy.position.set(Math.sin(th)*(.48+layer*.24),Math.sin(th*1.7)*.33+layer*.26,Math.cos(th)*(.52+layer*.22));dummy.rotation.set(th*.2,th,th*.17);dummy.scale.set(.62+i%3*.10,.53+i%2*.15,.64);dummy.updateMatrix();crown.setMatrixAt(i,dummy.matrix);}crown.castShadow=true;crown.receiveShadow=true;world.add(crown);breeze.push(crown);}
 }
 function lamp(x,z){cylinder(.045,.09,3.1,metal,x,1.55,z);box(.32,.32,.32,cream,x,3.05,z);box(.4,.055,.4,metal,x,3.24,z);box(.27,.05,.27,metal,x,2.88,z);}
 function bookshelf(x,z){box(1.7,2.65,.5,wood,x,1.325,z);for(let level=0;level<5;level++){box(1.65,.055,.51,cream,x,.20+level*.5,z+.02);for(let i=0;i<9;i++){const b=box(.10,.26+(i%3)*.05,.25,bookColors[i%4],x-.72+i*.17,.36+level*.5,z+.18);b.rotation.z=i%4===0?.09:0;box(.07,.012,.008,cream,x-.72+i*.17,.38+level*.5,z+.309);}}}
 if(o.preview){box(80,.12,80,material('#e9e8dc'),0,-.08,0);return {indoor:false,environment:'preview',bench};}
 if(indoor){
  box(12,.14,10,floorMaterial(),0,-.09,0);
  // Board grain is one reusable texture rather than hundreds of separate floor pieces.
  box(12,4.1,.18,stone,0,2,-5);box(.18,4.1,10,stone,-6,2,0);box(12,.16,.08,wood,0,.12,-4.88);box(.08,.16,10,wood,-5.88,.12,0);
  for(const x of[-3.9,0,3.9]){box(2.5,2.25,.08,cream,x,2.25,-4.82);box(2.25,1.99,.09,glass,x,2.25,-4.76);for(const dx of[-1.15,0,1.15])box(.04,2.02,.10,cream,x+dx,2.25,-4.70);box(2.32,.035,.11,cream,x,2.25,-4.69);box(2.65,.09,.34,wood,x,1.09,-4.63);}
  plant(env==='room'?4.9:4,env==='room'?-2.0:-3,true);plant(-4.3,2.8);
  for(const x of[-2.5,2.5])pendant(x,-.7);
  for(const x of[-5.4,5.4])framedPrint(x,2.3,-4.69);
  if(env==='kitchen'){
   sign(o.language==='en'?'A LITTLE HOME KITCHEN':'今天，做点喜欢吃的',0,3.55,-4.62,3.1);
   for(const x of[-3.9,-2.45,-1,.45]){rounded(1.36,.95,.70,wood,x,.48,-3.90);rounded(1.42,.07,.76,cream,x,.99,-3.90);rounded(1.30,.66,.36,material('#b3c0a6'),x,2.62,-4.50);box(.15,.018,.04,metal,x,2.38,-4.29);}
   rounded(1.1,2.6,.9,cream,4.4,1.3,-3.6);box(.04,.42,.05,metal,4.05,1.55,-3.12);box(.92,.025,.78,metal,-3.9,1.04,-3.9);for(const dx of[-.23,.23])for(const dz of[-.17,.17]){const ring=mesh(new T.TorusGeometry(.13,.008,8,32),metal,-3.9+dx,1.06,-3.9+dz);ring.rotation.x=Math.PI/2;}
   for(let i=0;i<5;i++)cylinder(.045,.045,.20+i%2*.04,bookColors[i%4],-.5+i*.23,1.13,-4.05);plant(2.2,-3.8);
  }
  if(env==='studio'){
   sign(o.language==='en'?'MAKE SOMETHING BY HAND':'把想法，慢慢做出来',0,3.55,-4.64,3.1);bookshelf(-4.7,-3.1);
   for(const x of[-2.4,0,2.4]){framedPrint(x,2.5,-4.62);rounded(1.45,.07,.60,wood,x,.84,-3.65);for(const dx of[-.55,.55])box(.05,.82,.05,metal,x+dx,.41,-3.65);for(let n=0;n<3;n++){const pot=cylinder(.07+n*.015,.06,.18+n*.04,terracotta,x-.32+n*.3,1.0,-3.65);}}
  }
  if(env==='music-room'){
   sign(o.language==='en'?'A ROOM FOR MUSIC':'留一段时间给音乐',0,3.55,-4.65,3);for(const x of[-4,-2,0,2,4]){rounded(.90,1.85,.09,fabric,x,2.3,-4.65);for(let n=0;n<5;n++)box(.018,1.75,.022,wood,x-.32+n*.16,2.3,-4.57);}
   for(const x of[-4.4,4.4]){rounded(.6,1.2,.50,metal,x,.60,-2.5);for(const y of[.33,.86])mesh(new T.CircleGeometry(.17,32),material('#263c3a'),x,y,-2.24);}
  }
  if(env==='yoga-studio'||env==='dance-studio'){
   sign(o.language==='en'?(env==='dance-studio'?'MOVE WITH THE MUSIC':'BREATHE & STRETCH'):(env==='dance-studio'?'跟着节奏，动起来':'呼吸，慢慢伸展'),0,3.55,-4.62,3.1);
   const mirror=material('#bfd0ca');mirror.metalness=.55;mirror.roughness=.22;for(const x of[-3,0,3]){rounded(2.6,2.0,.04,wood,x,2.15,-4.6);box(2.48,1.88,.05,mirror,x,2.15,-4.55);}
   if(env==='dance-studio'){cylinder(.026,.026,1.05,metal,-4,.525,-3.5);cylinder(.026,.026,1.05,metal,4,.525,-3.5);box(8.3,.05,.05,wood,0,1.08,-3.5);}else for(let i=0;i<4;i++)rounded(.24,.14,.17,bookColors[i],-3.8+i*.28,.08,-3.7);
  }
  if(env==='shops'||env==='bookshop'){
   sign(o.language==='en'?(env==='bookshop'?'A NEW CHAPTER':'NEIGHBORHOOD FINDS'):(env==='bookshop'?'今天，翻开哪一本':'小店里的新发现'),0,3.55,-4.62,3.3);
   if(env==='bookshop'){for(const x of[-4.4,-2.5,2.5,4.4])bookshelf(x,-3.3);}else for(const x of[-4,-1.4,1.4,4]){rounded(1.5,.10,.8,wood,x,.85,-3.6);for(let n=0;n<3;n++){rounded(.3,.35+n%2*.08,.23,bookColors[n],x-.4+n*.4,1.07,-3.6);rounded(.35,.24,.22,fabric,x-.4+n*.4,2.0,-4.47);}}
   rounded(1.4,1,.7,wood,4,.50,1.6);box(.45,.28,.04,metal,4,1.18,1.6);plant(-4,1.4,true);
  }
  if(env==='workshop'){
   sign(o.language==='en'?'SMALL IDEAS, REAL PROGRESS':'把小想法，变成一点进展',0,3.55,-4.64,3.2);bookshelf(-4.7,-3.2);rounded(3.1,1.5,.06,wood,.2,2.3,-4.6);box(2.96,1.35,.07,cream,.2,2.3,-4.55);for(let i=0;i<6;i++){const note=box(.35,.35,.018,bookColors[i%4],-.7+i%3*.55,2.0+Math.floor(i/3)*.5,-4.49);note.rotation.z=Math.sin(i)*.10;}
  }
  if(env==='classroom'){
   sign(o.language==='en'?'TODAY, SOMETHING NEW':'今天，学点新东西',0,3.6,-4.62,3.2);rounded(4.2,1.65,.06,wood,0,2.35,-4.60);box(4.05,1.50,.07,material('#557267'),0,2.35,-4.55);for(let i=0;i<5;i++)box(2.8-i*.30,.014,.012,cream,0,2.86-i*.21,-4.50);
   for(const x of[-3.7,3.7]){box(1.2,.07,.65,wood,x,.85,-2.6);for(const dx of[-.45,.45])box(.05,.82,.05,metal,x+dx,.41,-2.6);box(.50,.045,.48,fabric,x,.48,-1.85);box(.50,.50,.07,fabric,x,.76,-1.58);}
  }
  if(env==='memory-room'){
   sign(o.language==='en'?'OUR CORNER':'我们的角落',0,3.55,-4.70,2.7);bookshelf(-4.6,-3.1);
   const sofa=material('#b3bf9e');box(3.4,.42,1,sofa,0,.45,-2.7);box(3.4,.85,.24,sofa,0,.95,-3.15);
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
   sign(o.language==='en'?'TRAIL TALES · GAME NIGHT':'小径探险 · 桌游之夜',0,3.55,-4.70,3.3);bookshelf(-4.6,-3.1);bench(3.8,-2.5);framedPrint(3,2.6,-4.65);
  }
  if(env==='room'){
   // A furnished virtual EVGR room, inspired by its public furnishing list, not an actual room survey.
   for(const [i,m] of (o.mementos||[]).slice(0,3).entries()){const x=-2.2+i*1.6;box(1.2,.95,.07,wood,x,2.75,-4.65);box(1.08,.83,.08,bookColors[i%4],x,2.75,-4.59);sign(String(m.title||'').slice(0,28),x,2.75,-4.53,.95);}
   for(const d of (o.roomDecor||[]).slice(0,12)){const x=Number(d.x),z=Number(d.z);if(!Number.isFinite(x)||!Number.isFinite(z))continue;
    if(d.object==='plant')plant(x,z,true);
    else if(d.object==='poster')framedPrint(x,2.55,-4.65);
    else {rounded(.55,.72,.48,wood,x,.36,z);if(d.object==='books')for(let i=0;i<4;i++)rounded(.42,.055,.28,bookColors[i],x,.76+i*.055,z);if(d.object==='mug'){cylinder(.09,.07,.18,cream,x,.85,z);cylinder(.075,.075,.006,material('#644b35'),x,.943,z);const handle=mesh(new T.TorusGeometry(.044,.009,8,24),cream,x+.09,.86,z);handle.rotation.y=Math.PI/2;}if(d.object==='lamp'){cylinder(.13,.13,.035,metal,x,.75,z);cylinder(.016,.016,.38,metal,x,.94,z);mesh(new T.ConeGeometry(.18,.23,32),cream,x,1.20,z);}}
   }
   sign(o.language==='en'?'EVGR · MY ROOM':'EVGR · 我的房间',0,3.66,-4.78,2.2);bookshelf(-4.8,-3.3);
   const rug=box(3.1,.025,4.3,fabric,0,.018,.4);for(let n=0;n<13;n++)box(2.95,.008,.017,cream,0,.035,-1.50+n*.31);
   for(const x of[-1.44,1.44])for(let n=0;n<14;n++)box(.14,.008,.016,cream,x,.036,-1.56+n*.3);
   rounded(2,.95,.13,wood,0,.50,-1.45);rounded(1.86,.72,.09,fabric,0,.59,-1.37);
   for(const side of[-1,1]){const curtain=box(.43,2.25,.12,fabric,side*1.15,2.28,-4.58);for(let n=0;n<5;n++)cylinder(.018,.018,2.2,cream,side*1.15-.17+n*.08,2.28,-4.49);}
   box(1.3,.07,.6,wood,3.6,1.02,-3.5);for(const x of[3.05,4.15])box(.06,1,.5,metal,x,.50,-3.5);
   box(.46,.025,.32,metal,3.55,1.065,-3.43);const screen=box(.46,.29,.018,metal,3.55,1.23,-3.67);screen.rotation.x=-.12;box(.41,.24,.020,glass,3.55,1.23,-3.652);
   h.solid?.(3.6,-3.5,1.3,.66);h.solid?.(3.6,-2.65,.72,.68);rounded(.60,.07,.56,wood,3.6,.44,-2.65);rounded(.56,.05,.52,fabric,3.6,.495,-2.65);rounded(.58,.62,.08,fabric,3.6,.87,-2.35);for(const x of[3.36,3.84])for(const z of[-2.88,-2.42])box(.05,.43,.05,metal,x,.215,z);
   box(1.1,1.25,.6,wood,2.9,.625,-1.15);for(let level=0;level<3;level++){box(1,.015,.018,cream,2.9,.25+level*.4,-.835);box(.16,.028,.035,metal,2.9,.42+level*.4,-.821);}
   box(1.2,.08,.06,wood,-2.6,2.5,-4.6);for(let i=0;i<3;i++){box(.28,.39,.03,cream,-2.95+i*.36,2.24,-4.60);sphere(.065,bookColors[i],-2.95+i*.36,2.24,-4.574).scale.z=.10;}
   const bed=ParallelSceneLayout.BED;box(bed.width,.5,bed.depth,wood,bed.x,.25,bed.z);rounded(1.78,.20,3.08,cream,bed.x,.61,bed.z);rounded(1.80,.10,2.78,material('#a6b49a'),bed.x,.77,.34);const pillow=bedPillow=sphere(.38,cream,bed.x,.835,bed.pillowZ);pillow.scale.set(1.42,.20,.72);rounded(1.76,.08,.28,fabric,bed.x,.86,1.44);h.solid?.(bed.x,bed.z,bed.width,bed.depth);
  }
  if(env==='party'||env==='karaoke'){
   // A small virtual gathering room: no generic crowd models or invented participants.
   const cord=material('#5c655a'),bulb=new T.MeshStandardMaterial({color:'#fff1bd',emissive:'#e6bb6e',emissiveIntensity:.7,roughness:.25});
   for(let row=0;row<3;row++){const z=-3.7+row*2.1;curve([[-5,3.5,z],[0,3.12,z],[5,3.5,z]],.008,cord);for(let n=0;n<13;n++){const x=-4.7+n*.78,y=3.14+.35*(x/5)**2;cylinder(.016,.016,.07,cord,x,y-.04,z);sphere(.045,bulb,x,y-.10,z);}}
   box(3,.78,.7,wood,-3.5,.39,-2.8);box(3.1,.06,.8,cream,-3.5,.81,-2.8);for(let n=0;n<5;n++){cylinder(.09,.065,.17,cream,-4.5+n*.4,.93,-2.8);sphere(.10,terracotta,-4.2+n*.35,.90,-2.55);}
   for(const x of[-4.8,4.8]){box(.48,1.1,.40,metal,x,.55,-4);for(const y of[.3,.78]){const speaker=mesh(new T.CircleGeometry(.14,32),material('#293a38'),x,y,-3.79);}}
   const rug=mesh(new T.CircleGeometry(2.8,64),material('#c8b198'),0,.018,1);rug.rotation.x=-Math.PI/2;
  }
  if(env==='karaoke'){
   sign(o.language==='en'?'PARALLEL · KARAOKE':'PARALLEL · 练歌房',0,3.55,-4.6,3.3);rounded(3.4,1.65,.15,metal,0,2.25,-4.6);sign(o.language==='en'?'YOUR NEXT SONG':'下一首，唱你喜欢的',0,2.3,-4.50,2.8);
   for(const x of[-1.2,1.2]){cylinder(.035,.035,1.35,metal,x,.675,1.7);sphere(.075,metal,x,1.40,1.7);cylinder(.15,.15,.035,metal,x,.022,1.7);h.solid?.(x,1.7,.28,.28);}
   bench(-3.3,.5);bench(3.3,.5);
  }
  if(env==='library'){for(const x of[-4,-2.1,2.1,4])bookshelf(x,-3);sign(o.language==='en'?'QUIET STUDY':'安静自习',0,3.68,-4.73,2.1);box(1.2,.06,.05,metal,-1.05,3.27,-4.73);for(const x of[-3,2]){cylinder(.025,.025,.7,metal,x,3.65,-1);const shade=mesh(new T.ConeGeometry(.28,.23,32,1,true),cream,x,3.23,-1);shade.rotation.x=Math.PI;}for(const x of[-3.8,3.8]){box(1.3,.08,.8,wood,x,.98,.5);for(const dx of[-.5,.5])box(.05,.95,.6,metal,x+dx,.47,.5);for(let i=0;i<3;i++)box(.36,.055,.25,bookColors[i],x-.22+i*.12,1.06+i*.06,.45);}}
  if(env==='cinema'){
   // A fictional campus screening lounge. The screen contains original abstract artwork.
   sign(o.language==='en'?'PARALLEL · SCREENING LOUNGE':'PARALLEL · 放映室',0,3.68,-2.6,3.4);box(5.3,2.65,.13,metal,0,2.1,-2.51);const screenCanvas=document.createElement('canvas');screenCanvas.width=1024;screenCanvas.height=480;const sc=screenCanvas.getContext('2d'),sky=sc.createLinearGradient(0,0,0,480);sky.addColorStop(0,'#375270');sky.addColorStop(1,'#e2ba95');sc.fillStyle=sky;sc.fillRect(0,0,1024,480);sc.fillStyle='#f5e7bd';sc.beginPath();sc.arc(730,140,54,0,Math.PI*2);sc.fill();for(let layer=0;layer<4;layer++){sc.fillStyle=['#a5b3ab','#829b96','#617f7d','#496768'][layer];sc.beginPath();sc.moveTo(0,480);for(let x=0;x<=1024;x+=8)sc.lineTo(x,280+layer*45+Math.sin(x*.006+layer*1.7)*(40-layer*5));sc.lineTo(1024,480);sc.fill();}const screenMap=new T.CanvasTexture(screenCanvas);screenMap.colorSpace=T.SRGBColorSpace;mesh(new T.PlaneGeometry(5.05,2.4),new T.MeshBasicMaterial({map:screenMap}),0,2.1,-2.40);
   for(const x of[-4.9,4.9]){box(.7,2.7,.22,fabric,x,2.05,-2.5);for(let n=0;n<7;n++)cylinder(.025,.025,2.65,wood,x-.27+n*.09,2.05,-2.35);}
   box(2.2,.55,.65,wood,3.6,.275,-1.5);for(let i=0;i<4;i++)box(.34,.08,.24,bookColors[i%4],3.1+i*.3,.60,-1.45);
  }
  if(env==='cafe'){
   rounded(3.5,1.05,.75,wood,-3,.525,-3.5);rounded(3.6,.09,.85,stone,-3,1.09,-3.5);
   const steel=material('#8c9993');steel.metalness=.42;steel.roughness=.34;
   rounded(.78,.54,.49,steel,-3.7,1.43,-3.5);box(.66,.20,.03,metal,-3.7,1.48,-3.24);box(.65,.035,.42,steel,-3.7,1.17,-3.42);
   for(const x of[-3.91,-3.62]){cylinder(.04,.055,.09,steel,x,1.36,-3.19);curve([[x,1.31,-3.18],[x+.14,1.31,-3.12]],.016,metal);sphere(.018,cream,x,1.53,-3.21);}
   cylinder(.12,.10,.28,metal,-4.33,1.27,-3.48);cylinder(.14,.10,.24,glass,-4.33,1.53,-3.48);
   for(let n=0;n<5;n++){cylinder(.09,.07,.21,cream,-2.7+n*.22,1.245,-3.45);cylinder(.11,.11,.025,wood,-2.7+n*.22,1.13,-3.45);}
   rounded(1.52,.97,.06,wood,0,2.40,-4.6);box(1.40,.85,.07,metal,0,2.40,-4.57);
   sign(o.language==='en'?'COFFEE & LITTLE TREATS':'咖啡与今日点心',0,2.63,-4.51,1.22);for(let i=0;i<3;i++)box(.88-i*.12,.014,.018,cream,0,2.39-i*.12,-4.51);
   rounded(1.25,.06,.47,wood,-1.7,1.16,-3.13);for(let n=0;n<3;n++){const roll=sphere(.105,terracotta,-2.03+n*.31,1.26,-3.11);roll.scale.set(1.25,.65,.8);}
   bench(3.5,-1.5);rounded(1.80,.06,.43,fabric,3.5,.82,-1.5);
  }
  if(env==='gallery'){for(const x of[-3,0,3]){box(1.8,1.6,.12,wood,x,2.1,-4.62);box(1.62,1.43,.13,cream,x,2.1,-4.55);for(let k=0;k<3;k++){const shape=sphere(.23,material(['#c49077','#708f88','#bfa264'][k]),x-.3+k*.3,2.1+Math.sin(k+x)*.2,-4.44);shape.scale.set(1,1.3,.05);}}box(.8,.8,.8,cream,-3.2,.4,-1.6);const sculpture=mesh(new T.TorusKnotGeometry(.35,.055,90,12),metal,-3.2,1.3,-1.6);sculpture.rotation.z=.4;}
 }else{
  box(80,.12,80,material('#aeba8c'),0,-.09,0);box(3.1,.022,34,floorMaterial(true),0,.007,0);
  for(let i=0;i<36;i++){const x=((i*17)%29-14),z=((i*11)%27-13);if(Math.abs(x)<1.8)continue;const rock=sphere(.06+(i%3)*.028,stone,x,.028,z);rock.scale.y=.45;for(let j=0;j<3;j++){const grass=mesh(new T.ConeGeometry(.015,.20+(j%2)*.04,3),green,x+j*.04,.10,z);grass.rotation.z=(j-1)*.2;}}
  for(let i=0;i<8;i++)tree((i%2?1:-1)*(4.8+i%3),-7+Math.floor(i/2)*4,i);
  for(const x of[-2.8,2.8])lamp(x,-3.6);
  for(const side of[-1,1]){const pathEdge=material('#c4b498');for(let n=0;n<24;n++){const z=-11+n*.65;box(.30,.035,.59,pathEdge,side*1.72,.015,z);}}
  for(let n=0;n<12;n++){const x=(n%2?1:-1)*(3.6+(n%3)*.46),z=-6+Math.floor(n/2)*1.8;const bloom=material(['#d9b7ad','#ddd5ac','#bdc9bb'][n%3]);for(let j=0;j<5;j++){const th=j*1.26;const flower=sphere(.035,bloom,x+Math.cos(th)*.07,.18,z+Math.sin(th)*.07);flower.scale.y=.38;}sphere(.022,terracotta,x,.19,z);}
  // A simple bicycle leans at the path edge, built at human scale.
  for(const z of[-.6,.6]){const wheel=mesh(new T.TorusGeometry(.32,.023,8,40),metal,3.5,.36,z);wheel.rotation.y=Math.PI/2;for(let n=0;n<10;n++){const th=n*Math.PI/5;curve([[3.5,.36,z],[3.5,.36+Math.sin(th)*.30,z+Math.cos(th)*.30]],.003,cream);}}curve([[3.5,.36,-.6],[3.5,.80,-.3],[3.5,.36,.28],[3.5,.36,-.6],[3.5,.68,.15],[3.5,.80,-.3]],.018,terracotta);curve([[3.5,.36,.6],[3.5,.85,.44],[3.5,.95,.52],[3.68,.95,.52]],.018,metal);box(.17,.04,.25,metal,3.5,.83,-.32);
  // Small tactile details remain geometry, so they stay crisp when zoomed in.
  for(const side of[-1,1]){box(.18,.08,12,stone,side*1.64,.04,0);plant(side*2.2,4.2);for(let n=0;n<7;n++){const x=side*(2.4+n*.19),z=3.5+Math.sin(n)*.20;cylinder(.009,.009,.24,leaf,x,.12,z);const petal=sphere(.035,n%2?terracotta:cream,x,.25,z);petal.scale.y=.65;}}
  if(env==='residence'){
   // Modern residential wings with tiled roofs, courtyard planters and recessed windows.
   for(const wing of[-1,1]){const x=wing*6;box(4.5,7.8,3.4,stone,x,3.9,-7.8);box(4.55,.18,3.65,terracotta,x,7.84,-7.8);box(4.58,.15,.18,cream,x,.16,-6.05);
    for(let floor=0;floor<5;floor++)for(let col=0;col<3;col++){const xx=x-1.45+col*1.45,y=1.1+floor*1.35;box(.97,1,.10,metal,xx,y,-6.06);box(.87,.88,.04,glass,xx,y,-5.99);box(.03,.91,.055,cream,xx,y,-5.96);box(1.1,.07,.19,cream,xx,y-.54,-5.95);}}
   box(6,2.65,.22,stone,0,1.325,-7.1);box(4,1.9,.08,glass,0,.96,-6.94);for(const x of[-1.9,0,1.9])box(.09,1.95,.12,metal,x,.98,-6.85);box(6.6,.16,2.3,terracotta,0,2.73,-6.8);sign('EVGR',0,2.25,-6.90,1.6);
   bench(-3.2,1.7);bench(3.2,-1.4);for(const x of[-3.4,3.4]){box(1.8,.5,1.2,stone,x,.25,-4.2);plant(x,-4.2,true);}
  }
  if(env==='lagunita'){// Seasonal basin, trees and a walking edge rather than an unrelated indoor dining room.
   const basin=mesh(new T.CircleGeometry(13,80),material('#b9ae87'),-6,-.006,-12);basin.rotation.x=-Math.PI/2;basin.scale.set(1,.6,1);
   for(let i=0;i<26;i++){const th=i/26*Math.PI*2,x=-6+Math.cos(th)*12.5,z=-12+Math.sin(th)*7.5;for(let j=0;j<3;j++)cylinder(.009,.014,.5+j*.1,green,x+j*.09,.26,z);}
   bench(-3.3,1.6);bench(3.4,-1.5);
  }else if(['quad','street'].includes(env)){
   for(let i=0;i<7;i++){const x=-8+i*2.6;box(.4,3.1,.55,stone,x,1.55,-7);box(.62,.14,.76,cream,x,3.1,-7);const arch=mesh(new T.TorusGeometry(1.11,.14,10,48,Math.PI),stone,x+1.3,2.1,-7);arch.rotation.z=0;}
   box(19,.42,1.7,stone,0,3.5,-7);const roof=box(19,.15,2.1,material('#b47760'),0,3.82,-7);roof.rotation.x=.18;
   for(const side of[-1,1])box(6.5,.018,10,floorMaterial(true),side*4.95,.018,0);
   bench(-3.5,1.5);plant(3.6,1,true);
  }else if(env!=='residence'){bench(-3.3,1.6);bench(3.5,-1.5);}
  if(env==='sculpture'){box(.9,.55,.9,stone,3,.275,-3);mesh(new T.TorusKnotGeometry(.46,.10,96,16),metal,3,1.25,-3);}
 }
 return {indoor,environment:env,bench,bedPillow,animate(time){breeze.forEach((c,i)=>{c.rotation.z=Math.sin(time*.55+i*.7)*.006;c.rotation.y=Math.sin(time*.31+i)*.009;});}};
}};
})(globalThis);
