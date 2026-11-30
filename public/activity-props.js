/* Activity tools and small, bounded movements. Only actual participants are rendered. */
(function(root){root.ParallelActivityProps={build(T,world,h,actors,o,set){
 const {box,sphere,cylinder,mesh,material,roundedBox:rounded,solid,chair,desk,book}=h,motion=o.motion||'idle',updates=[],wood=material('#b58f6d'),cream=material('#eee5d2'),dark=material('#42504e'),clay=material('#bd876f'),green=material('#8caa8d');
 function tool(item,name,build,hand=0){const group=new T.Group();group.userData.activityProp=name;(item.actor.userData.tools||(item.actor.userData.tools=[])).push(group);(item.actor.userData.hands?.[hand]||item.actor).add(group);build(group);return group;}
 const local=(geo,mat,p,x=0,y=0,z=0)=>{const n=new T.Mesh(geo,mat);p.add(n);n.position.set(x,y,z);n.castShadow=true;return n;};
 function surface(x,z,w=1.45,d=.80){rounded(w,.09,d,wood,x,1.01,z);solid(x,z,w,d);for(const dx of[-w*.38,w*.38])for(const dz of[-d*.35,d*.35])box(.055,.96,.055,dark,x+dx,.48,z+dz);}
 function canvas(x,z){const texCanvas=document.createElement('canvas');texCanvas.width=512;texCanvas.height=640;const c=texCanvas.getContext('2d');c.fillStyle='#eee7d4';c.fillRect(0,0,512,640);for(let n=0;n<7;n++){c.fillStyle=['#b9cdb8','#cdb298','#809d9e'][n%3];c.beginPath();c.ellipse(120+n*44,280+Math.sin(n*1.7)*120,55,110,n*.2,0,Math.PI*2);c.fill();}const tex=new T.CanvasTexture(texCanvas);tex.colorSpace=T.SRGBColorSpace;mesh(new T.PlaneGeometry(.72,.90),new T.MeshStandardMaterial({map:tex,roughness:.9,side:T.DoubleSide}),x,1.65,z);for(const dx of[-.3,.3]){const leg=box(.04,1.55,.05,wood,x+dx,.79,z+.06);leg.rotation.z=dx*.16;}box(.86,.055,.16,wood,x,1.16,z+.05);}
 if(motion==='racket'){
  box(6,.025,8,material('#879e91'),0,.035,-1.4);for(const x of[-2.5,2.5])box(.035,.012,7.4,cream,x,.055,-1.4);for(const z of[-5.1,2.3])box(5,.012,.035,cream,0,.055,z);box(.035,.012,7.4,cream,0,.055,-1.4);
  for(const x of[-2.7,2.7])cylinder(.027,.027,1.10,dark,x,.55,-1.5);box(5.45,.035,.025,cream,0,1.12,-1.5);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d');c.clearRect(0,0,128,128);c.strokeStyle='rgba(239,242,227,.65)';c.lineWidth=1;for(let n=0;n<=128;n+=16){c.beginPath();c.moveTo(n,0);c.lineTo(n,128);c.moveTo(0,n);c.lineTo(128,n);c.stroke();}const tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(6,1);mesh(new T.PlaneGeometry(5.4,.80),new T.MeshStandardMaterial({map:tex,transparent:true,side:T.DoubleSide,depthWrite:false,roughness:1}),0,.7,-1.5);
 }
 for(const [i,item]of actors.entries()){
  const actor=item.actor,rig=actor.userData,x=actor.position.x,z=actor.position.z,phase=i*.7;
  rig.activityMotion=motion;
  if(['cook','bake'].includes(motion)){
   surface(x,z+.86,1.65,.78);const bowl=mesh(new T.SphereGeometry(.20,32,20,0,Math.PI*2,0,Math.PI*.55),cream,x,1.21,z+.56);bowl.rotation.x=Math.PI;const filling=sphere(.16,motion==='bake'?cream:green,x,1.15,z+.56);filling.scale.y=.15;
   box(.50,.026,.30,wood,x+.42,1.075,z+.80);for(let n=0;n<4;n++){const bite=sphere(.05,motion==='bake'?clay:material('#cc9a60'),x+.28+n*.09,1.115,z+.78);bite.scale.y=.35;}tool(item,'mixing-spoon',p=>{local(new T.CylinderGeometry(.012,.012,.36,12),wood,p,0,-.06,.02);local(new T.SphereGeometry(.035,16,12),wood,p,0,-.24,.02);});
  }else if(motion==='photo'){
   tool(item,'camera',p=>{local(new T.BoxGeometry(.22,.14,.09),dark,p,.05,-.02,.07);const lens=local(new T.CylinderGeometry(.05,.05,.065,24),dark,p,.05,-.02,.14);lens.rotation.x=Math.PI/2;const glass=local(new T.CircleGeometry(.037,24),material('#76999a'),p,.05,-.02,.175);local(new T.BoxGeometry(.07,.025,.04),cream,p,-.03,.065,.07);});
  }else if(motion==='paint'){
   canvas(x+.48,z+.82);surface(x-1,z+.5,.60,.48);for(let n=0;n<4;n++)cylinder(.04,.04,.07,material(['#9daf9a','#c49380','#8ea7b4','#d9c7a2'][n]),x-1.2+n*.13,1.09,z+.5);
   tool(item,'paint-brush',p=>{const brush=local(new T.CylinderGeometry(.007,.007,.26,10),wood,p,0,-.09,.03);local(new T.ConeGeometry(.012,.055,12),clay,p,0,-.245,.03);});
  }else if(motion==='pottery'){
   const wheel=material('#c4c9bf');cylinder(.43,.40,.55,wheel,x,.28,z+.85);cylinder(.44,.44,.055,dark,x,.58,z+.85);const pot=cylinder(.15,.12,.24,clay,x,.72,z+.85);chair(x,z);rig.sit();updates.push(t=>pot.rotation.y=t*.65);
  }else if(motion==='piano'){
   actor.rotation.y=0;const pz=z+.68;rounded(1.5,.20,.72,dark,x,.95,pz);solid(x,pz,1.5,.72);for(const dx of[-.62,.62])box(.065,.85,.06,dark,x+dx,.43,pz);
   for(let n=0;n<16;n++){box(.073,.018,.31,cream,x-.60+n*.08,1.065,pz-.15);if(![2,6].includes(n%7))box(.04,.023,.18,dark,x-.56+n*.08,1.087,pz-.09);}chair(x,z);rig.sit();book(x,1.17,pz+.12,true);
  }else if(motion==='guitar'){
   chair(x,z);rig.sit();const guitar=new T.Group();actor.add(guitar);guitar.position.set(.02,1.35,.30);guitar.rotation.z=-.50;guitar.userData.activityProp='guitar';const body=local(new T.SphereGeometry(.21,32,20),wood,guitar);body.scale.set(.78,1,.25);const sound=local(new T.CircleGeometry(.055,24),dark,guitar,0,.03,.055);local(new T.BoxGeometry(.055,.53,.045),wood,guitar,0,.41,0);for(let n=0;n<5;n++)local(new T.BoxGeometry(.002,.73,.002),cream,guitar,-.016+n*.008,.15,.056);
  }else if(motion==='sing'){
   tool(item,'microphone',p=>{local(new T.CylinderGeometry(.022,.024,.17,16),dark,p,0,-.06,.02);local(new T.SphereGeometry(.041,24,16),material('#a4b1b0'),p,0,.04,.02);});
  }else if(motion==='browse'){
   tool(item,'book',p=>{local(new T.BoxGeometry(.17,.24,.035),green,p,.02,-.09,.04);local(new T.BoxGeometry(.15,.21,.038),cream,p,.02,-.09,.04);});
  }else if(motion==='shop'){
   tool(item,'shopping-bag',p=>{local(new T.BoxGeometry(.23,.27,.12),clay,p,0,-.29,0);const handle=local(new T.TorusGeometry(.065,.008,8,24),wood,p,0,-.11,0);handle.scale.y=1.2;});
  }else if(motion==='racket'){
   tool(item,'racket',p=>{local(new T.CylinderGeometry(.012,.012,.24,12),dark,p,0,-.09,.02);const rim=local(new T.TorusGeometry(.12,.012,10,32),wood,p,0,-.33,.02);rim.scale.y=1.25;for(let j=-3;j<=3;j++){const chord=Math.sqrt(Math.max(0,.12*.12-(j*.027)**2));local(new T.BoxGeometry(chord*2,.002,.003),cream,p,0,-.33+j*.027,.02);}});
  }else if(motion==='stretch'||motion==='dance'){
   rounded(.92,.025,1.90,material(i%2?'#b7a6b2':'#a0b7ab'),x,.025,z);
  }else if(motion==='write'&&set.environment==='room'){
   book(3.55,1.11,-3.36,true);
  }else if(['write','type','read','puzzle'].includes(motion)&&!rig.seated){
   desk(x,z+.9,actors.length>1?1.1:1.7);chair(x,z);rig.sit();book(x-.18,1.12,z+.68,true);
  }else if(motion==='tidy'){
   tool(item,'folded-linen',p=>{local(new T.BoxGeometry(.32,.09,.24),cream,p,.06,-.04,.04);});
  }else if(motion==='party'){
   tool(item,'party-cup',p=>{local(new T.CylinderGeometry(.052,.041,.11,20),cream,p,0,-.035,.03);});
  }
  updates.push(t=>{if(o.manual||rig.lying)return;const s=Math.sin(t*.85+phase);
   if(['cook','bake','paint','pottery','piano','type','write','puzzle','board'].includes(motion)){rig.arms.forEach((b,j)=>b.rotation.x=-.78+(j?.04:.08)*s);rig.elbows.forEach((b,j)=>b.rotation.x=-.85+Math.sin(t*(motion==='piano'?2.2:.9)+j+phase)*.055);if(motion==='paint'){rig.arms[0].rotation.x=-1.1+s*.06;rig.elbows[0].rotation.x=-.5;}}
   if(motion==='photo'){rig.arms.forEach(b=>b.rotation.x=-1.27+s*.012);rig.elbows.forEach(b=>b.rotation.x=-1.38);rig.head.rotation.x+=.025;}
   if(motion==='sing'){rig.arms[0].rotation.x=-.62;rig.elbows[0].rotation.x=-2.12;rig.head.rotation.z+=s*.035;}
   if(motion==='guitar'){rig.arms[0].rotation.x=-.72;rig.elbows[0].rotation.x=-1.1;rig.arms[1].rotation.x=-.84+s*.035;rig.elbows[1].rotation.x=-1.04+Math.sin(t*3.2)*.045;}
   if(motion==='stretch'){rig.arms.forEach((b,j)=>b.rotation.z=(j?1:-1)*(1.85+s*.10));rig.elbows.forEach(b=>b.rotation.x=-.07);rig.torso.rotation.z=s*.045;}
   if(motion==='dance'){rig.arms.forEach((b,j)=>{b.rotation.z=(j?1:-1)*(.5+Math.sin(t*1.5+j)*.18);b.rotation.x=-.2;});rig.knees.forEach((b,j)=>b.rotation.x=.05+Math.max(0,Math.sin(t*2+j))*.08);rig.torso.rotation.y=s*.07;}
   if(motion==='racket'){rig.arms[0].rotation.x=-.6+s*.18;rig.elbows[0].rotation.x=-.55;}
   if(motion==='tidy'){rig.arms.forEach(b=>b.rotation.x=-.5);rig.elbows.forEach(b=>b.rotation.x=-1.15+s*.03);}
   if(['cook','bake'].includes(motion)){rig.reach(0,[actor.position.x-.04+Math.sin(t*.9)*.035,1.50,actor.position.z+.56+Math.cos(t*.9)*.025]);rig.reach(1,[actor.position.x+.24,1.20,actor.position.z+.52]);}
   if(motion==='piano'){rig.reach(0,[x-.22+Math.sin(t*.75)*.07,1.12,z+.46]);rig.reach(1,[x+.22+Math.cos(t*.67)*.08,1.12,z+.46]);}
   if(motion==='pottery'){rig.reach(0,[x-.13,.87,z+.72]);rig.reach(1,[x+.13,.87,z+.72]);}
   if(motion==='photo'){rig.reach(0,[actor.position.x-.08,1.94,actor.position.z+.32]);rig.reach(1,[actor.position.x+.12,1.90,actor.position.z+.32]);}
   if(['cook','bake','photo'].includes(motion))for(const tool of rig.tools||[]){const parent=tool.parent.getWorldQuaternion(new T.Quaternion());tool.quaternion.copy(parent.invert());}
   if(motion==='jog'){rig.arms.forEach((b,j)=>b.rotation.x=Math.sin(t*5+j*Math.PI)*.18);rig.elbows.forEach(b=>b.rotation.x=-1.3);rig.knees.forEach((b,j)=>b.rotation.x=Math.max(0,Math.sin(t*5+j*Math.PI))*.45);}
  });
 }
 return {motion,update(t){for(const fn of updates)fn(t);}};
}};})(globalThis);
