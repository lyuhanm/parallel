// Every detail is local to one actor. Textures live on meshes owned and
// disposed by the scene. There are no per-frame canvas redraws.
export function desktop(T,world,h,item,options){
  const {mesh,material}=h;
  // The desk's bevel projects 2 cm above the nominal top plane.
  const surface=.020;
  const box=(w,height,d,m,x,y,z,p)=>h.box(w,height,d,m,x,p?y:y+surface,z,p);
  const cylinder=(a,b,height,m,x,y,z,p)=>h.cylinder(a,b,height,m,x,p?y:y+surface,z,p);
  const roundedBox=(w,height,d,m,x,y,z)=>h.roundedBox(w,height,d,m,x,y+surface,z);
  const {actor}=item,rig=actor.userData,{x,z}=actor.position;
  const motion=options.motion,write=motion==='write',phase=x*1.7;
  const compact=options.participants?.length>0;
  const ink=material('#334854'),brass=material('#ccb071'),cream=material('#fff6dd');
  const coral=material('#b96754'),teal=material('#538682');
  const target=[0,0,0];
  function reach(i,dx,y,dz){
    target[0]=x+dx;target[1]=y+surface;target[2]=z+dz;
    rig.reach(i,target);
  }
  function print(w,d,dx,y,dz,draw,tilt=0){
    const paper=document.createElement('canvas');
    paper.width=512;paper.height=320;
    const c=paper.getContext('2d');
    draw(c);
    const map=new T.CanvasTexture(paper);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const p=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map}),x+dx,y+surface,z+dz);
    p.rotation.set(tilt-Math.PI/2,Math.PI,0,'YXZ');
    p.castShadow=false;
    return p;
  }

  let update;
  if(motion==='type'){
    const silver=material('#acb8b6');silver.metalness=.38;silver.roughness=.36;
    roundedBox(.68,.031,.44,silver,x,1.077,z+.61);
    print(.62,.34,0,1.102,.615,c=>{
      c.fillStyle='#b7c0c0';c.fillRect(0,0,512,320);
      c.fillStyle='#344653';
      for(let row=0;row<5;row++)for(let k=0;k<14;k++)c.fillRect(7+36*k,8+row*42,32,36);
      c.fillRect(182,224,140,20);
      c.strokeStyle='#637174';c.lineWidth=3;c.strokeRect(166,253,176,64);
    });
    const lid=roundedBox(.68,.393,.024,ink,x,1.277,z+.845);
    lid.rotation.x=.22;
    print(.636,.354,0,1.282,.828,c=>{
      c.fillStyle='#152636';c.fillRect(0,0,512,320);
      for(let i=0;i<3;i++){c.fillStyle=['#f59991','#fcd88b','#91c6a9'][i];c.beginPath();c.arc(16+17*i,16,5,0,Math.PI*2);c.fill();}
      c.fillStyle='#2c4257';c.fillRect(0,32,94,288);
      for(let i=0;i<13;i++){
        c.fillStyle='#718696';c.fillRect(13+i%3*7,45+19*i,44-i%4*4,7);
        let start=111+Math.min(i%5,4-i%5)*25;
        for(let j=0;j<2+i%3;j++){
          c.fillStyle=['#b9edcb','#faa997','#96ceee','#f8e29b'][(j+i)%4];
          const w=21+(i*7+j*37)%43;c.fillRect(start,49+i*20,w,8);start+=w+9;
        }
      }
    },Math.PI/2-.22);
    // A small enamel crescent on the lid, visible from across the desk.
    const emblem=mesh(new T.RingGeometry(.025,.043,28,1,.68,4.94),brass,x,1.286+surface,z+.862);
    emblem.rotation.x=.22;
    const cupX=x-(compact?.339:.459),cupZ=z+(compact?1.078:.87);
    const rim=compact?.061:.071;
    cylinder(rim+.01,.066,.18,teal,cupX,1.15,cupZ);
    cylinder(rim,rim,.006,ink,cupX,1.241,cupZ);
    update=t=>{
      const slide=.03*Math.sin(t*2.2);
      for(let i=0;i<2;i++)reach(i,(i?.135:-.135)+slide,1.135+.027*Math.abs(Math.sin(8*t+i*1.41)),.525+.047*Math.cos(t*4+i));
    };
  }else if(motion==='puzzle'){
    // A cut-out piece follows the working hand from the tray into the sunset.
    roundedBox(.78,.038,.55,teal,x,1.081,z+.67);
    print(.736,.511,0,1.109,.67,c=>{
      c.fillStyle='#efcf95';c.fillRect(0,0,512,320);
      c.fillStyle='#db704c';c.beginPath();c.arc(194,117,72,0,2*Math.PI);c.fill();
      for(let k=0;k<3;k++){
        c.fillStyle=['#9bb297','#528782','#395971'][k];c.beginPath();c.moveTo(0,320);
        for(let u=0;u<=512;u+=4)c.lineTo(u,157+k*62+Math.sin(u*.015+2*k)*47);
        c.lineTo(512,320);c.fill();
      }
      c.strokeStyle='#f8ebc9';c.lineWidth=4;
      for(let j=0;j<2;j++){
        for(let i=1;i<(j?4:6);i++){
          c.beginPath();const a=j?80:85.33;
          for(let k=0;k<(j?6:4);k++){
            const b=j?85.33:80,u=k*b;
            const line=(p,q)=>c.lineTo(...(j?[p,q]:[q,p]));
            line(u,i*a);line(u+b*.4,i*a);
            const arc=j?[u+b*.5,i*a]:[i*a,u+b*.5];
            c.arc(...arc,9,j?Math.PI:-Math.PI/2,j?2*Math.PI:Math.PI/2,!!((i+k)%2));
            line(u+b,i*a);
          }
          c.stroke();
        }
      }
    });
    const piece=new T.Group();world.add(piece);
    box(.104,.018,.102,coral,0,0,0,piece);
    for(const [dx,dz] of [[0,-.055],[.054,0]])cylinder(.019,.019,.018,coral,dx,0,dz,piece);
    for(const [i,m] of [brass,coral,cream].entries()){
      const spare=roundedBox(.095,.02,.085,m,x+(compact?.16*i-.16:.47),1.075,z+(compact?1.08:.53+i*.138));
      spare.rotation.y=(i-1)*.42;
    }
    update=t=>{
      const u=.5-.5*Math.cos(t*1.13),lift=Math.sin(u*Math.PI);
      const dx=-.41+.349*u,dz=.464+.142*u;
      piece.position.set(x+dx,1.076+surface+.045*u+.137*lift,z+dz);
      piece.rotation.y=-.44*(1-u);
      reach(0,dx, piece.position.y-surface+.052,dz-.038);
      reach(1,.283,1.152,.451+.032*Math.sin(t));
    };
  }else{
    const w=write?.586:.69;
    roundedBox(w+.058,.035,.469,write?teal:coral,x,1.079,z+.625);
    roundedBox(w,.042,.43,cream,x,1.112,z+.625);
    print(w,.422,0,1.144,.625,c=>{
      c.fillStyle='#fff6df';c.fillRect(0,0,512,320);
      c.fillStyle='#d5c4a7';c.fillRect(253,0,5,320);
      for(let j=0;j<2;j++){
        const left=20+j*255;
        c.fillStyle=write?'#bc745b':'#3e776e';c.fillRect(left,24,112,13);
        if(!write&&!j){
          c.fillStyle='#c4dad2';c.fillRect(left,54,204,108);
          c.fillStyle='#e0926e';c.beginPath();c.arc(left+115,106,37,0,2*Math.PI);c.fill();
        }
        for(let i=0;i<16;i++){
          if(!write&&!j&&i<8)continue;
          c.fillStyle=write?'#bfd0ca':'#6e7771';c.fillRect(left,54+15*i,write?211:206-i%3*13,write?2:5);
          if(write&&i<(j?5:13)){
            c.strokeStyle='#465965';c.lineWidth=3;c.beginPath();
            for(let q=0;q<170-i%4*15;q+=3)c.lineTo(left+q,47+15*i+Math.sin(q*.59+i)*4);
            c.stroke();
          }
        }
      }
    });
    box(.031,.005,.132,coral,x+.20,1.146,z+.802);
    if(write){
      const pencil=new T.Group();world.add(pencil);
      cylinder(.016,.016,.246,ink,0,.151,0,pencil);
      cylinder(.013,0,.028,ink,0,.014,0,pencil);
      cylinder(.016,.016,.040,coral,0,.294,0,pencil);
      pencil.rotation.z=.54;pencil.rotation.x=-.30;
      const eraser=roundedBox(.107,.041,.067,coral,x+(compact?.386:.422),1.083,z+.566);
      eraser.rotation.y=.37;
      update=t=>{
        const u=t/3.7-Math.floor(t/3.7),p=Math.min(1,u*1.16),back=Math.max(0,(u-.862)/.138);
        const dx=-.045-.169*(p-back),dz=.60+.007*Math.cos(t*15);
        const y=1.144+.026*Math.sin(Math.PI*back);
        pencil.position.set(x+dx,y+surface,z+dz);
        reach(0,dx-.049,y+.079,dz-.030);
        reach(1,.231,1.181,.463);
      };
    }else{
      for(let i=0;i<2;i++){
        const sx=x+(compact?.191:.479),sz=z+(compact?1.085:.803);
        roundedBox(.226,.058,.306,i?teal:ink,sx,1.09+i*.061,sz).rotation.y=i?.09:-.06;
        box(.194,.032,.282,cream,sx,1.09+i*.061,sz-.027);
      }
      update=t=>{
        const scan=.5+.5*Math.sin(t*1.54);
        reach(0,-.291,1.177,.48);
        reach(1,.245-.15*scan,1.18+.014*scan,.502+.051*Math.cos(t*.60));
      };
    }
  }
  const pose=t=>{
    const time=t+phase+3;
    update(time);
    rig.head.parent.rotation.x=(motion==='type'?.145:.255)+.013*Math.sin(1.7*time);
    rig.head.parent.rotation.y+=Math.sin(time*1.55)*.048;
  };
  pose(0);
  return pose;
}
