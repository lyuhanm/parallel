// World-space light and material details. One static projection per set,
// independent of orbit/zoom and never painted on the actor or the UI.
function texture(T,w,h,paint){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  let seed=731;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  paint(canvas.getContext('2d'),random);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
export function veneer(T,wood){
  const map=texture(T,512,256,(c,random)=>{
    c.fillStyle='#fdf3e7';c.fillRect(0,0,512,256);
    for(let i=0;i<450;i++){
      const y=random()*256,amp=.4+random()*1.5;
      c.strokeStyle=i%3?'rgba(126,64,25,.095)':'rgba(255,255,251,.65)';
      c.lineWidth=random()*1.25+.35;
      c.beginPath();c.moveTo(0,y);
      c.bezierCurveTo(200,y+amp,340,y+amp*Math.sin(y/23)*4,512,y);c.stroke();
    }
    for(let i=0;i<350;i++){
      c.fillStyle=i%3?'#87482720':'#ffffffa6';
      c.fillRect(random()*512,random()*256,random()*51,.65);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(.8,1.1);
  wood.color.set('#daac82');wood.map=map;wood.roughness=.54;
}
export function sky(T){
  return texture(T,768,384,(c,random)=>{
    const tint=c.createLinearGradient(0,0,0,384);
    tint.addColorStop(0,'#78b9d9');tint.addColorStop(.39,'#c5e3ea');
    tint.addColorStop(.62,'#f8eacb');tint.addColorStop(1,'#faf0dc');
    c.fillStyle=tint;c.fillRect(0,0,768,384);
    const halo=c.createRadialGradient(130,76,0,130,76,208);
    halo.addColorStop(0,'#fffee69c');halo.addColorStop(1,'#fff0d000');
    c.fillStyle=halo;c.fillRect(0,0,768,384);
    for(let i=0;i<26;i++){
      c.beginPath();c.ellipse(random()*800,random()*147,14+random()*65,random()*2,-.065,0,Math.PI*2);
      c.fillStyle='#fffef228';c.fill();
    }
  });
}
function patch(c,x,z,w,d,intensity,color='50,31,30'){
  c.save();c.translate(x,z);c.scale(w,d);
  const gr=c.createRadialGradient(0,0,0,0,0,1);
  gr.addColorStop(0,'rgba('+color+','+intensity+')');
  gr.addColorStop(.55,'rgba('+color+','+(intensity*.40)+')');
  gr.addColorStop(1,'rgba('+color+',0)');
  c.fillStyle=gr;c.fillRect(-1,-1,2,2);c.restore();
}
function canopy(c,random){
  // Overlapping clusters and the gaps between them follow the two tree lines.
  for(const side of [-1,1]){
    for(let n=0;n<8;n++){
      const x=side*(1.22+random()*1.3),z=1.76*n-5.68+random()*.58;
      patch(c,x,z,1.7,1,.116,'52,74,92');
      for(let i=0;i<9;i++){
        const u=x+random()*1.88-.94,v=z+random()*1.27-.68-(u-x)*.23;
        for(let j=0;j<15;j++){
          const a=random()*Math.PI*2,r=random()*.42;
          c.beginPath();c.ellipse(u+Math.sin(a)*r,v+Math.cos(a)*r*.67,
            .046+random()*.13,.025+random()*.048,random()*1.55-.96,0,Math.PI*2);
          c.fillStyle=j%3?'#33485e15':'#4056680d';c.fill();
        }
      }
    }
  }
}
// The paths, floorboards, rugs and exercise mats are static, horizontal
// meshes in world space. Cache their footprints once, before adding shadows.
// Keep decals, narrow painted lines and furniture out of foot placement.
export function floorAt(T,world){
  const surfaces=[];
  for(const node of world.children){
    if(!node.visible||!node.isMesh||node.isInstancedMesh||node.position.y>.08||
       node.material.transparent||node.material.alphaTest>0)continue;
    const g=node.geometry;
    if(!['BoxGeometry','PlaneGeometry','CircleGeometry','ExtrudeGeometry'].includes(g.type))continue;
    if(!g.boundingBox)g.computeBoundingBox();
    node.updateMatrix();
    const {min,max}=g.boundingBox.clone().applyMatrix4(node.matrix);
    if(max.y<-.05||max.y>.08||max.x-min.x<.5||max.z-min.z<.5)continue;
    surfaces.push({min,max,circle:g.type==='CircleGeometry'});
  }
  surfaces.sort((a,b)=>b.max.y-a.max.y);
  return (x,z)=>{
    for(const {min,max,circle} of surfaces){
      if(x<min.x||x>max.x||z<min.z||z>max.z)continue;
      if(circle&&((2*x-min.x-max.x)/(max.x-min.x))**2+((2*z-min.z-max.z)/(max.z-min.z))**2>1)continue;
      return max.y;
    }
    return 0; // The streamed campus map uses a single plane at the origin.
  };
}
// The ambient shadow decal needs clearance above paint and surface trim.
export function groundLevel(env,motion){
  if(env==='court')return motion==='racket'?.062:.042;
  if(['karaoke','party'].includes(env))return .018;
  if(env==='yoga-studio')return .022;
  if(env==='dance-studio')return -.017;
  if(env==='garden'&&motion==='jog')return .032;
  if(['residence','street','quad','garden','lagunita','sculpture','plaza'].includes(env))return .026;
  return .004;
}
function grounding(T,world,actors,set,motion){
  const outdoor=!set.indoor,env=set.environment;
  if(env==='preview'||env==='campus-walk')return;
  const paved=outdoor&&!['court','picnic'].includes(env);
  // The wall falloff extends to ±8. Cropping at the baseboard leaves a
  // hard square on the floor when a cutaway wall is behind the camera.
  const width=outdoor?14:16;
  const people=new Set(actors.map(p=>p.actor));
  const map=texture(T,768,768,(c,random)=>{
    c.translate(384,384);c.scale(768/width,768/width);
    if(paved)canopy(c,random);
    world.updateMatrixWorld(true);
    const bbox=new T.Box3(),size=new T.Vector3(),pos=new T.Vector3();
    // Short-range occlusion under feet of furniture, including grouped legs.
    function stamp(node){
      if(people.has(node)||node.isInstancedMesh||!node.visible)return;
      if(node.isMesh&&!node.material.transparent){
        const g=node.geometry;
        if(!g.boundingBox)g.computeBoundingBox();
        bbox.copy(g.boundingBox).applyMatrix4(node.matrixWorld);
        bbox.getSize(size);bbox.getCenter(pos);
        if(bbox.min.y<.15&&bbox.max.y>.2&&size.y>.16&&size.x<3.8&&size.z<3.8&&
           Math.abs(pos.x)<width/2&&Math.abs(pos.z)<width/2){
          const w=size.x*.85+.11,d=size.z*.87+.10;
          patch(c,pos.x,pos.z,w,d,.32);
          patch(c,pos.x+.025,pos.z+.03,w+.16,d+.16,.105);
        }
      }
      for(const child of node.children)stamp(child);
    }
    stamp(world);
    for(const {actor} of actors){
      if(!actor.userData.seated)continue;
      const {x,z}=actor.position;
      patch(c,x,z,.72,.68,.32);
      patch(c,x,z+.53,1.10,.82,.12);
    }
    if(motion==='piano')patch(c,0,2.4,1.78,1.27,.32);
    if(env==='room')patch(c,0,.2,1.64,2.38,.21);
    if(!outdoor){
      // Slight falloff near baseboards; the centre stays clear for motion.
      for(const side of [-1,1]){
        patch(c,0,4.98*side,8,1.04,.31);
        patch(c,5.95*side,0,1.08,7,.30);
      }
    }
  });
  const mat=new T.MeshBasicMaterial({map,transparent:true,toneMapped:false,depthWrite:false});
  const plane=new T.Mesh(new T.PlaneGeometry(width,width),mat);
  plane.rotation.x=-Math.PI/2;plane.position.y=groundLevel(env,motion);
  plane.renderOrder=1;world.add(plane);
}
export function illuminate(T,scene,world,actors,set,options,narrow){
  const {environment:env,indoor}=set,{motion,kind}=options;
  const night=kind==='sleep'||env==='cinema',stage=['karaoke','party'].includes(env);
  const golden=env==='music-room'||env==='cafe';
  const hemi=new T.HemisphereLight(night?0xb7c8fa:indoor?0xfff9ee:0xddefff,0x957a70,night?.48:.66);
  const key=new T.DirectionalLight(night?0xabb9f2:golden?0xffdfb8:0xffefd6,night?1.08:stage?1.45:indoor?2.18:2.57);
  key.position.set(-4.6,6.5,3.1);key.castShadow=true;
  const area=indoor?5.7:7.0,res=narrow?1024:2048;
  key.shadow.mapSize.set(res,res);
  Object.assign(key.shadow.camera,{left:-area,right:area,top:area,bottom:-area,near:.25,far:28});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.00042;key.shadow.normalBias=.013;
  const fill=new T.DirectionalLight(stage?0xff91d5:0xe2ebff,night?.40:stage?1.05:.58);
  fill.position.set(3.4,2.8,5);
  const rim=new T.DirectionalLight(stage?0x98baff:night?0xffc998:0xffdfa8,night?1.28:golden?1.57:1.17);
  rim.position.set(1.9,3.8,-5);
  scene.add(hemi,key,fill,rim);
  scene.environmentIntensity=night?.24:stage?.33:indoor?.41:.44;
  grounding(T,world,actors,set,motion);
  return ()=>key.shadow.dispose();
}
