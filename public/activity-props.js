/* Activity tools and small, bounded movements. Only actual participants are rendered. */
(function(root){root.ParallelActivityProps={build(T,world,h,actors,o,set){
 const {box,cylinder,mesh,material,roundedBox:rounded,solid,chair,desk,book}=h,motion=o.motion||'idle',updates=[],wood=material('#b58f6d'),cream=material('#eee5d2'),dark=material('#42504e'),clay=material('#bd876f'),green=material('#8caa8d');
 function tool(item,name,build,hand=0){const group=new T.Group();group.userData.activityProp=name;(item.actor.userData.tools||(item.actor.userData.tools=[])).push(group);(item.actor.userData.hands?.[hand]||item.actor).add(group);build(group);return group;}
 const local=(geo,mat,p,x=0,y=0,z=0)=>{const n=new T.Mesh(geo,mat);p.add(n);n.position.set(x,y,z);n.castShadow=true;return n;};
 function ring(parent,r,t,mat,x,y,z){
  const n=mesh(new T.TorusGeometry(r,t,6,48),mat,x,y,z,parent);n.rotation.x=Math.PI/2;return n;
 }
 function turned(parent,profile,mat,x,y,z){
  const shape=profile.map(([r,h])=>new T.Vector2(r,h));
  return mesh(new T.LatheGeometry(shape,48),mat,x,y,z,parent);
 }
 // A single draw for small repeated details, including the dough and chips.
 function dots(parent,parts){
  const inst=new T.InstancedMesh(new T.SphereGeometry(1,12,9),material('#ffffff'),parts.length);
  const m=new T.Matrix4();
  parts.forEach(([x,y,z,a,b,c,color],i)=>{
   inst.setMatrixAt(i,m.makeScale(a,b,c).setPosition(x,y,z));
   inst.setColorAt(i,new T.Color(color));
  });
  inst.castShadow=true;inst.receiveShadow=true;parent.add(inst);
 }
 function ceramics(item,x,z,phase){
  const rig=item.actor.userData,base=new T.Group();
  base.position.set(x,.30,z+.688);world.add(base);
  const glaze=material('#47847b'),lip=material('#e3b475'),wet=material('#ad573f'),steel=material('#adbdba');
  steel.metalness=.58;steel.roughness=.33;wet.roughness=.32;glaze.roughness=.21;
  item.actor.rotation.y=0;
  chair(x,z);rig.sit();
  // A cantilevered wheel leaves space for both knees and a seated skirt.
  // Its supporting column sits beyond the toes even on the tallest rig.
  solid(x,z+.795,.73,.96);
  cylinder(.216,.226,.063,dark,0,-.268,.352,base);
  cylinder(.131,.17,.858,glaze,0,.178,.352,base);
  cylinder(.145,.147,.052,lip,0,.455,.352,base);
  rounded(.294,.047,.442,glaze,0,.619,.192,base);
  turned(base,[[0,.638],[.293,.638],[.312,.648],[.363,.742],[.355,.769],[.333,.761],[.273,.683],[0,.683]],cream,0,0,0);
  ring(base,.345,.011,glaze,0,.756,0);
  const disk=new T.Group();disk.position.y=.774;base.add(disk);
  cylinder(.253,.244,.067,steel,0,-.034,0,disk);
  for(const r of [.167,.196,.229])ring(disk,r,.0025,dark,0,.001,0);
  // A hollow foot, rounded belly and flared neck, including the inner wall.
  const vessel=turned(disk,[[0,0],[.094,0],[.101,.016],[.102,.041],[.123,.058],
    [.149,.095],[.16,.148],[.159,.182],[.151,.214],[.133,.247],[.109,.274],
    [.096,.298],[.1,.321],[.111,.333],[.109,.342],[.094,.341],[.081,.315],
    [.080,.287],[.115,.235],[.14,.167],[.131,.115],[.086,.049],[0,.049]],wet,0,0,0);
  vessel.userData.activityProp='thrown-vase';
  for(const [r,y]of [[.106,.045],[.125,.064],[.157,.13],[.16,.155],[.16,.174],[.144,.23],[.098,.308],[.106,.337]])
   ring(disk,r,.004,clay,0,y,0);
  const specks=[];
  for(let j=0;j<22;j++){
   const a=j*2.72,r=.17+.06*(Math.sin(j*1.57)*.5+.5);
   specks.push([Math.sin(a)*r,.005,Math.cos(a)*r,.003+j%5*.003,.003,.005,'#c68869']);
  }
  dots(disk,specks);
  // Keep the fingers tangent to the clay while the palms follow the
  // narrowing profile. The upper hand reaches the neck slightly earlier.
  const palms=[1,-1].map(s=>new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,.06*s,.85*s,'ZXY')));
  function form(t){
   const rise=.5+.5*Math.sin(t*1.64+phase);
   rig.torso.rotation.x=.206+.026*rise;
   rig.head.parent.rotation.x=.224+.043*rise;
   disk.rotation.y=t*2.2;
   const scale=rig.shoulder/(1.131*1.55);
   const radius=.197+.031*(scale-1)-.021*rise*rise;
   const belly=.010*(1-T.MathUtils.smoothstep(rise,0,.22));
   rig.reach(0,[x-radius-belly,1.199+rise*.13,z+.615],palms[0]);
   rig.reach(1,[x+radius-.006*rise,1.219+rise*.13,z+.615],palms[1]);
  }
  form(0);updates.push(form);
 }
 function kitchen(item,x,z,phase){
  const actor=item.actor,rig=actor.userData,bake=motion==='bake';
  const table=new T.Group(),solo=actors.length===1,w=solo?1.88:actors.length<=3?1.16:.94;
  table.position.set(x,0,z+.60);world.add(table);
  const panel=material(bake?'#b67157':'#557975'),gold=material('#dda957'),oak=material('#a46942'),tan=material('#ebc688');
  gold.metalness=.43;gold.roughness=.25;
  rounded(w,.095,.824,wood,0,.996,.168,table);solid(x,z+.768,w,.824);
  rounded(w-.14,.836,.638,panel,0,.548,.176,table);
  box(w-.214,.16,.541,dark,0,.06,.187,table);
  for(const s of [-1,1]){
   const a=s*(w-.187)/4;
   rounded((w-.21)/2,.727,.042,panel,a,.537,.504,table);
   rounded((w-.29)/2,.658,.026,panel,a,.536,.533,table);
   rounded(.16,.024,.049,gold,a,.742,.56,table);
  }
  const pot=material(bake?'#6ea8a0':'#b5442f'),food=material(bake?'#f9dc90':'#d78433');
  pot.roughness=.19;
  if(!bake){
   cylinder(.234,.234,.029,dark,0,1.058,0,table);
   ring(table,.203,.005,clay,0,1.073,0);
  }
  turned(table,bake?[[0,1.044],[.121,1.044],[.132,1.073],[.177,1.107],[.209,1.165],[.223,1.269],[.209,1.27],[.186,1.173],[.105,1.078],[0,1.078]]:
   [[0,1.076],[.19,1.076],[.215,1.096],[.219,1.264],[.206,1.264],[.205,1.117],[0,1.117]],pot,0,0,0);
  ring(table,.216,.011,bake?cream:dark,0,1.266,0);
  ring(table,bake?.218:.219,.004,gold,0,1.231,0);
  cylinder(.203,.194,.027,food,0,1.213,0,table);
  if(!bake)for(const s of [-1,1])ring(table,.057,.014,pot,s*.221,1.219,0);
  if(!bake){
   const steam=new T.MeshBasicMaterial({color:'#fff8db',transparent:true,opacity:.30,depthWrite:false});
   for(const [i,a]of [-.103,.015,.117].entries()){
    const path=new T.CatmullRomCurve3([0,1,2,3,4,5].map(j=>new T.Vector3(.018*Math.cos(1.6*j+i),.046*j,0)));
    const strand=mesh(new T.TubeGeometry(path,18,.006,5,false),steam,a,1.231,.112,table);
    updates.push(t=>{
     const height=.64+.33*Math.sin(t*2.14+i*2.7);
     strand.position.y=1.24+.018*Math.cos(t*1.82+i);
     strand.scale.y=height;strand.rotation.y=t*1.45+i;
    });
   }
  }
  const ingredients=new T.Group();table.add(ingredients);
  const pieces=[];
  for(let i=0;i<19;i++){
   const a=i*2.399,r=.041*Math.sqrt(i+1);
   pieces.push([Math.sin(a)*r,1.224,Math.cos(a)*r,.024,.012,.014,bake?'#fff1cc':['#5b823d','#efc26b','#bd3f26'][i%3]]);
  }
  dots(ingredients,pieces);
  if(solo){
   const garnish=[];
   if(bake){
    rounded(.512,.033,.389,dark,.563,1.065,.224,table);
    rounded(.479,.012,.36,cream,.563,1.085,.224,table);
    for(const a of [.413,.563,.713])for(const b of [.14,.308]){
     garnish.push([a,1.11,b,.071,.03,.071,'#ca7938']);
     for(let i=0;i<6;i++)garnish.push([a+.044*Math.cos(i*2.4),1.137,b+.044*Math.sin(i*2.4),.009,.007,.009,'#613629']);
    }
    cylinder(.104,.104,.241,cream,-.613,1.168,.06,table);
    cylinder(.109,.109,.028,oak,-.613,1.303,.06,table);
    for(const a of [-.64,-.505])garnish.push([a,1.117,.313,.056,.079,.057,'#fff5d9']);
    cylinder(.052,.052,.43,oak,-.456,1.105,.491,table).rotation.z=Math.PI/2;
    cylinder(.022,.022,.615,tan,-.456,1.105,.491,table).rotation.z=Math.PI/2;
   }else{
    rounded(.532,.048,.401,oak,-.576,1.069,.226,table);
    for(const a of [-.746,-.627,-.509,-.39]){
     garnish.push([a,1.143,.153,.057,.05,.057,'#c53121'],[a,1.192,.153,.026,.008,.019,'#476635']);
     garnish.push([a,1.11,.307,.047,.014,.051,'#5d8b42'],[a,1.126,.307,.039,.005,.041,'#b4ce70']);
    }
    for(const [a,h]of [[.503,.264],[.696,.203]]){
     cylinder(.074,.071,h,cream,a,1.046+h/2,.227,table);
     cylinder(.076,.075,.034,oak,a,1.055+h,.227,table);
     cylinder(.076,.076,.065,panel,a,1.128,.227,table);
    }
   }
   dots(table,garnish);
  }
  const spoon=tool(item,bake?'whisk':'mixing-spoon',p=>{
   local(new T.CylinderGeometry(.018,.014,.197,16),oak,p);
   local(new T.CylinderGeometry(.019,.017,.036,14),gold,p,0,-.079,0);
   local(new T.CylinderGeometry(.008,.009,.161,12),bake?dark:oak,p,0,-.164,0);
   if(bake){
    for(let i=0;i<3;i++){
     const wire=local(new T.TorusGeometry(.039,.0035,5,20),dark,p,0,-.233,0);
     wire.scale.y=1.62;wire.rotation.y=i*Math.PI/3;
    }
   }else local(new T.SphereGeometry(.044,16,12),oak,p,0,-.254,0).scale.set(.83,1.2,.36);
  });
  actor.rotation.y=0;
  const support=new T.Quaternion().setFromEuler(new T.Euler(-1.33,0,-.90,'ZXY'));
  // Keep the handle between the thumb and fingertips. Solve the hand from
  // the submerged end so that stirring never drives the shaft into the palm.
  const up=new T.Vector3(0,1,0),axis=new T.Vector3(),offset=new T.Vector3();
  spoon.position.set(.030,-.105,-.006);
  spoon.quaternion.setFromUnitVectors(up,new T.Vector3(.5,0,.866).normalize());
  const palm=spoon.quaternion.clone().invert(),grip=new T.Quaternion(),target=new T.Vector3(),point=[];
  function stir(t){
   const angle=t*(bake?3.93:2.36)+phase;
   rig.torso.rotation.x=.132+.011*Math.cos(angle);
   rig.head.parent.rotation.x=.238+.026*Math.sin(angle);
   const a=.076*Math.cos(angle),b=.075*Math.sin(angle);
   ingredients.rotation.y=-angle*.54;
   const scale=rig.bodyRatio;
   spoon.scale.y=1/scale;
   axis.set(-.12+.05*Math.sin(angle),1,-.16+.05*Math.cos(angle)).normalize();
   grip.setFromUnitVectors(up,axis).multiply(palm);
   table.localToWorld(target.set(a,1.204,b));
   target.addScaledVector(axis,.293).addScaledVector(offset.copy(spoon.position).applyQuaternion(grip),-scale);
   rig.reach(0,target.toArray(point),grip);
   // Brace the bowl from outside, or rest the fingers on top of the handle.
   // Compensate for hand width when a taller or shorter model is fitted.
   rig.reach(1,bake?[x+.280+.074*(scale-1),1.255,z+.517]:[x+.292,1.304+.058*(scale-1),z+.494],support);
  }
  stir(0);updates.push(stir);
 }
 function landscape(){
  const page=document.createElement('canvas');page.width=512;page.height=624;
  const c=page.getContext('2d');
  function wash(y,b,colors){
   const g=c.createLinearGradient(0,y,0,b);
   colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
   c.fillStyle=g;c.fillRect(0,y,512,b-y);
  }
  function oval(x,y,a,b,color){
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill();
  }
  function ridge(color,y,d,w,seed){
   c.fillStyle=color;c.beginPath();c.moveTo(0,624);
   for(let x=0;x<=512;x+=8)c.lineTo(x,y+d*(Math.sin(x/w+seed)+.39*Math.cos(.08*x+seed)+.15*Math.cos(.17*x)));
   c.lineTo(512,624);c.fill();
  }
  wash(0,370,['#727da6','#e49887','#ffca8c','#ffe5a2']);
  oval(209,206,57,57,'#fff2bf');
  for(const [x,y,a]of [[423,98,168],[60,140,104],[393,118,82],[80,181,96],[312,223,98]])
   oval(x,y,a,4,'#ffdfbc99');
  ridge('#c68477',272,33,74,2);
  ridge('#916577',312,29,92,-.64);
  ridge('#595575',341,16,74,3);
  wash(358,624,['#fab389','#977488','#426282']);
  for(let j=0;j<52;j++){
   const y=361+j*4;
   oval(209+Math.cos(j*2.5)*j*1.61,y,16+22*Math.sin(j*.87)**2,1.8,'#ffdf92');
   oval(260+Math.sin(j*1.9)*260,y+1,20,1.7,'#f7a483');
  }
  ridge('#2a5059',548,37,83,.6);
  function pine(x,y,h){
   c.fillStyle='#193946';c.fillRect(x-3,y-h,6,h);
   for(let j=0;j<7;j++){
    const w=h*(.046+j*.022),k=y-h+j*.106*h;
    c.beginPath();c.moveTo(x,k);c.lineTo(x-w,k+.25*h);c.lineTo(x+w,k+.25*h);c.fill();
   }
  }
  pine(30,571,229);pine(83,555,134);pine(460,556,263);pine(405,541,156);pine(349,578,127);
  ridge('#193946',588,27,72,2);
  c.strokeStyle='#fff0ca';c.lineWidth=6;c.strokeRect(3,3,506,618);
  const tex=new T.CanvasTexture(page);tex.colorSpace=T.SRGBColorSpace;return tex;
 }
 function paint(item,x,z,phase){
  const actor=item.actor,rig=actor.userData,oak=material('#a56a42'),brass=material('#db9b43');
  actor.rotation.y=.33;
  const stand=new T.Group(),compact=actors.length>1;
  stand.position.set(x+(compact?.47:.62),0,z+.56);stand.rotation.y=1.45;
  stand.userData.activityProp='easel';world.add(stand);
  const w=compact?.69:.87;
  solid(stand.position.x,stand.position.z,w,.31,stand.rotation.y);
  const board=new T.MeshStandardMaterial({map:landscape(),roughness:.92,side:T.DoubleSide});
  mesh(new T.PlaneGeometry(w,1.06),board,0,1.716,0,stand);
  for(const s of [-1,1]){
   box(.058,1.69,.067,oak,.23*s,.837,.079,stand).rotation.z=s*.16;
   box(.056,.061,.20,wood,.264*s,1.119,.034,stand);
  }
  box(.062,2.31,.051,oak,0,1.159,.09,stand);
  box(.058,1.48,.063,oak,0,.727,.33,stand).rotation.x=-.289;
  rounded(w+.084,.061,.189,wood,0,1.155,.015,stand);
  rounded(.174,.052,.168,oak,0,2.252,.029,stand);
  cylinder(.022,.022,.043,brass,0,2.251,-.07,stand).rotation.x=Math.PI/2;
  const palette=tool(item,'palette',grip=>{
   // The thumb supports the underside with the back edge beyond the cuff.
   const p=new T.Group();p.position.set(0,.078,.072);grip.add(p);
   const disk=local(new T.CylinderGeometry(.174,.17,.024,36),wood,p,0,.025,.07);disk.scale.x=1.25;
   const thumb=local(new T.CylinderGeometry(.031,.031,.004,18),dark,p,-.058,.039,.007);
   thumb.scale.x=1.3;
   ['#903630','#f0a82c','#ffefbf','#32736d','#3c4970','#8b5177'].forEach((color,i)=>{
    const a=i*.68-.10;
    const blob=local(new T.SphereGeometry(.03,12,9),material(color),p,.162*Math.cos(a),.046,.068+.117*Math.sin(a));
    blob.scale.y=.58;
   });
  });
  const brush=tool(item,'paint-brush',p=>{
   local(new T.CylinderGeometry(.010,.007,.296,12),oak,p,0,.041,0);
   local(new T.CylinderGeometry(.013,.011,.057,12),brass,p,0,.207,0);
   local(new T.ConeGeometry(.015,.056,12),material('#ffc17a'),p,0,.263,0);
  },1);
  const inv=new T.Quaternion(),tilt=new T.Quaternion().setFromEuler(new T.Euler(.31,0,.1));
  const support=new T.Quaternion().setFromEuler(new T.Euler(-1.63,.44,.3,'YZX'));
  const tip=new T.Vector3(),axis=new T.Vector3(0,1,0),delta=new T.Vector3();
  function stroke(t){
   const beat=t*2.55+phase;
   rig.torso.rotation.x=.035+.014*Math.cos(beat);
   rig.head.parent.rotation.y=.41+.054*Math.sin(beat);
   rig.head.parent.rotation.x=.16+.027*Math.cos(beat*.71);
   tip.set(.066*Math.sin(beat)+.06,1.66+.035*Math.cos(beat*1.4),-.005);
   stand.localToWorld(tip);
   rig.reach(1,[tip.x-.179,tip.y-.054,tip.z-.219]);
   rig.reach(0,[x-.135,rig.shoulder-.36+.014*Math.sin(beat),z+.421],support);
   palette.parent.getWorldQuaternion(inv);
   palette.quaternion.copy(inv.invert()).multiply(tilt);
   // Transform the physical contact point into the hand frame, including
   // short/tall avatar scaling. The brush's local Y axis ends at the canvas.
   delta.copy(tip);brush.parent.worldToLocal(delta);
   brush.scale.y=delta.length()/.291;
   brush.quaternion.setFromUnitVectors(axis,delta.normalize());
  }
  stroke(0);updates.push(stroke);
 }
 function acoustic(item,x,z,phase){
  const actor=item.actor,rig=actor.userData;
  actor.rotation.y=0;
  chair(x,z);rig.sit(.53);
  const instrument=new T.Group();
  instrument.rotation.z=-1.216;
  instrument.userData.activityProp='guitar';world.add(instrument);
  const rose=material('#703820'),spruce=material('#d99449'),gold=material('#f9d697'),black=material('#321f1a');
  const shape=new T.Shape();shape.moveTo(0,-.33);
  shape.bezierCurveTo(.247,-.33,.264,-.171,.177,-.046);
  shape.bezierCurveTo(.105,.061,.202,.078,.170,.188);
  shape.bezierCurveTo(.146,.251,.051,.257,0,.257);
  shape.bezierCurveTo(-.051,.257,-.146,.251,-.170,.188);
  shape.bezierCurveTo(-.202,.078,-.105,.061,-.177,-.046);
  shape.bezierCurveTo(-.264,-.171,-.247,-.33,0,-.33);
  const shell=new T.ExtrudeGeometry(shape,{depth:.111,bevelSize:.009,bevelThickness:.011,bevelSegments:3,curveSegments:12});
  local(shell,rose,instrument,0,0,-.061);
  local(new T.ShapeGeometry(shape),spruce,instrument,0,0,.063);
  local(new T.CircleGeometry(.080,32),gold,instrument,0,.013,.064);
  local(new T.CircleGeometry(.073,32),rose,instrument,0,.013,.065);
  local(new T.CircleGeometry(.066,32),black,instrument,0,.013,.066);
  const strip=(w,h,d,m,a,b,c)=>local(new T.BoxGeometry(w,h,d),m,instrument,a,b,c);
  strip(.18,.046,.012,rose,0,-.173,.069);
  strip(.105,.01,.018,gold,0,-.168,.072);
  strip(.081,.64,.044,black,0,.442,.047);
  strip(.106,.172,.052,rose,0,.83,.039);
  const trim=new T.InstancedMesh(new T.BoxGeometry(),gold,24);
  const matrix=new T.Matrix4();let ix=0;
  const accent=(w,h,d,a,b,c)=>trim.setMatrixAt(ix++,matrix.makeScale(w,h,d).setPosition(a,b,c));
  for(let i=0;i<12;i++)accent(.078,.003,.003,0,.719-i*.057+i*i*.00085,.071);
  for(let i=0;i<6;i++){
   accent(.0018,.935,.0025,(i-2.5)*.011,-.175+.4675,.082);
   accent(.026,.021,.027,i%2?.061:-.061,.786+Math.floor(i/2)*.046,.048);
  }
  instrument.add(trim);
  const pt=new T.Vector3();
  const pick=new T.Quaternion().setFromEuler(new T.Euler(-.151,1.210,.899));
  const fret=new T.Quaternion().setFromEuler(new T.Euler(-1.816,-.892,.534));
  const over=new T.Vector3(-.42,1,1),under=new T.Vector3(.58,-1,.8);
  let fitted;
  function play(t){
   const beat=t*5.5+phase;
   const scale=rig.bodyRatio;
   if(scale!==fitted){
    // In playing position the lower bout extends .291 below the origin.
    // Re-seat it on the lap when a wardrobe change alters body proportions.
    const compact=.76*scale;
    instrument.position.set(x-.02*scale,rig.seatTop+.001+.31*scale+.291*compact,z+.27*scale);
    instrument.scale.setScalar(compact);instrument.updateMatrix();
    fitted=scale;
   }
   rig.torso.rotation.y=.19;
   rig.torso.rotation.z=-.024+.022*Math.cos(beat*.36);
   rig.head.parent.rotation.x=.113+.055*Math.cos(beat*.6);
   // Targets lie on the strings. Offset each palm by its thumb or
   // fingertip, so the picking arm passes above, the fret arm below.
   pt.set(.056*Math.sin(beat),.008,.083).applyMatrix4(instrument.matrix);
   rig.reach(0,[pt.x-.070*scale,pt.y+.007*scale,pt.z+.102*scale],pick,over);
   pt.set(0,.51+.062*Math.sin(beat*.47),.083).applyMatrix4(instrument.matrix);
   rig.reach(1,[pt.x+.034*scale,pt.y-.088*scale,pt.z-.022*scale],fret,under);
  }
  play(0);updates.push(play);
 }
 function microphone(item,phase){
  const actor=item.actor,rig=actor.userData;
  const grille=material('#70777b'),gold=material('#ebc287');
  grille.roughness=.34;grille.metalness=.38;
  const mic=tool(item,'microphone',p=>{
   local(new T.CylinderGeometry(.031,.024,.238,16),dark,p,0,-.019,0);
   const cap=local(new T.SphereGeometry(.056,20,12),grille,p,0,.145,0);cap.scale.y=1.17;
   local(new T.CylinderGeometry(.040,.036,.024,16),gold,p,0,.098,0);
   local(new T.CylinderGeometry(.057,.057,.008,20),dark,p,0,.145,0);
   local(new T.CylinderGeometry(.026,.024,.016,16),gold,p,0,-.135,0);
  });
  // Seat the handle against the thumb and fingertips rather than through
  // the centre of the hand. Keep its orientation fixed in wrist space.
  mic.position.set(.055,-.100,-.025);
  mic.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(.787,-.025,.617).normalize());
  const hold=new T.Quaternion().setFromEuler(new T.Euler(-1.758,-.190,.668));
  const target=new T.Vector3(),palm=new T.Quaternion(),point=[];
  function sing(t){
   const beat=t*3+phase;
   rig.torso.rotation.z=.031*Math.sin(beat);
   rig.head.parent.rotation.z=.041*Math.sin(beat+.64);
   rig.head.parent.rotation.x=-.033*Math.cos(beat*.5);
   const scale=rig.bodyRatio;
   target.set(-.028-.18*scale,rig.headY-.096-.095*scale+.017*Math.sin(beat*.5),.299+.041*scale);
   actor.localToWorld(target);
   rig.reach(0,target.toArray(point),actor.getWorldQuaternion(palm).multiply(hold));
   rig.arms[1].rotation.z=.09+.07*Math.sin(beat);
   rig.elbows[1].rotation.x=-.45-.19*Math.cos(beat);
  }
  sing(0);updates.push(sing);
 }
 // A four-hand duet shares one instrument. All static parts are local to its
 // origin, so the same geometry and hand targets work for solo and ensemble.
 function grand(x,z,width){
  const root=new T.Group();world.add(root);root.position.set(x,0,z);root.userData.activityProp='grand-piano';
  solid(x,z+1.24,width,1.88);
  const lacquer=material('#202731'),brass=material('#d6a555'),felt=material('#933d43'),ebony=material('#151b25');
  lacquer.roughness=.13;lacquer.metalness=.36;brass.roughness=.29;brass.metalness=.62;
  const half=width/2,pitch=(width-.19)/52;
  // Box instances keep the keybed, strings and fittings to a few draw calls.
  const batch=new Map(),matrix=new T.Matrix4();
  function detail(mat,w,h,d,a,b,c){
   if(!batch.has(mat))batch.set(mat,[]);
   batch.get(mat).push(matrix.makeScale(w,h,d).setPosition(a,b,c).clone());
  }
  function blocks(mat,poses){
   const n=new T.InstancedMesh(new T.BoxGeometry(),mat,poses.length);
   poses.forEach((m,j)=>n.setMatrixAt(j,m));
   n.castShadow=n.receiveShadow=true;root.add(n);return n;
  }
  // Local XY outline is laid flat on the frame, with the bass strings on +X.
  const rim=new T.Shape();
  rim.moveTo(-1,.63);rim.lineTo(1,.63);rim.lineTo(1,1.72);
  rim.bezierCurveTo(1,2.30,.09,2.29,-.13,1.95);
  rim.bezierCurveTo(-.40,1.49,-1,1.66,-1,1.13);rim.closePath();
  function shell(mat,y,h,inset){
   const g=new T.ExtrudeGeometry(rim,{depth:h,bevelSegments:2,bevelSize:.008,bevelThickness:.006,curveSegments:14});
   const m=mesh(g,mat,0,y,1.25*inset,root);
   m.scale.set(half-inset,1-inset,1);m.rotation.x=Math.PI/2;
  }
  // Recess the soundboard below the rim. Copper-wound bass strings cross
  // over the shorter steel strings, with pins along both bridges.
  const copper=material('#c8813c'),steel=material('#f2d69a');
  copper.roughness=.31;copper.metalness=.58;steel.metalness=.56;steel.roughness=.26;
  const contour=rim.getPoints(24);
  function inlay(y,inset,mat,depth=.012){
   const edge=new T.Shape(contour);
   const hole=new T.Path(contour.map(p=>new T.Vector2(p.x*(1-inset),1.28+(p.y-1.28)*(1-inset))));
   edge.holes.push(hole);
   const part=mesh(new T.ExtrudeGeometry(edge,{depth,bevelEnabled:false}),mat,0,y,0,root);
   part.rotation.x=Math.PI/2;part.scale.x=half;
  }
  // Keep the underside above bent knees and the front fold of a long skirt.
  shell(lacquer,1.037,.128,0);
  shell(material('#653620'),1.048,.018,.018);
  inlay(1.135,.054,lacquer,.114);inlay(1.140,.024,brass);
  for(let j=0;j<66;j++){
   const u=(j-32.5)/35.5,bass=j>=44;
   const end=1.32+.66/(1+Math.exp(-7*(u+.17)))-.39*Math.pow(Math.abs(u),9);
   const dx=bass?-.45+.04*u:.165-.10*u;
   const x0=u*half,y=bass?1.092:1.071,length=Math.hypot(end-.835,dx);
   const mat=bass?copper:steel;
   if(!batch.has(mat))batch.set(mat,[]);
   batch.get(mat).push(new T.Matrix4().makeRotationY(Math.atan2(dx,end-.835))
    .scale(new T.Vector3(bass?.006:.0035,.005,length)).setPosition(x0+dx/2,y,(end+.835)/2));
   detail(brass,.013,.035,.014,x0,1.086,.838);
   detail(brass,.021,.038,.017,x0+dx,y-.012,end);
  }
  for(const [a,d]of [[-.77,.47],[-.35,.63],[.09,.92],[.62,1.17]]){
   detail(brass,.046,.052,d,half*a,1.116,.815+d/2);
   detail(steel,.017,.006,d,half*a,1.144,.815+d/2);
  }
  detail(felt,width-.18,.014,.027,0,1.102,.864);detail(brass,width-.16,.06,.06,0,1.116,.808);
  // Front flap folded back. The low prop and hinged side keep faces and
  // hands clear of the lid, including across the four-hand duet.
  const pivot=new T.Group();pivot.position.set(-half,1.17,0);root.add(pivot);
  pivot.rotation.z=actors.length===1&&actors[0].actor.userData.height>2.34?.20:.135;
  const top=new T.Shape();
  top.moveTo(-1,1.13);top.lineTo(.795,1.13);
  top.bezierCurveTo(.965,1.13,1,1.31,1,1.72);
  top.bezierCurveTo(1,2.30,.09,2.29,-.13,1.95);
  top.bezierCurveTo(-.40,1.49,-1,1.66,-1,1.13);top.closePath();
  function lidFace(mat,depth,y){
   const panel=mesh(new T.ExtrudeGeometry(top,{depth,bevelSegments:2,bevelSize:.007,bevelThickness:.005,curveSegments:16}),mat,half,y,0,pivot);
   panel.rotation.x=Math.PI/2;panel.scale.set(half,1,1);
  }
  lidFace(lacquer,.029,.018);lidFace(brass,.008,-.011);
  rounded(width*.845,.023,.174,lacquer,half*.955,.041,1.222,pivot);
  for(const u of [.16,.50,.84])box(.129,.016,.024,brass,u*width,.05,1.14,pivot);
  const foot=new T.Vector3(half*.77,1.102,1.504),tip=new T.Vector3(width*.876,-.025,1.495);
  tip.applyEuler(pivot.rotation).add(pivot.position);
  const mid=foot.clone().lerp(tip,.5);
  const prop=cylinder(.015,.023,foot.distanceTo(tip),lacquer,mid.x,mid.y,mid.z,root);
  prop.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tip.sub(foot).normalize());
  for(const dz of [1.18,1.28])detail(brass,.045,.054,.161,-half,1.15,dz);
  rounded(width,.095,.40,lacquer,0,.969,.49,root);
  detail(ebony,width-.10,.019,.32,0,1.027,.485);
  detail(felt,width-.14,.017,.02,0,1.068,.644);
  detail(brass,width-.032,.011,.011,0,.97,.283);
  for(const s of [-1,1]){
   rounded(.085,.11,.40,lacquer,s*(half-.042),1.05,.5,root);
   detail(brass,.075,.008,.38,s*(half-.042),1.109,.5);
  }
  for(const [a,b]of [[-half+.103,.49],[half-.103,.49],[.48,1.96]]){
   cylinder(.088,.042,.86,lacquer,a,.51,b,root);
   cylinder(.081,.079,.025,brass,a,.775,b,root);
   cylinder(.048,.048,.093,brass,a,.107,b,root);
   cylinder(.042,.042,.052,ebony,a,.045,b,root).rotation.z=Math.PI/2;
  }
  for(const x of [-.138,.138]){
   detail(brass,.055,.032,.063,x,.208,1.036);
   detail(brass,.058,.031,.061,x,.732,1.036);
  }
  for(const s of [-1,1])detail(lacquer,.048,.72,.055,.14*s,.471,1.034);
  for(const j of [-1,0,1]){
   detail(brass,.016,.65,.017,j*.072,.48,1.03);
   const pedal=rounded(.051,.022,.21,brass,j*.072,.10,.868,root);
   pedal.rotation.x=-.13;
   if(j===-1)updates.push(t=>{pedal.rotation.x=-.13-.077*Math.sin(t*2.55);});
  }
  detail(lacquer,.376,.104,.13,0,.132,1.02);
  // Original, two-page study on the music rest.
  const page=document.createElement('canvas');page.width=512;page.height=320;
  const c=page.getContext('2d');
  c.fillStyle='#fff4d5';c.fillRect(0,0,512,320);
  c.fillStyle='#d2bd98';c.fillRect(252,0,8,320);c.fillStyle='#594235';
  for(const offset of [20,276]){
   c.font='bold 15px serif';c.fillText('Adagio',offset+77,23);
   c.font='italic 16px serif';c.fillText('p',offset+15,87);
   for(let j=0;j<5;j++){
    const y=61+j*52;
    for(let k=-2;k<=2;k++)c.fillRect(offset,y+k*5,216,1.4);
    for(let k=0;k<=2;k++)c.fillRect(offset+108*k,y-10,1.6,21);
    c.font='19px serif';c.fillText(j%2?'𝄢':'𝄞',offset+4,y+6);
    for(let k=1;k<12;k++){
     const px=offset+9+k*18,py=y+Math.round(3*Math.sin(k*1.35+j))*3;
     c.beginPath();c.ellipse(px,py,5,3.6,-.4,0,Math.PI*2);c.fill();c.fillRect(px+3,py-18,1.7,18);
    }
   }
  }
  const map=new T.CanvasTexture(page);map.colorSpace=T.SRGBColorSpace;
  const paper=new T.PlaneGeometry(.513,.309,12,1);
  const pos=paper.attributes.position;
  for(let i=0;i<pos.count;i++){
   const u=Math.abs(pos.getX(i))/.2565;
   pos.setZ(i,.021*Math.sin(Math.PI*u)+.009*u);
  }
  paper.computeVertexNormals();
  const score=mesh(paper,new T.MeshStandardMaterial({map,side:T.DoubleSide}),0,1.285,.729,root);
  score.rotation.x=.31;
  for(const s of [-1,1])detail(brass,.011,.070,.013,.212*s,1.157,.690);
  detail(lacquer,.60,.033,.12,0,1.117,.70);
  detail(brass,.55,.021,.019,0,1.143,.656);
  const white=[],keyScale=new T.Vector3(pitch*.935,.048,.298);
  const keyTop=1.072,keyY=keyTop-keyScale.y/2;
  for(let j=0;j<52;j++){
   const a=(j-25.5)*pitch;
   white.push(matrix.makeScale(keyScale.x,keyScale.y,keyScale.z).setPosition(a,keyY,.49).clone());
   if(j<51&&![1,4].includes(j%7))detail(ebony,pitch*.58,.046,.132,a+pitch/2,1.084,.571);
  }
  for(const [mat,parts]of batch)blocks(mat,parts);
  const keys=blocks(material('#fff6e8'),white);
  keys.instanceMatrix.setUsage(T.DynamicDrawUsage);keys.name='white-keys';
  const previous=[];
  updates.push(()=>{for(const k of previous)keys.setMatrixAt(k,white[k]);previous.length=0;});
  return function pianist(actor,part){
   const rig=actor.userData,a=actor.position.x-x;
   // Rounded edges add .0155 to the cushion's nominal top.
   actor.rotation.y=0;rig.sit(.526);
   const bench=new T.Group();bench.position.set(a,0,-.092);root.add(bench);
   solid(x+a,z-.092,.80,.44);
   rounded(.746,.075,.385,lacquer,0,.387,0,bench);
   rounded(.79,.093,.416,material('#783845'),0,.463,0,bench);
   for(const dx of [-.31,.31])for(const dz of [-.133,.133]){
    cylinder(.037,.025,.365,lacquer,dx,.192,dz,bench);
    cylinder(.029,.028,.048,brass,dx,.035,dz,bench);
   }
   const melody=[0,2,4,3,2,0,-1,0,2,4,5,4,2,1,0,-2],bass=[0,2,-1,1,-2,0,-3,-1];
   // Roll each palm so one fingertip follows the descending key while
   // its neighbour stays clear of the higher, unpressed key.
   const palms=[1,-1].map(s=>new T.Quaternion().setFromEuler(new T.Euler(-1.52,s*.601,s*.636)));
   // Lift the outside elbow enough for the cuff to clear the key fronts.
   const poles=[-1,1].map(s=>new T.Vector3(s,.15,-.18));
   function note(hand,t,phrase){
    const i=Math.floor(t),p=t-i;
    const center=Math.round(25.5+(a+(hand?1:-1)*.259)/pitch);
    const k=center+phrase[i%phrase.length],next=center+phrase[(i+1)%phrase.length];
    const shift=T.MathUtils.smoothstep(p,.70,1),press=T.MathUtils.smoothstep(p,0,.12)*(1-T.MathUtils.smoothstep(p,.61,.79));
    const dx=(k+(next-k)*shift-25.5)*pitch;
    const drop=.005*press;
    matrix.makeRotationX(-.035*press).scale(keyScale).setPosition((k-25.5)*pitch,keyY-drop,.49);
    keys.setMatrixAt(k,matrix);keys.instanceMatrix.needsUpdate=true;previous.push(k);
    const scale=rig.bodyRatio;
    rig.reach(hand,[x+dx+(hand?1:-1)*.015*scale,keyTop-drop+.0695*scale+.020*Math.sin(shift*Math.PI),z+.501-.118*scale],palms[hand],poles[hand]);
   }
   function play(t){
    const beat=Math.max(0,t)*3.25+part*.19;
    rig.torso.rotation.x=.055+.012*Math.sin(beat*Math.PI*.5);
    rig.torso.rotation.z=.032*Math.sin(beat*.64);
    rig.head.parent.rotation.y=.084*Math.sin(beat*.41);
    rig.head.parent.rotation.z=.022*Math.sin(beat*.57);
    rig.head.parent.rotation.x=.20+.054*Math.cos(beat*.72);
    note(0,beat,melody);note(1,beat*.5,bass);
   }
   play(0);updates.push(play);
  };
 }
 // Centre each keyboard between two players. A spare soloist has their own.
 // The outside edge of a single grand extends farther past its player
 // than that of a shared instrument. Measure the finished ensemble once.
 const pianoBounds=motion==='piano'&&actors.length>1?new T.Box3():null;
 if(motion==='piano'){
  const spacing=1.29,count=actors.length,offset=count>1&&count%2?.5:0;
  for(let i=0;i<actors.length;i+=2){
   const pair=actors.slice(i,i+2),extra=pair.length===1?offset/2:-offset/2;
   const centre=(i+(pair.length-count)*.5)*spacing+extra;
   const z=actors[i].actor.position.z,seat=grand(centre,z,pair.length===1?2.06:2.52);
   pair.forEach(({actor},j)=>{
    actor.position.set(centre+(j-(pair.length-1)/2)*spacing,0,z);seat(actor,j);
   });
  }
  if(pianoBounds)for(const node of world.children){
   if(node.userData.activityProp==='grand-piano')pianoBounds.expandByObject(node);
  }
 }
 const tennis=o.activityKey==='tennis';
 if(motion==='racket'){
  // Players face +Z. Leave room for a full swing on the practice side.
  const netZ=tennis?3.44:4.50,half=tennis?7.32:6.7,doubles=tennis?3.3:3.05,singles=tennis?2.48:2.59;
  const surface=.0475,post=tennis?3.52:doubles,top=surface+(tennis?1.07:1.55);
  const mount=tennis?surface-.01:surface;
  const court=material(tennis?'#4383a7':'#438e78'),border=material(tennis?'#629282':'#49776e');
  box(7.24,.055,2*half+1.8,border,0,.01,netZ);
  box(2*doubles+.044,.025,2*half+.044,court,0,.035,netZ);
  const marks=[],mark=(x,z,w,d)=>marks.push([x,netZ+z,w,d]);
  const service=tennis?3.94:1.98;
  for(const side of[-1,1]){
   for(const edge of[singles,doubles])mark(side*edge,0,.043,2*half);
   mark(0,side*half,2*doubles+.043,.044);
   mark(0,side*service,2*(tennis?singles:doubles),.042);
   if(tennis)mark(0,side*(half-.07),.042,.14);
   else{
    mark(0,side*(half-.76),2*doubles,.042);
    mark(0,side*(half+service)/2,.042,half-service);
   }
   cylinder(.036,.04,top-mount,dark,side*post,(mount+top)/2,netZ);
   cylinder(.083,.095,.052,dark,side*post,mount+.026,netZ);
  }
  if(tennis)mark(0,0,.042,2*service);
  const lines=new T.InstancedMesh(new T.BoxGeometry(1,.0016,1),cream,marks.length),matrix=new T.Matrix4();
  marks.forEach(([x,z,w,d],i)=>lines.setMatrixAt(i,matrix.makeScale(w,1,d).setPosition(x,surface,z)));
  lines.receiveShadow=true;lines.name='court-lines';world.add(lines);
  // The badminton mesh stops well above the ground. Keep the tape and
  // mesh on the same curve, with a deeper dip at the tennis centre strap.
  const drop=tennis?.156:.026,depth=tennis?1.04:.76;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');c.strokeStyle='#ffffff';c.lineWidth=1.7;
  for(let n=8;n<128;n+=16){c.beginPath();c.moveTo(n,0);c.lineTo(n,128);c.moveTo(0,n);c.lineTo(128,n);c.stroke();}
  const tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(tennis?14:18,2);
  const net=new T.MeshStandardMaterial({color:'#224b4c',map:tex,transparent:true,opacity:.64,side:T.DoubleSide,depthWrite:false,roughness:1});
  const band=cream.clone();band.side=T.DoubleSide;
  for(const tape of[false,true]){
   const panel=new T.PlaneGeometry(post*2,tape?.045:depth,32,1),p=panel.attributes.position;
   for(let j=0;j<p.count;j++){
    const u=p.getX(j)/post,dip=drop*(1-u*u);
    p.setY(j,p.getY(j)-(tennis&&!tape&&p.getY(j)<0?0:dip));
   }
   const part=mesh(panel,tape?band:net,0,top-(tape?0:depth*.5),tape?netZ+.003:netZ);
   part.name=tape?'net-tape':'court-net';part.castShadow=false;
  }
  if(tennis)box(.05,top-drop-surface,.017,cream,0,(top-drop+surface)/2,netZ);
 }
 // Each grip is a palm centre and a wrist orientation in prop space. Keep
 // the object on its carrying hand and solve both hands in the same frame.
 // Read the current scale each time: wardrobe changes can resize the body.
 function carry(item,prop,...grips){
  const actor=item.actor,rig=actor.userData;
  const origin=new T.Vector3(),aim=new T.Vector3(),delta=new T.Vector3();
  const frame=new T.Quaternion(),wrist=new T.Quaternion(),angle=new T.Euler(),target=[];
  const pole=grips.length===1?new T.Vector3(grips[0][0] ? .62 : -.62,-.9,-.2):undefined;
  const holds=grips.map(([i,x,y,z,pitch=-Math.PI/2,yaw=i ? .49 : -.49,roll=0])=>({
   i,offset:new T.Vector3(x,y,z),palm:new T.Quaternion().setFromEuler(angle.set(pitch,yaw,roll))
  }));
  prop.quaternion.copy(holds[0].palm).invert();
  prop.position.copy(holds[0].offset).negate().applyQuaternion(prop.quaternion);
  return (x,y,z,pitch=0,yaw=0,roll=0)=>{
   const scale=rig.bodyRatio;
   actor.getWorldQuaternion(frame);
   actor.getWorldPosition(origin).add(delta.set(x,y,z).multiplyScalar(scale).applyQuaternion(frame));
   frame.multiply(wrist.setFromEuler(angle.set(pitch,yaw,roll)));
   for(const {i,offset,palm} of holds){
    aim.copy(offset).multiplyScalar(scale).applyQuaternion(frame).add(origin);
    rig.reach(i,aim.toArray(target),wrist.copy(frame).multiply(palm),pole);
   }
  };
 }
 for(const [i,item]of actors.entries()){
  const actor=item.actor,rig=actor.userData,x=actor.position.x,z=actor.position.z,phase=i*.7;
  rig.activityMotion=motion;
  if(['cook','bake'].includes(motion)){
   kitchen(item,x,z,phase);
  }else if(motion==='photo'){
   const camera=tool(item,'camera',p=>{
    local(new T.BoxGeometry(.22,.14,.09),dark,p);
    local(new T.CylinderGeometry(.05,.05,.065,24),dark,p,0,0,.077).rotation.x=Math.PI/2;
    local(new T.CircleGeometry(.037,24),material('#76999a'),p,0,0,.110);
    local(new T.BoxGeometry(.058,.025,.04),cream,p,0,.081,-.018);
    local(new T.BoxGeometry(.138,.09,.004),material('#637978'),p,0,0,-.046);
   });
   const frame=carry(item,camera,[0,-.155,.039,-.01],[1,.155,.039,-.01]);
   updates.push(t=>{
    const lift=T.MathUtils.smoothstep(Math.sin(t*1.18+phase),-.65,.64);
    frame(.022*Math.sin(t*.83+phase),1.60+.477*lift,.455-.040*lift,.22*(1-lift));
    rig.head.parent.rotation.x+=.20*(1-lift);
   });
  }else if(motion==='paint'){
   paint(item,x,z,phase);
  }else if(motion==='pottery'){
   ceramics(item,x,z,phase);
  }else if(motion==='guitar'){
   acoustic(item,x,z,phase);
  }else if(motion==='sing'){
   microphone(item,phase);
  }else if(motion==='browse'){
   const cover=tool(item,'book',p=>{
    local(new T.BoxGeometry(.32,.24,.04),green,p);
    for(const side of [-1,1])local(new T.BoxGeometry(.148,.222,.009),cream,p,side*.078,0,-.023);
    local(new T.BoxGeometry(.021,.24,.006),wood,p,0,0,.021);
   });
   const read=carry(item,cover,[0,-.197,.065,-.02,-2.21],[1,.197,.065,-.02,-2.21]);
   updates.push(t=>{
    const scan=Math.sin(t*1.37+phase);
    read(.014*scan,1.556+.018*Math.sin(t*.85+phase),.443,.64+.026*scan);
    rig.head.parent.rotation.x+=.255;
    rig.head.parent.rotation.y+=.065*scan;
   });
  }else if(motion==='shop'){
   const bag=tool(item,'shopping-bag',p=>{
    local(new T.BoxGeometry(.23,.27,.12),clay,p,0,-.265,0);
    local(new T.TorusGeometry(.065,.008,8,24),wood,p,0,-.078,0).scale.y=1.2;
    local(new T.BoxGeometry(.22,.006,.112),dark,p,0,-.129,0);
    for(const side of [-1,1]){
     local(new T.BoxGeometry(.11,.061,.005),cream,p,0,-.265,side*.06);
     local(new T.BoxGeometry(.041,.061,.005),green,p,side*.115,-.265,0).rotation.y=Math.PI/2;
    }
   },1);
   const hold=carry(item,bag,[1,0,.025,.053,-.27,.49-Math.PI/2]);
   updates.push(t=>hold(.397,1.218+.008*Math.sin(t*1.7+phase),.260+.021*Math.cos(t*1.7+phase),0,Math.PI/2));
  }else if(motion==='racket'){
   const racket=tool(item,'racket',p=>{
    local(new T.CylinderGeometry(.016,.014,.24,12),dark,p,0,.08,0);
    const width=tennis?.155:.111,height=tennis?.20:.146,y=tennis?.492:.538;
    const frame=material(tennis?'#ae4935':'#245675'),trim=material(tennis?'#efb44f':'#57c4b6');
    local(new T.TorusGeometry(width,tennis?.014:.009,8,40),frame,p,0,y).scale.y=height/width;
    local(new T.CylinderGeometry(.019,.019,.022,12),trim,p,0,.194);
    if(tennis){
     for(const side of[-1,1]){
      const throat=local(new T.CylinderGeometry(.011,.014,.155,10),frame,p,side*.04,.259);
      throat.rotation.z=-side*.52;
     }
    }else local(new T.CylinderGeometry(.007,.008,.209,10),dark,p,0,.295);
    // Clip both sets of strings to the ellipse and batch them in one draw.
    const grid=new T.InstancedMesh(new T.BoxGeometry(1,1,.002),cream,30),m=new T.Matrix4();
    for(let j=-7;j<=7;j++){
     const u=j/8,chord=2*Math.sqrt(1-u*u);
     grid.setMatrixAt((j+7)*2,m.makeScale(width*chord,.0028,1).setPosition(0,y+height*u,0));
     grid.setMatrixAt((j+7)*2+1,m.makeScale(.0028,height*chord,1).setPosition(width*u,y,0));
    }
    p.add(grid);
   },1);
   const swing=carry(item,racket,[1,.066,0,-.03]),group=actors.length>1;
   updates.push(t=>{
    const s=Math.sin(2.8*t+phase),c=Math.cos(2.8*t+phase);
    // Return outside the face. In a group angle the frame forward to
    // clear the next player's waving hand when both turn inwards.
    const pitch=group?.52+.10*s:.20+.16*s,yaw=.31*c-(group?.19:0);
    swing(.317+.056*s,1.445+.104*c,.496+.069*c,pitch,yaw,-.210+.075*s);
   });
  }else if(motion==='stretch'){
   // A rubber mat sits on the boards (-.02). Account for the bevel at both
   // ends. Dancers need an uninterrupted floor to turn on.
   const mat=rounded(1.02,.030,2.14,material(i%2?'#b7a6b2':'#88afa1'),x,0,z);
   mat.name='yoga-mat';
   for(const side of[-1,1])for(const stripe of [0,.042])
     box(.929,.001,.013,cream,x,.0201,z+side*(.988-stripe));
  }else if(['write','type','read','puzzle'].includes(motion)&&!rig.seated&&set.environment!=='room'){
   desk(x,z+.9,actors.length>1?1.1:1.7);chair(x,z);rig.sit();book(x-.18,1.12,z+.68,true);
  }else if(motion==='tidy'){
   const linen=tool(item,'folded-linen',p=>{
    // The bevel adds .0225 to both dimensions, yielding a .32 × .09 fold.
    rounded(.2975,.0675,.21,cream,0,0,0,p);
    rounded(.31,.011,.01,green,0,-.015,.103,p);
   });
   const fold=carry(item,linen,[0,-.206,0,-.06],[1,.206,0,-.06]);
   updates.push(t=>{
    const s=Math.sin(t*1.45+phase);
    fold(.058*s,1.425+.051*Math.cos(t*1.45+phase),.51+.025*s);
    rig.head.parent.rotation.x+=.18;
   });
  }else if(motion==='party'){
   const cup=tool(item,'party-cup',p=>local(new T.CylinderGeometry(.052,.041,.11,20),cream,p),1);
   const toast=carry(item,cup,[1,.103,0,-.03]);
   updates.push(t=>{
    const s=Math.sin(t*1.54+phase);
    toast(.228+.046*s,1.527+.141*s,.446+.037*s);
   });
  }
  updates.push(t=>{if(o.manual||rig.lying)return;const s=Math.sin(t*.85+phase);
   if(['type','write','puzzle','board'].includes(motion)){rig.arms.forEach((b,j)=>b.rotation.x=-.78+(j?.04:.08)*s);rig.elbows.forEach((b,j)=>b.rotation.x=-.85+Math.sin(t*.9+j+phase)*.055);}
   if(motion==='stretch'){
    // In a group, reach up and slightly forward instead of across the next mat.
    const group=actors.length>1;
    rig.arms.forEach((arm,j)=>{
     const side=j?1:-1;
     arm.rotation.set(group?.5:0,0,side*(group?2.31+s*.026:1.85+s*.10));
     rig.elbows[j].rotation.set(group?-.16:-.07,0,group?side*.46:0);
    });
    rig.torso.rotation.z=s*(group?.013:.045);
   }
   if(motion==='dance'){
    rig.arms.forEach((arm,j)=>{
     const side=j?1:-1,beat=Math.sin(t*3+phase+j*Math.PI);
     if(actors.length>1){
      arm.rotation.set(-.52+.45*beat,0,side*.03*beat);
      rig.elbows[j].rotation.set(-.78+.36*beat,0,-.08*side);
     }else arm.rotation.set(-.2,0,side*(.5+Math.sin(t*1.5+j)*.18));
    });
    rig.torso.rotation.y=s*.07;
    rig.torso.rotation.z=.035*Math.sin(t*3+phase);
   }
   // Keep the gait phase and planted feet computed by the character rig.
   if(motion==='jog')rig.elbows.forEach((b,j)=>b.rotation.set(-1.30+.24*rig.arms[j].rotation.x,0,j?.05:-.05));
  });
 }
 return {motion,pianoBounds,update(t){for(const fn of updates)fn(t);}};
}};})(globalThis);
