/* A real WebGL cutaway scene; interiors and character motion are simulated. */
(function(root){
  'use strict';
  let library,portraits;
  const live=new Map();
  const heading=(x,z)=>Math.hypot(x,z)>.00001?Math.atan2(x,z):null;
  function reset({restoreOnBoot=false}={}){
    for(const [node,handle] of live){
      handle.dispose();
      node.replaceChildren();
    }
    portraits?.clear({restoreOnBoot});
  }
  const load=()=>library||(library=import('./vendor/three-r180.js').catch(e=>{library=null;throw e;}));
  async function mount(container,options){
    live.get(container)?.dispose();
    let active=true,cleanup=()=>{},lifetime,cast;
    const current=()=>active&&container.isConnected&&live.get(container)===handle;
    const source=options.preview||options.remoteOnly?null:root.ParallelV9?.portrait?.();
    const onAbort=()=>handle.dispose();
    const handle={dispose(){if(!active)return;active=false;lifetime?.abort();cast?.dispose();if(live.get(container)===handle)live.delete(container);options.signal?.removeEventListener('abort',onAbort);cleanup();},move(x,z){
      if(!options.manual||!handle.actor||!Number.isFinite(x)||!Number.isFinite(z)||options.canMove?.()===false)return;
      const actor=handle.actor,before={x:actor.position.x,z:actor.position.z};
      if(actor.userData.seated||actor.userData.lying)actor.userData.stand();
      if(handle.floorY)actor.userData.baseY=actor.position.y=handle.floorY;
      const angle=handle.bearing?.()||0,c=Math.cos(angle),s=Math.sin(angle);
      const delta={x:x*c+z*s,z:z*c-x*s};
      const next=handle.travel?handle.travel(before,delta):
        ParallelSceneLayout.move(before,delta,handle.obstacles,ParallelSceneLayout.BODY_RADIUS,handle.bounds);
      const dx=next.x-before.x,dz=next.z-before.z,yaw=heading(dx,dz);
      if(yaw===null)return;
      actor.position.x=next.x;actor.position.z=next.z;
      handle.yaw=yaw;
      if(!handle.indoor)options.onMove?.(dx,dz);
      if(handle.room&&Math.abs(next.x-ParallelSceneLayout.ROOM.standing.x)<.78&&next.z< -3.32&&dz<0)options.onDoor?.();
      handle.movingUntil=performance.now()+155;handle.follow?.();
    },camera(mode){if(handle.cameraSet)handle.cameraSet(mode);}};
    if(options.signal?.aborted){handle.dispose();return handle;}
    live.set(container,handle);
    if(container.dataset){delete container.dataset.portrait;delete container.dataset.model;}
    options.signal?.addEventListener('abort',onAbort,{once:true});
    container.innerHTML='<div class="scene-loading">'+(options.language==='en'?'Building your 3D scene…':'正在搭建 3D 生活近景…')+'</div>';
    try{
      const T=await load();
      if(!current()){handle.dispose();return handle;}
      lifetime=new AbortController();
      portraits=await import('./portrait3d/scene-kit.js');
      if(!current()){handle.dispose();return handle;}
      cast=await portraits.prepare(options,lifetime.signal,source);
      if(!current()){handle.dispose();return handle;}
      const renderer=new T.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,container.clientWidth<600&&!options.manual?1.5:2));renderer.domElement.style.width='100%';renderer.domElement.style.height='100%';renderer.domElement.style.display='block';renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;renderer.setClearColor(options.kind==='sleep'?0x232d39:0xecece0);
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,100);
      // Local studio reflection panels give eyes/hair real highlights without downloading an HDR file.
      const studio=new T.Scene();studio.background=new T.Color('#d6d1c7');const studioNodes=[];
      for(const [x,y,z,w,h,power]of [[-3,4,4,2.5,3,5],[3,2,4,1.4,2,2],[0,4,-4,2,1.5,4]]){const geo=new T.PlaneGeometry(w,h),mat=new T.MeshBasicMaterial({color:0xffffff});mat.color.multiplyScalar(power);const panel=new T.Mesh(geo,mat);panel.position.set(x,y,z);panel.lookAt(0,1,0);studio.add(panel);studioNodes.push(panel);}
      const pmrem=new T.PMREMGenerator(renderer),reflection=pmrem.fromScene(studio,.035);scene.environment=reflection.texture;scene.environmentIntensity=.46;pmrem.dispose();studioNodes.forEach(n=>{n.geometry.dispose();n.material.dispose();});
      const world=new T.Group();scene.add(world);
      const material=(color)=>new T.MeshStandardMaterial({color,roughness:.85});
      const wood=material('#b99b79'),sage=material(options.outfit||'#8c9c76'),cream=material('#f5eedb'),dark=material('#45463d'),skin=material('#e8bd99'),stone=material('#d7c6a6');
      if(!options.preview)portraits.veneer(T,wood);
      const materials=new Set([wood,sage,cream,dark,skin,stone]),obstacles=[];
      const solid=(x,z,width,depth,yaw=0)=>obstacles.push({x,z,width,depth,yaw});
      function mesh(geo,mat,x=0,y=0,z=0,parent=world){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);materials.add(mat);return m;}
      const box=(w,h,d,mat,x,y,z,parent)=>{if((!parent||parent===world)&&w>=.25&&d>=.25&&h>=.25&&y-h/2<1.4)solid(x,z,w,d);return mesh(new T.BoxGeometry(w,h,d),mat,x,y,z,parent);};
      const sphere=(r,mat,x,y,z,parent)=>mesh(new T.SphereGeometry(r,20,16),mat,x,y,z,parent);
      const cylinder=(a,b,h,mat,x,y,z,parent)=>{if((!parent||parent===world)&&Math.max(a,b)>=.13&&h>=.25&&y-h/2<1.4)solid(x,z,Math.max(a,b)*2,Math.max(a,b)*2);return mesh(new T.CylinderGeometry(a,b,h,16),mat,x,y,z,parent);};
      function softBox(w,h,d,mat,x,y,z,parent=world){if(parent===world&&w>=.25&&d>=.25&&h>=.25&&y-h/2<1.4)solid(x,z,w,d);const r=Math.min(.045,w/5,h/3,d/5),shape=new T.Shape();shape.moveTo(-w/2+r,-h/2);shape.lineTo(w/2-r,-h/2);shape.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);shape.lineTo(w/2,h/2-r);shape.quadraticCurveTo(w/2,h/2,w/2-r,h/2);shape.lineTo(-w/2+r,h/2);shape.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);shape.lineTo(-w/2,-h/2+r);shape.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);const geo=new T.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r/2,bevelSegments:3,steps:1,curveSegments:5});geo.translate(0,0,-d/2+r);return mesh(geo,mat,x,y,z,parent);}
      function desk(x,z,width=1.75){solid(x,z,width,.95);softBox(width,.12,.95,wood,x,1,z);for(const dx of[-width*.4,width*.4])for(const dz of[-.32,.32])box(.06,1,.06,dark,x+dx,.5,z+dz);}
      function chair(x,z,direction=-1,yaw=0){
        solid(x,z,.61,.65,yaw);
        const group=new T.Group();
        group.position.set(x,0,z);group.rotation.y=yaw;world.add(group);
        softBox(.55,.08,.55,wood,0,.43,0,group);
        // The cushion's bevel adds .01 on top, matching rig.sit(.52).
        softBox(.52,.06,.50,material('#d6cbb6'),0,.48,0,group);
        if(direction===1)softBox(.66,.54,.08,material('#a2afa1'),0,.824,.31,group);
        else softBox(.55,.62,.08,wood,0,.86,-.30,group);
        for(const dx of[-.22,.22])for(const dz of[-.22,.22])box(.05,.43,.05,dark,dx,.215,dz,group);
      }
      function cup(x,z,surface=1.08){
        cylinder(.115,.115,.013,cream,x,surface+.0065,z);
        cylinder(.085,.065,.18,cream,x,surface+.103,z);
        cylinder(.073,.073,.008,material('#695343'),x,surface+.192,z);
        const handle=mesh(new T.TorusGeometry(.047,.011,10,32),cream,x+.09,surface+.113,z);
        handle.rotation.y=Math.PI/2;
      }
      function book(x,y,z,open=false){const cover=material('#758c71');box(open?.6:.2,.06,.38,cover,x,y,z);box(open?.55:.16,.028,.34,cream,x,y+.04,z);if(open)box(.015,.04,.33,wood,x,y+.06,z);}
      function plant(x,z){cylinder(.2,.15,.32,wood,x,.16,z);cylinder(.035,.035,1,wood,x,.6,z);for(let i=0;i<5;i++){const leaf=sphere(.25,material('#839b70'),x+Math.sin(i*1.7)*.23,.9+i*.15,z+Math.cos(i*1.7)*.16);leaf.scale.set(.75,1.2,.65);}}
      const character=(x,z)=>cast.add(world,x,z);
      const activity=ParallelActivityScene.resolve({key:options.activityKey||options.kind,label:options.label});options={...options,...activity,kind:activity.kind,environment:options.environment||activity.environment,motion:options.motion||activity.motion};if(options.manual){options.kind='idle';options.motion='idle';}const kind=options.kind,set=ParallelEnvironment.build(T,world,{box,sphere,cylinder,mesh,material,roundedBox:softBox,solid},options),indoor=set.indoor;options.indoor=indoor;
      const outside=set.environment==='campus-walk';
      let roam;
      if(outside)try{
        roam=await (await import('./portrait3d/walk-world.js')).walkWorld(T,world,options.position,lifetime.signal);
      }catch(error){
        reflection.dispose();renderer.dispose();renderer.forceContextLoss?.();throw error;
      }
      if(outside&&!current()){
        reflection.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});renderer.dispose();renderer.forceContextLoss?.();return handle;
      }
      handle.indoor=indoor;handle.room=set.environment==='room';
      if(roam){handle.travel=roam.move;handle.mini=roam.mini;camera.far=140;}
      if(!options.preview){
        scene.fog=new T.Fog(indoor?'#ede3d0':'#f1edda',indoor?15:outside?23:9,indoor?45:outside?66:37);
        if(!indoor)scene.background=portraits.sky(T);
      }
      const reclined=!options.manual&&!options.preview&&['sleep','nap','rest'].includes(kind)&&set.environment==='room';
      const peers=options.preview?[]:(options.participants||[]),actors=[];
      const count=peers.length+1;
      const onPath=!indoor&&['walk','jog','photo'].includes(options.motion);
      const layout=i=>onPath?ParallelSceneLayout.pathSlot(i,count):{x:(i-(count-1)/2)*1.26,z:1.2};
      const actor=character(layout(0).x,layout(0).z),actions=[];
      if(roam){actor.position.set(0,0,0);actor.rotation.y=roam.angle;}
      actors.push({actor,name:options.name||'',self:true});
      for(let i=0;i<peers.length;i++){const person=peers[i],friend=character(layout(i+1).x,layout(i+1).z,person);actors.push({actor:friend,name:person.name,self:false});}
      if(set.environment==='room')actors.forEach((item,i)=>item.actor.position.set(ParallelSceneLayout.ROOM.standing.x-i*1.10,0,ParallelSceneLayout.ROOM.standing.z));
      const friend=actors[1]?.actor;actors.forEach(item=>{item.baseX=item.actor.position.x;item.baseZ=item.actor.position.z;});
      if(!options.preview&&!options.manual){
       if(set.environment==='boardgame'||set.environment==='picnic'){
        const picnic=set.environment==='picnic',tableY=1;solid(0,1.1,2.6,1.8);softBox(2.6,.12,1.8,picnic?cream:wood,0,tableY,1.1);for(const x of[-1.17,1.17])for(const z of[.32,1.88])box(.07,tableY,.07,dark,x,tableY/2,z);
        if(!picnic){const board=document.createElement('canvas');board.width=640;board.height=420;const c=board.getContext('2d');c.fillStyle='#e5e5c3';c.fillRect(0,0,640,420);c.strokeStyle='#86956d';c.lineWidth=28;c.lineCap='round';c.beginPath();c.moveTo(60,335);c.bezierCurveTo(550,380,50,50,580,85);c.stroke();for(let i=0;i<17;i++){const t=i/16,x=60+t*520,y=335-t*250+Math.sin(t*6.28)*55;c.fillStyle=i%4===0?'#d8b06d':'#f7efd7';c.beginPath();c.arc(x,y,14,0,Math.PI*2);c.fill();}const map=new T.CanvasTexture(board);map.colorSpace=T.SRGBColorSpace;const boardMesh=mesh(new T.PlaneGeometry(1.7,1.12),new T.MeshStandardMaterial({map,roughness:.8}),0,tableY+.095,1.1);boardMesh.rotation.x=-Math.PI/2;}else{for(const x of[-.65,.65]){cylinder(.23,.23,.03,cream,x,1.118,1.1);for(let n=0;n<3;n++)sphere(.07,material(n%2?'#ba8667':'#a3ac72'),x+(n-1)*.09,1.17,1.1);cup(x,1.5,1.103);}softBox(.48,.28,.34,wood,count===1?-.91:0,1.24,.7);}
        // Seat people squarely at the edges, outside the corner posts. The
        // first two look towards the camera and the next two sit at the ends.
        const seats=[[count===1?0:-.59,-.235,0],[.59,-.235,0],
          [-1.75,1.1,Math.PI/2],[1.75,1.1,-Math.PI/2],[0,2.435,Math.PI]];
        actors.forEach(({actor},i)=>{
          const [x,z,yaw]=seats[i];
          actor.position.set(x,0,z);actor.rotation.y=yaw;chair(x,z,-1,yaw);actor.userData.sit();
          const reach=portraits.tableReach(T,actor);
          actions.push(t=>{
            const slide=.5+.5*Math.sin(t*1.42+i);
            reach(0,-.22+.067*slide,picnic?1.11:1.089,.48+.064*slide,.023*slide);
            reach(1,.228,picnic?1.11:1.089,.462+.016*Math.sin(t+i));
            actor.userData.head.parent.rotation.x+=.142;
          });
        });
       }else if(set.environment==='cinema'){
        for(const {actor} of actors){
          const {x,z}=actor.position;
          chair(x,z,1);actor.userData.sit();actor.rotation.y=Math.PI;
          // Popcorn sits on a side tray, clear of the knees and sleeves.
          const tray=x-.54;
          softBox(.257,.045,.30,wood,tray,.879,z-.385);
          box(.04,.85,.04,dark,tray,.425,z-.385);
          cylinder(.114,.088,.22,cream,tray,1.019,z-.385);
          for(let n=0;n<7;n++)sphere(.035,cream,tray-.055+n*.018,1.132+Math.sin(n)*.012,z-.385);
          const reach=portraits.tableReach(T,actor);
          actions.push(t=>{
            for(let i=0;i<2;i++)reach(i,i?.166:-.166,.52+.328*actor.userData.bodyRatio,.284,.009*Math.sin(t+i));
          });
        }
       }else if(set.environment==='room'&&['study','class','journal'].includes(kind)){
        const seat=ParallelSceneLayout.ROOM.desk;actor.position.set(seat.x,0,seat.z);actor.rotation.y=Math.PI;actor.userData.sit(seat.seatTop);
        actions.push(portraits.desktop(T,world,{box,sphere,cylinder,mesh,material,roundedBox:softBox,book},actors[0],options));
       }else if(indoor&&['library','classroom','workshop'].includes(set.environment)&&['study','hobby','class'].includes(kind)){
        for(const item of actors){
          const {x,z}=item.actor.position;
          desk(x,z+.85,actors.length>1?1.12:1.75);chair(x,z);item.actor.userData.sit();
          const animate=portraits.desktop(T,world,{box,sphere,cylinder,mesh,material,roundedBox:softBox,book},item,options);
          if(animate)actions.push(animate);
        }
       }else if(indoor&&(kind==='meal'||kind==='social')&&set.environment==='cafe'){
        for(const item of actors){chair(item.actor.position.x,item.actor.position.z);item.actor.userData.sit();}
        for(const item of actors){const x=item.actor.position.x,z=item.actor.position.z+.9;desk(x,z,actors.length>1?1.12:1.75);cup(x-.24,z-.24);
          const reach=portraits.tableReach(T,item.actor);
          actions.push(t=>{
            const sway=.5+.5*Math.sin(t*1.53+x);
            reach(0,-.262,1.082,.387+.019*sway,.012*sway);
            reach(1,.29,1.082,.436+.024*sway,.013*(1-sway));
          });
          if(kind==='meal'){cylinder(.22,.22,.025,cream,x+.18,1.0925,z+.02);const bread=sphere(.13,material('#c48d50'),x+.20,1.189,z+.02);bread.scale.set(1,.65,.85);for(let n=0;n<4;n++){const greens=sphere(.05,material('#7f9764'),x+.07+n*.05,1.125,z-.11);greens.scale.y=.40;}box(.035,.012,.31,material('#c8c9c2'),x+.466,1.095,z-.03);box(.11,.009,.25,cream,x+.466,1.0845,z-.03);}else{
          const pastry=material('#ce8b48');
          cylinder(.185,.16,.018,cream,x+.18,1.089,z-.14);
          for(let i=-2;i<=2;i++){
            const bun=sphere(.063,pastry,x+.18+i*.049,1.15,z-.158+i*i*.012);
            bun.rotation.y=-i*.38;bun.scale.set(.76,.90-Math.abs(i)*.22,1.44-Math.abs(i)*.34);
          }
          const foam=material('#edcd9f');
          for(const side of [-1,1]){
            const part=sphere(.026,foam,x-.24+side*.014,1.277,z-.24);
            part.rotation.y=side*.53;part.scale.set(.86,.10,1.5);
          }
          const vase=material('#629388'),petal=material('#e6ad86');
          cylinder(.048,.067,.15,vase,x+.31,1.155,z+.25);
          for(const side of [-1,0,1]){
            const dx=side*.044,stem=cylinder(.005,.005,.24,sage,x+.31+dx*.5,1.30,z+.25);
            stem.rotation.z=-side*.20;
            sphere(.044,side?petal:cream,x+.31+dx,1.41-Math.abs(dx),z+.25);
          }
        }}
       }else if(reclined){actor.userData.lie(ParallelSceneLayout.BED);if(set.bedPillow)set.bedPillow.position.z=actor.userData.support.pillowZ;
       }else if(kind==='sport'&&set.environment==='court'&&options.motion==='basketball'){
        box(7,.025,6,material('#b98d73'),0,.02,0);for(const x of[-3,3])box(.04,.015,5.6,cream,x,.042,0);box(6,.015,.04,cream,0,.042,0);cylinder(.05,.05,2.8,dark,2.8,1.4,-2);box(1.4,.9,.07,cream,2.8,2.7,-2);const hoop=mesh(new T.TorusGeometry(.25,.025,8,32),material('#b97a43'),2.8,2.45,-1.5);hoop.rotation.x=Math.PI/2;
        const ball=sphere(.2,material('#cc743a'),actor.position.x-.46,.6,actor.position.z+.31);
        const seam=material('#573a2b'),dribble=portraits.tableReach(T,actor);
        for(const [rx,ry] of [[0,0],[Math.PI/2,0],[0,Math.PI/2]]){
          const arc=mesh(new T.TorusGeometry(.199,.004,5,42),seam,0,0,0,ball);
          arc.rotation.set(rx,ry,0);
        }
        actions.push(t=>{
          const beat=(t*1.26)%1,arc=4*beat*(1-beat),p=actor.position;
          ball.position.set(p.x-.46,.239+.87*arc,p.z+.31);
          ball.rotation.set(.38*Math.sin(t),t*.87,t*1.12);
          dribble(0,-.46,1.09+.219*arc**3,.234);
        });
       }
       if(options.chatting&&friend&&!actors.some(a=>a.actor.userData.seated)&&!['boardgame','picnic'].includes(set.environment)&&!['basketball','cook','bake','paint','sing'].includes(options.motion)){actors.forEach((item,i)=>{item.actor.rotation.y=(count-1-i*2)*(options.duet ? .46 : .10);});}
      }
      const activityProps=options.preview||options.manual?null:ParallelActivityProps.build(T,world,{box,sphere,cylinder,mesh,material,roundedBox:softBox,solid,chair,desk,book},actors,options,set);
      const bounds=roam?undefined:indoor?ParallelSceneLayout.ROOM.bounds:{minX:-30,maxX:30,minZ:-30,maxZ:30};
      const actorObstacles=[];
      for(const item of actors){
        const {position:p,userData:rig}=item.actor;
        if(rig.seated||rig.lying)continue;
        const radius=['cook','bake','paint'].includes(rig.activityMotion)?.27:ParallelSceneLayout.BODY_RADIUS;
        const clear=ParallelSceneLayout.clear({x:p.x,z:p.z},[...obstacles,...actorObstacles],radius,bounds);
        if(clear)p.set(clear.x,0,clear.z);
        actorObstacles.push({x:p.x,z:p.z,width:.90,depth:.90});
        item.baseX=p.x;item.baseZ=p.z;
      }
      // Foot placement follows the actual top of each walkable surface,
      // including the raised court and mats. Seated poses use floor-level IK.
      const floor=portraits.groundLevel(set.environment,options.motion);
      handle.floorY=Math.max(0,floor-.001);
      for(const {actor} of actors){
        const rig=actor.userData;
        rig.closeGroup=actors.length>1;
        if(!rig.seated&&!rig.lying)rig.baseY=actor.position.y=handle.floorY;
      }
      handle.obstacles=obstacles;handle.bounds=bounds;
      // Visible, escaped DOM names track the actual corresponding 3D model.
      const names=document.createElement('div');names.className='v12-scene-names';names.setAttribute('aria-label',options.language==='en'?'People in this scene':'近景中的人物');
      actors.forEach(item=>{const label=document.createElement('span');label.className='v12-person-name';label.textContent=item.name;label.hidden=!item.name;names.append(label);item.label=label;});
      const contactY=floor+.003;
      const contactCanvas=document.createElement('canvas');contactCanvas.width=128;contactCanvas.height=128;const cc=contactCanvas.getContext('2d'),cg=cc.createRadialGradient(64,64,5,64,64,63);cg.addColorStop(0,'rgba(51,38,31,.39)');cg.addColorStop(1,'rgba(55,45,35,0)');cc.fillStyle=cg;cc.fillRect(0,0,128,128);const contactMap=new T.CanvasTexture(contactCanvas);const contactMaterial=new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false});actors.forEach(item=>{const contact=mesh(new T.PlaneGeometry(1.12,.85),contactMaterial,item.actor.position.x,contactY,item.actor.position.z);contact.castShadow=false;contact.renderOrder=2;contact.rotation.x=-Math.PI/2;item.contact=contact;});
      const vector=new T.Vector3();
      handle.actor=actor;
      container.dataset.model='strands';
      handle.play=(name,index=0)=>actors[index]?.actor.userData.play(name);
      handle.dress=wardrobe=>{actor.userData.dress(wardrobe);posed=false;};
      handle.speak=(index,length=15)=>{
        if(!actors[index])return;
        handle.speaker=index;
        handle.until=performance.now()+Math.min(5800,Math.max(1050,length*90));
      };
      handle.capture=()=>{renderer.render(scene,camera);const c=document.createElement('canvas'),scale=Math.min(1,1120/Math.max(renderer.domElement.width,renderer.domElement.height));c.width=Math.round(renderer.domElement.width*scale);c.height=Math.round(renderer.domElement.height*scale);c.getContext('2d').drawImage(renderer.domElement,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.94);};
      const disposeLights=portraits.illuminate(T,scene,world,actors,set,options,container.clientWidth<600);
      const sun=roam?scene.children.find(o=>o.isDirectionalLight&&o.castShadow):null;
      const sunOffset=sun?.position.clone();
      if(sun)scene.add(sun.target);
      const groupBounds=()=>{const xs=actors.map(x=>x.actor.position.x);return {x:(Math.min(...xs)+Math.max(...xs))/2,width:Math.max(...xs)-Math.min(...xs)+1.25};};
      let radius=10,angle=.55,elevation=.64,target=new T.Vector3(0,1,.8),pointer=null,frame,elapsed=0,last=performance.now();
      function cameraUpdate(){camera.position.set(target.x+radius*Math.sin(angle)*Math.cos(elevation),target.y+radius*Math.sin(elevation),target.z+radius*Math.cos(angle)*Math.cos(elevation));camera.lookAt(target);roam?.view(camera);}
      let bearing=roam?.angle||0;
      handle.bearing=()=>{
        if(handle.viewMode==='face')handle.cameraSet('near');
        return angle;
      };
      handle.cameraSet=mode=>{handle.viewMode=mode;container.dataset.cameraMode=mode;names.hidden=mode==='face';if(options.duet&&mode==='near'){
        radius=Math.max(2.66,groupBounds().width*.49/(Math.tan(camera.fov*Math.PI/360)*camera.aspect));
        angle=.015;elevation=.05;
        target.set(groupBounds().x,actor.userData.headY+actor.userData.baseY-.3,actor.position.z);
        cameraUpdate();return;
      }
      if(options.manual&&['near','wide'].includes(mode)){
        radius=mode==='wide'?(roam?11:8.6):4.25;
        elevation=mode==='wide'?.70:.16;angle=bearing;
        target.set(actor.position.x,mode==='wide'?.6:actor.userData.height*.53,actor.position.z);cameraUpdate();return;
      }
      if(mode==='near'&&activityProps){
        // Frame the player and the working surface together. Use a shallower
        // angle for ensembles so that the players do not hide one another.
        const group=actors.length>1,extent=groupBounds();
        const span=Math.tan(camera.fov*Math.PI/360)*camera.aspect;
        if(!group&&['walk','jog'].includes(options.motion)){
          angle=.18;elevation=.115;radius=Math.max(4.29,1.03/span);
          target.set(actor.position.x,actor.userData.height*.54,actor.position.z);cameraUpdate();return;
        }
        if(group&&['picnic','boardgame'].includes(set.environment)){
          angle=.24;elevation=.49;radius=Math.max(5.15,(extent.width*.57+.18)/span);
          target.set(extent.x,1.02,1.02);cameraUpdate();return;
        }
        if(!group&&['picnic','boardgame'].includes(set.environment)){
          angle=.37;elevation=.36;radius=Math.max(4.38,1.43/span);
          target.set(actor.position.x*.54,1.05,1.02);cameraUpdate();return;
        }
        const focus={
          piano:[.83,.26,.96,.68,4.40,1.49],
          paint:[-.87,.16,1.42,.35,4.05,1.10],
          pottery:[.71,.27,1.01,.40,3.88,1.09],
          cook:[-.41,.25,1.34,.38,4.05,1.21],
          bake:[.54,.24,1.34,.38,4.05,1.21],
          guitar:[.37,.12,1.03,.09,3.53,1.04],
          basketball:[-.48,.12,1.53,0,4.55,1.22],
          racket:[-.42,.18,1.36,0,4.62,1.32],
          stretch:[.12,.12,1.21,0,4.18,1.35],
          dance:[.19,.10,1.24,0,4.28,1.25],
          read:[-.58,.28,1.13,.24,3.98,1.21],
          drink:[.49,.25,1.11,.38,3.91,1.11],
          puzzle:[.64,.45,1.15,.37,3.74,1.18],
          type:[.72,.22,1.18,.34,3.94,1.21]
        }[options.motion];
        if(focus){
          const [yaw,pitch,y,z,dist,width]=focus;
          angle=group?yaw*.47:yaw;
          elevation=group?Math.max(.24,pitch):pitch;
          radius=group?Math.max(dist+.62,(extent.width*.61+.32)/span):Math.max(dist,width/span);
          target.set(extent.x,y,actor.position.z+z);cameraUpdate();return;
        }
      }
      if(reclined&&['near','face'].includes(mode)){radius=mode==='face'?1.8:3.8;elevation=mode==='face'?1.0:.78;angle=.85;actor.userData.head.getWorldPosition(target);if(mode==='near')target.z=.25;target.y=Math.max(.90,target.y);cameraUpdate();return;}const h=actor.userData.height,hy=actor.userData.headY+actor.userData.baseY,hip=actor.userData.hip;
      if(mode==='face'){
        const face=actor.userData.head.getWorldPosition(target);
        radius=Math.max(1.16,.36/(Math.tan(camera.fov*Math.PI/360)*camera.aspect));
        elevation=.018;angle=actor.rotation.y+.025;face.y-=.052;cameraUpdate();return;
      }const outfit={full:[Math.max(h*1.52,.58/(Math.tan(camera.fov*Math.PI/360)*camera.aspect)),.04,h/2],upper:[2.55,.025,hy-.26],lower:[2.6,.06,hip*.60],shoes:[1.25,.10,.22]},c=outfit[mode];if(c){radius=c[0];elevation=c[1];angle=mode==='face'?actor.rotation.y+.08:.08;target.set(actor.position.x,c[2],actor.position.z);}else{const group=actors.length>1;radius=mode==='near'?(group?Math.max(4.6,groupBounds().width*.56/(Math.tan(camera.fov*Math.PI/360)*camera.aspect)):3.8):11;elevation=mode==='near'?(['boardgame','picnic'].includes(set.environment)?.32:actors.length>3?.15:.09):.50;angle=set.environment==='cinema'?.72:set.environment==='room'&&actor.userData.seated?2.02:group?.06:.25;target.set(group?groupBounds().x:actor.position.x,mode==='near'?hy-.45:1,mode==='near'?actor.position.z:.8);}cameraUpdate();};handle.follow=()=>{target.x=handle.viewMode==='face'?actor.position.x:actors.length>1?groupBounds().x:actor.position.x;target.z=actor.position.z;if(handle.viewMode==='near'&&!reclined)target.y=options.manual?actor.userData.height*.53:['walk','jog'].includes(options.motion)?actor.userData.height*.54:actor.userData.headY+actor.userData.baseY-.42;if(handle.viewMode==='face'&&!reclined){target.y=actor.userData.headY+actor.userData.baseY-.03;angle=actor.rotation.y+.08;}cameraUpdate();};cameraUpdate();
      container.replaceChildren(renderer.domElement,names);container.dataset.participants=actors.map(x=>x.name).filter(Boolean).join(', ');container.dataset.environment=set.environment;container.dataset.activity=options.activityKey||options.kind;container.dataset.motion=options.motion||'idle';container.dataset.pose=reclined?'lying':actor.userData.seated?'sitting':'standing';container.dataset.collision='swept-floor';container.dataset.actorX=actor.position.x.toFixed(3);container.dataset.actorZ=actor.position.z.toFixed(3);renderer.domElement.setAttribute('aria-label',options.language==='en'?'Interactive 3D avatar scene: '+options.label:'分身 '+options.label+' 的可旋转 3D 模拟场景');renderer.domElement.tabIndex=0;
      const onDown=e=>{renderer.domElement.focus({preventScroll:true});pointer={x:e.clientX,y:e.clientY,id:e.pointerId};renderer.domElement.setPointerCapture(e.pointerId);};
      const onMove=e=>{if(!pointer||pointer.id!==e.pointerId)return;angle-=(e.clientX-pointer.x)*.007;if(handle.viewMode!=='face')bearing=angle;elevation=Math.max(.12,Math.min(1.2,elevation+(e.clientY-pointer.y)*.006));pointer.x=e.clientX;pointer.y=e.clientY;cameraUpdate();};
      const onUp=()=>pointer=null;
      const onWheel=e=>{e.preventDefault();radius=Math.max(options.preview?.8:1.8,Math.min(17,radius+e.deltaY*.012));cameraUpdate();};
      const keys=new Set(),steps=[];
      // A button tap walks a metre through the same collision and animation
      // path as the stick. Continuous input takes over immediately.
      handle.step=(x,z)=>{
        const length=Math.hypot(x,z);
        if(!options.manual||!length||!Number.isFinite(length)||steps.length>=6)return;
        steps.push({x:x/length,z:z/length,left:Math.min(length,1)});
      };
      function stopWalking(){keys.clear();steps.length=0;handle.steer=null;}
      const key=e=>e.key.length===1?e.key.toLowerCase():e.key;
      const onKey=e=>{
        if(!options.manual||e.metaKey||e.ctrlKey||e.altKey||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(key(e)))return;
        e.preventDefault();keys.add(key(e));
      };
      const onKeyUp=e=>keys.delete(key(e));
      const canvas=renderer.domElement;canvas.addEventListener('pointerdown',onDown);canvas.addEventListener('pointermove',onMove);canvas.addEventListener('pointerup',onUp);canvas.addEventListener('pointercancel',onUp);canvas.addEventListener('wheel',onWheel,{passive:false});canvas.addEventListener('keydown',onKey);canvas.addEventListener('keyup',onKeyUp);canvas.addEventListener('blur',()=>keys.clear());
      const resize=()=>{const w=container.clientWidth,h=container.clientHeight;if(w<1||h<1)return;renderer.setSize(Math.min(w,4096),Math.min(h,4096),false);camera.aspect=w/h;camera.updateProjectionMatrix();if(handle.viewMode)handle.cameraSet(handle.viewMode);};
      const observer=new ResizeObserver(resize);observer.observe(container);resize();let inView=true;const visibility=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{inView=entries.some(e=>e.isIntersecting);}):null;visibility?.observe(container);
      if(options.manual){
        options.controls?.(container,handle,lifetime.signal);
        window.addEventListener('blur',stopWalking,{signal:lifetime.signal});
        document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWalking();},{signal:lifetime.signal});
      }
      let posed=false;
      const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
      function draw(now){if(!active||!container.isConnected){handle.dispose();return;}const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;if(!document.hidden&&inView){elapsed+=dt;
        if(options.manual){
          const dx=handle.steer?.x??((keys.has('ArrowRight')||keys.has('d')?1:0)-(keys.has('ArrowLeft')||keys.has('a')?1:0));
          const dz=handle.steer?.z??((keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0));
          const speed=dt*(roam?1.9:1.58)/Math.max(1,Math.hypot(dx,dz));
          if(dx||dz){steps.length=0;handle.move(dx*speed,dz*speed);}
          else if(steps.length){
            const step=steps[0],d=Math.min(step.left,speed);
            handle.move(step.x*d,step.z*d);step.left-=d;
            if(step.left<.00001)steps.shift();
          }
          if(handle.yaw!=null){
            const a=handle.yaw-actor.rotation.y;
            actor.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*(reduce?1:1-Math.exp(-16*dt));
            if(handle.viewMode==='face')handle.follow();
          }
          if(sun){sun.position.copy(sunOffset).add(actor.position);sun.target.position.copy(actor.position);}
          handle.updateHud?.(now,angle);
        }
        const walk=!options.manual&&(['walk','travel'].includes(kind)||options.motion==='jog')||Number(handle.movingUntil)>now;
        if(!reduce||!posed){
          posed=true;
          set.animate?.(elapsed);
          if(walk&&!options.manual){
            // All walkers take the same clear step. A blocked companion can
            // slow the group but cannot be squeezed through another walker.
            const phase=elapsed*.31,rx=onPath?(count>1?.175:.43):.8;
            const step=ParallelSceneLayout.groupStep(actors,{
              x:actors[0].baseX+rx*(1-Math.cos(phase))-actor.position.x,
              z:actors[0].baseZ+.8*Math.sin(phase)-actor.position.z
            },obstacles,bounds);
            const yaw=heading(step.x,step.z);
            for(const {actor:walker} of actors){
              walker.position.x+=step.x;walker.position.z+=step.z;
              if(yaw!==null){
                const turn=yaw-walker.rotation.y;
                walker.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-9*dt));
              }
            }
            handle.follow();
          }
          actors.forEach((item,i)=>item.actor.userData.animate(elapsed+i*.47,walk,kind,!!activityProps));activityProps?.update(elapsed);
          for(const update of actions)update(elapsed);
          if(activityProps)actors.forEach(({actor},i)=>actor.userData.gesture?.(elapsed+i*.47));
        }
        for(let i=0;i<actors.length;i++){const item=actors[i];item.contact.position.x=item.actor.position.x;item.contact.position.z=item.actor.position.z;item.actor.userData.talking=options.motion==='sing'||(options.duet?handle.speaker===i&&now<handle.until:options.chatting&&(Math.floor(elapsed/4)%actors.length===i));item.actor.userData.gaze=options.duet?(i?-1:1)*(.14+.05*Math.sin(elapsed*.92)):options.chatting?Math.sin(i*1.7+Math.floor(elapsed/6))*.10:0;item.actor.userData.head.getWorldPosition(vector);vector.y+=.40;vector.project(camera);item.label.style.left=(vector.x*.5+.5)*container.clientWidth+'px';item.label.style.top=(-vector.y*.5+.5)*container.clientHeight+'px';item.label.style.visibility=vector.z<1?'visible':'hidden';}renderer.render(scene,camera);container.dataset.actorX=actor.position.x.toFixed(3);container.dataset.actorZ=actor.position.z.toFixed(3);container.dataset.rendered='true';container.dataset.drawCalls=String(renderer.info.render.calls);
      }frame=requestAnimationFrame(draw);}
      cast.personalize(container,source,lifetime,current);
      frame=requestAnimationFrame(draw);
      cleanup=()=>{cancelAnimationFrame(frame);observer.disconnect();visibility?.disconnect();canvas.removeEventListener('pointerdown',onDown);canvas.removeEventListener('pointermove',onMove);canvas.removeEventListener('pointerup',onUp);canvas.removeEventListener('pointercancel',onUp);canvas.removeEventListener('wheel',onWheel);canvas.removeEventListener('keydown',onKey);canvas.removeEventListener('keyup',onKeyUp);scene.background?.dispose?.();scene.traverse(node=>{if(node.isInstancedMesh)node.dispose();node.skeleton?.dispose();node.geometry?.dispose();for(const key of ['map','bumpMap','roughnessMap','gradientMap'])node.material?.[key]?.dispose();if(node.material&&!materials.has(node.material))node.material.dispose();});materials.forEach(m=>m.dispose());disposeLights();reflection.dispose();renderer.dispose();renderer.forceContextLoss?.();};
    }catch(error){
      if(!current()||error.name==='AbortError'){handle.dispose();return handle;}
      if(active&&container.isConnected)container.innerHTML='<img class="scene-fallback" src="'+ParallelLife.cover({key:options.kind})+'" alt="'+(options.language==='en'?'Activity illustration':'当前活动的插画场景')+'"><div class="scene-unavailable">'+(options.language==='en'?'3D is unavailable on this device. Showing an activity illustration.':'此设备的 3D 场景暂不可用，当前显示活动插画。')+'</div>';
      handle.dispose();
    }
    return handle;
  }
  root.ParallelScene={mount,reset,at:node=>live.get(node)};
})(globalThis);
