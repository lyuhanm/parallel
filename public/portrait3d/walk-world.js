// The same OpenMapTiles coordinates as campus-pixel/map.js. X points east
// and Z south. The room camera has no effect on this geographic origin.
import {walkTiles} from './walk-tiles.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const scaleX=88400/88000,scaleZ=111200/111000;
export const project=p=>[(p.lng+122.16972)*88400,(37.42872-p.lat)*111200];
export const geo=(base,x,z)=>({lat:base.lat-z/111000,lng:base.lng+x/88000});
const unit=n=>{const a=Math.sin(n*37.13)*42895.12;return a-Math.floor(a);};
const span=160;
const plant=a=>a.kind==='tree'||a.kind==='lamp';
let cached;
export function campusIndex(data){
  const cells=new Map();
  function register(item,x1,z1,x2=x1,z2=z1){
    for(let x=Math.floor(x1/64);x<=Math.floor(x2/64);x++)for(let z=Math.floor(z1/64);z<=Math.floor(z2/64);z++){
      const k=x+','+z;
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(item);
    }
  }
  for(const [kind,paths,h] of data.shapes){
    let x1=Infinity,z1=Infinity,x2=-Infinity,z2=-Infinity;
    for(const path of paths)for(const [x,z] of path){
      x1=Math.min(x,x1);x2=Math.max(x,x2);z1=Math.min(z,z1);z2=Math.max(z,z2);
    }
    register({kind,paths,h,x1,x2,z1,z2},x1,z1,x2,z2);
  }
  for(const [x,z,size,seed] of data.trees)register({kind:'tree',x,z,size,seed},x,z);
  return (x,z,r)=>{
    const items=new Set();
    for(let u=Math.floor((x-r)/64);u<=Math.floor((x+r)/64);u++)
      for(let v=Math.floor((z-r)/64);v<=Math.floor((z+r)/64);v++)
        for(const item of cells.get(u+','+v)||[])items.add(item);
    return [...items].filter(a=>a.kind==='tree'?Math.abs(a.x-x)<r&&Math.abs(a.z-z)<r:
      a.x2>x-r&&a.x1<x+r&&a.z2>z-r&&a.z1<z+r);
  };
}
function atlas(){
  return cached??=fetch(new URL('../campus-pixel/campus.json',import.meta.url),{redirect:'error'})
    .then(r=>{if(!r.ok)throw Error('Campus geometry missing');return r.json();})
    .then(campusIndex).catch(e=>{cached=null;throw e;});
}
export function inside(x,z,rings){
  let hit=false;
  for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [u,v]=ring[j],[a,b]=ring[i];
    if((v>z)!==(b>z)&&x<(a-u)*(z-v)/(b-v)+u)hit=!hit;
  }
  return hit;
}
function canvas(w,h=w){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
function drawGround(g,shapes,ox,oz){
  const n=g.canvas.width;
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#90b662';g.fillRect(0,0,n,n);
  g.setTransform(n/span,0,0,n/span,n/2-ox*n/span,n/2-oz*n/span);
  const lines={lane:4.8,path:2.7,road:9,creek:3.5};
  const colors={wood:'#86a875',water:'#7dbfc0',field:'#93bf7f',grass:'#98bc72',sand:'#ebd7aa',plaza:'#e3cdab',
    path:'#e8dbc2',lane:'#d9cdb7',road:'#a7a49b',creek:'#8ac2c0'};
  g.lineCap='round';g.lineJoin='round';
  for(const kind of ['grass','wood','field','sand','plaza','water','creek','road','lane','path']){
    const path=new Path2D();
    for(const shape of shapes)if(shape.kind===kind)for(const pts of shape.paths){
      if(!pts.length)continue;
      path.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)path.lineTo(...pts[i]);
    }
    if(!lines[kind]){g.fillStyle=colors[kind];g.fill(path,'evenodd');continue;}
    const stroke=(w,c)=>{g.lineWidth=w;g.strokeStyle=c;g.stroke(path);};
    stroke(lines[kind]+.48,'#aa9b81');stroke(lines[kind]+.32,'#f0e9d6');stroke(lines[kind],colors[kind]);
    if(kind==='road'){g.setLineDash([3,3]);stroke(.16,'#ffefb7');g.setLineDash([]);}
    if(kind==='path'){g.setLineDash([.055,1.55]);g.lineCap='butt';stroke(2.66,'#cdbfaa');g.setLineDash([]);g.lineCap='round';}
  }
  // Fine aggregate and leaf litter use a stable world-space grid.
  for(let x=ox-80;x<ox+80;x+=1)for(let z=oz-80;z<oz+80;z+=1){
    const r=unit(x*17+z*731);
    g.fillStyle=r<.5?'#816c4820':'#ffffe435';
    g.fillRect(x+r,z+unit(r),.08+r*.12,.075);
  }
  for(const tree of shapes)if(plant(tree)){
    const {x,z,size}=tree;
    const shade=g.createRadialGradient(x,z,0,x,z,Math.max(.1,size*.72));
    shade.addColorStop(0,'#36462983');shade.addColorStop(1,'#51683a00');
    g.fillStyle=shade;g.fillRect(x-size,z-size,size*2,size*2);
  }
  for(const item of shapes)if(item.kind==='house'){
    g.fillStyle='#bca685';g.beginPath();
    for(const pts of item.paths){g.moveTo(...pts[0]);for(const pt of pts)g.lineTo(...pt);}
    g.fill('evenodd');
  }
}
function windows(T){
  const c=canvas(256,256),g=c.getContext('2d');
  g.fillStyle='#f6dfb9';g.fillRect(0,0,256,256);
  for(let i=0;i<1150;i++){g.fillStyle=i%2?'#fef7e424':'#a85f3721';g.fillRect(unit(i)*256,unit(i+53)*256,3,1.4);}
  for(const [x,y,w,h,color] of [[0,0,256,12,'#c99e7f'],[0,0,256,6,'#fff4d6'],[50,46,156,169,'#bf997c'],
    [50,40,156,164,'#fff3d4'],[61,51,134,141,'#729599'],[61,51,134,12,'#516d76'],[61,128,134,64,'#90a6a1'],
    [125,52,6,140,'#ffefd4'],[61,103,134,6,'#fff2cf'],[44,202,168,10,'#ffefd2']]){
    g.fillStyle=color;g.fillRect(x,y,w,h);
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
  return tex;
}
function building(T,item,ox,oz,facade,roof){
  const vertices=[],uv=[];
  const h=clamp(item.h*.76,4,22),rows=Math.max(1,Math.round(h/3.55));
  const ring=item.paths[0];if(!ring?.length)return;
  const shape=new T.Shape(ring.map(([x,z])=>new T.Vector2(x-ox,oz-z)));
  for(const pts of item.paths.slice(1))shape.holes.push(new T.Path(pts.map(([x,z])=>new T.Vector2(x-ox,oz-z))));
  for(const pts of item.paths)for(let i=1;i<pts.length;i++){
    const x=pts[i-1][0]-ox,z=pts[i-1][1]-oz,a=pts[i][0]-ox,b=pts[i][1]-oz;
    const cols=Math.round(Math.hypot(x-a,z-b)/3.45);
    vertices.push(x,0,z,a,0,b,a,h,b,x,0,z,a,h,b,x,h,z);
    uv.push(0,0,cols,0,cols,rows,0,0,cols,rows,0,rows);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const walls=new T.Mesh(geo,facade);walls.receiveShadow=true;
  const cap=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.28,bevelEnabled:false}),roof);
  cap.rotation.x=-Math.PI/2;cap.position.y=h;walls.add(cap);
  return walls;
}
// Place the decorative planting strips in world metres, not relative to the
// camera. Test the actual neighbour segments so all intersections stay clear.
const widths={path:1.35,lane:2.4,road:4.5,creek:1.75};
export function garden(items,ox,oz){
  const segments=[],plants=[],taken=collision(items);
  for(const {kind,paths} of items)if(widths[kind])for(const path of paths){
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z,d=Math.hypot(dx,dz);
      if(!d||Math.abs(x+dx*.5-ox)>80+Math.abs(dx*.5)||Math.abs(z+dz*.5-oz)>80+Math.abs(dz*.5))continue;
      segments.push({x,z,c:dx/d,s:dz/d,d,kind});
    }
  }
  const clear=(x,z)=>{
    if(Math.hypot(x-ox,z-oz)>65||taken(x,z))return false;
    for(const line of segments){
      const u=x-line.x,v=z-line.z,t=clamp(u*line.c+v*line.s,0,line.d);
      if(Math.hypot(u-t*line.c,v-t*line.s)<widths[line.kind]+.94)return false;
    }
    return !plants.some(p=>Math.hypot(p.x-x,p.z-z)<2.4);
  };
  for(const {kind,x,z,c,s,d} of segments){
    if(kind!=='path'||d<11)continue;
    const nearest=(ox-x)*c+(oz-z)*s;
    for(let i=Math.max(0,Math.floor((nearest-68)/6));i*6+4<Math.min(d-1,nearest+68);i++){
      const t=i*6+4,side=i%2?-1:1,lamp=i%5===3;
      const offset=(lamp?2.6:3.25)*side;
      const u=x+c*t-s*offset,v=z+s*t+c*offset;
      if(!clear(u,v))continue;
      const seed=Math.floor(unit(x*16+z*41+i)*10000);
      plants.push({kind:lamp?'lamp':'tree',x:u,z:v,size:lamp?3.9:4.9+unit(seed)*1.8,seed});
    }
  }
  return plants;
}
// Look down the nearest path on entry, then let the user control the orbit.
export function pathAngle(items,x,z){
  let best=3,angle=0;
  for(const item of items)if(item.kind==='path')for(const path of item.paths){
    for(let i=1;i<path.length;i++){
      const [u,v]=path[i-1],dx=path[i][0]-u,dz=path[i][1]-v;
      const t=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1),0,1);
      const dist=Math.hypot(u+dx*t-x,v+dz*t-z);
      if(dist<best&&Math.hypot(dx,dz)>1){
        best=dist;angle=dz>=0?Math.atan2(dx,dz):Math.atan2(-dx,-dz);
      }
    }
  }
  // Some pins face a wall. Keep the path heading if possible, otherwise
  // choose the smallest turn that gives the first steps a clear view.
  const blocked=collision(items);
  let bestRun=0,bearing=angle;
  for(let i=0;i<24;i++){
    const a=angle+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/12,s=Math.sin(a),c=Math.cos(a);
    let steps=0;
    for(let j=1;j<=32;j++){
      const u=x-s*j/4,v=z-c*j/4;
      if(blocked(u,v)||blocked(u+c*.34,v-s*.34)||blocked(u-c*.34,v+s*.34))break;
      steps++;
    }
    if(steps===32)return a;
    if(steps>bestRun){bearing=a;bestRun=steps;}
  }
  return bearing;
}
function vegetation(T,parent,items){
  let owner;
  const groups=new Map(),matrix=new T.Matrix4(),quat=new T.Quaternion(),xyz=new T.Vector3(),size=new T.Vector3();
  const add=(kind,x,y,z,sx,sy,sz,color,rot=0)=>{
    if(!groups.has(kind))groups.set(kind,[]);
    quat.setFromAxisAngle(new T.Vector3(0,1,0),rot);
    matrix.compose(xyz.set(x,y,z),quat,size.set(sx,sy,sz));groups.get(kind).push([matrix.clone(),new T.Color(color),owner]);
  };
  for(const item of items){
    const {x,z,size,seed,kind}=item;
    owner=item;item.parts=[];
    if(kind==='lamp'){
      const bronze='#23483e';
      add('post',x,.22,z,.17,.44,.17,bronze);
      add('post',x,1.55,z,.07,2.65,.07,bronze);
      add('post',x,2.85,z,.133,.19,.133,'#c69052');
      add('tile',x,2.98,z,.43,.084,.43,bronze);
      add('tile',x,3.235,z,.335,.464,.335,'#ffe4a2');
      for(const dx of [-.18,.18])for(const dz of [-.18,.18])add('tile',x+dx,3.23,z+dz,.035,.48,.035,bronze);
      add('tile',x,3.49,z,.54,.076,.54,bronze);
      add('post',x,3.596,z,.292,.156,.292,bronze);
      add('bud',x,3.71,z,.086,.104,.086,'#ae7736');
      continue;
    }
    const r=unit(seed),h=clamp(size*.94,4.1,10.2),a=h*.045;
    add('post',x,h*.29,z,a,h*.58,a,'#805737');
    add('post',x,h*.05,z,a*1.7,h*.10,a*1.7,'#714b37');
    const tint=['#4c794c','#7f9847','#466f49','#6b914d','#789447'][seed%5];
    for(let i=0;i<5;i++){
      const t=i*2.4+r*6,d=i?h*.179:0,b=h*(.19+unit(seed+i)*.083);
      add('leaves',x+Math.cos(t)*d,h*(i?.642:.845),z+Math.sin(t)*d,b,b*1.09,b,i===0?'#92af57':tint,t);
    }
    for(let i=0;i<9;i++){
      const t=i*2.4+r*6,dx=Math.cos(t),dz=Math.sin(t),h=.13+unit(i+seed)*.115;
      add('leaves',x+dx*.52,h,z+dz*.52,.37,h+.09,.36,i%2?'#60883b':'#426837',t);
      const col=['#ffd470','#ff996d','#fffad8','#de6c70'][seed%4];
      for(let j=0;j<3;j++){
        const u=x+dx*.65+dz*(j-1)*.12,v=z+dz*.65-dx*(j-1)*.12;
        add('bud',u,h*2+.07-.03*(j%2),v,.072,.07,.074,j===1?'#ffeeb8':col);
      }
    }
  }
  for(const [kind,instances] of groups){
    const g=kind==='tile'?new T.BoxGeometry():kind==='post'?new T.CylinderGeometry(.67,1,1,9):new T.IcosahedronGeometry(1,kind==='bud'?0:1);
    const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({roughness:.95}),instances.length);
    instances.forEach(([m,c,plant],i)=>{
      mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);
      plant.parts.push({mesh,i,m});
    });
    mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  }
  // Only move the obstructing instances out of view. Hiding the entire
  // instanced mesh would remove the whole avenue when passing one tree.
  const hidden=new T.Matrix4().makeTranslation(0,-80,0);
  return (x,z,cx,cz,cy)=>{
    const dx=cx-x,dz=cz-z,den=dx*dx+dz*dz||1;
    for(const item of items){
      const u=item.x-x,v=item.z-z,t=(u*dx+v*dz)/den;
      const h=clamp(item.size*.94,4.1,10.2);
      const crown=item.kind==='tree'&&2.4+(cy-2.4)*t>h*.40;
      const radius=crown?h*.39:item.kind==='lamp'?.46:.77;
      const hide=t>0&&t<1+radius/Math.sqrt(den)&&Math.hypot(u-t*dx,v-t*dz)<radius;
      if(hide===!!item.hidden)continue;
      item.hidden=hide;
      for(const part of item.parts){
        part.mesh.setMatrixAt(part.i,hide?hidden:part.m);
        part.mesh.instanceMatrix.needsUpdate=true;
      }
    }
  };
}
// Use the shortest distance to wall segments, including diagonal corners
// and courtyard rings. A centre point with four probes misses oblique walls.
function spaceTo(a,x,z,limit){
  if(plant(a))return Math.hypot(x-a.x,z-a.z)-(a.kind==='lamp'?.24:.69);
  if(x<a.x1-limit||x>a.x2+limit||z<a.z1-limit||z>a.z2+limit)return Infinity;
  if(inside(x,z,a.paths))return -1;
  if(!limit)return Infinity;
  let best=limit*limit;
  for(const ring of a.paths)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [u,v]=ring[j],dx=ring[i][0]-u,dz=ring[i][1]-v;
    const t=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1),0,1);
    best=Math.min(best,(x-u-t*dx)**2+(z-v-t*dz)**2);
  }
  return Math.sqrt(best);
}
export function collision(items){
  const solid=items.filter(a=>a.kind==='house'||a.kind==='water'||plant(a));
  function blocked(x,z,radius=0,fromX,fromZ){
    for(const a of solid){
      const gap=spaceTo(a,x,z,radius);
      if(gap>=radius)continue;
      // A venue can spawn inside an outline. It must be possible to walk
      // out without treating every neighbouring building as passable.
      if(fromX!==undefined&&gap>=spaceTo(a,fromX,fromZ,radius))continue;
      return a;
    }
  }
  blocked.clearance=(x,z)=>{
    let distance=1.4;
    for(const a of solid){
      distance=Math.min(distance,spaceTo(a,x,z,distance));
      if(distance<=0)return 0;
    }
    return distance;
  };
  return blocked;
}
export async function surroundings(nearby,x,z,signal){
  const far=Math.max(Math.abs(x),Math.abs(z))>2100;
  let items=far?await walkTiles(x,z,signal):nearby(x,z,span/2);
  signal?.throwIfAborted();
  if(far){
    // Street data does not carry individual trees. Fill verges only, never
    // plant a decorative trunk across a mapped path or building.
    const blocked=collision(items);
    for(let u=x-72;u<=x+72;u+=12)for(let v=z-72;v<=z+72;v+=12){
      const seed=Math.floor(unit(u*137+v)*10000);
      if(seed%3===0||blocked(u,v))continue;
      const street=items.some(a=>['road','lane','path','creek'].includes(a.kind)&&u>a.x1-3&&u<a.x2+3&&v>a.z1-3&&v<a.z2+3);
      if(!street)items.push({kind:'tree',x:u,z:v,size:5+seed%4,seed});
    }
  }
  items.push(...garden(items,x,z));
  return items;
}
export async function walkWorld(T,world,base,signal){
  const nearby=await atlas();
  if(signal.aborted)return;
  const [bx,bz]=project(base),ground=canvas(1536),texture=new T.CanvasTexture(ground);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
  const floor=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshStandardMaterial({map:texture,color:'#e6ebdb',roughness:1}));
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  const group=new T.Group();world.add(group);group.add(floor);
  const facade=new T.MeshStandardMaterial({map:windows(T),side:T.DoubleSide,roughness:.9});
  const roof=new T.MeshStandardMaterial({color:'#bb6b50',side:T.DoubleSide,roughness:.9});
  let ox,oz,objects,blocked,angle,clearView,houses=[],px=bx,pz=bz;
  let generation=0;
  async function refresh(){
    const ticket=++generation;
    const x=Math.round(px/24)*24,z=Math.round(pz/24)*24;
    const items=await surroundings(nearby,x,z,signal);
    if(signal.aborted||ticket!==generation)return;
    if(objects){
      objects.traverse(o=>{
        if(o.isInstancedMesh)o.dispose();
        o.geometry?.dispose();if(o.material&&o.material!==roof&&o.material!==facade)o.material.dispose();
      });group.remove(objects);
    }
    ox=x;oz=z;
    drawGround(ground.getContext('2d'),items,ox,oz);texture.needsUpdate=true;
    const local=items.filter(a=>plant(a)?
      Math.hypot(a.x-ox,a.z-oz)<70:a.x2>ox-68&&a.x1<ox+68&&a.z2>oz-68&&a.z1<oz+68);
    blocked=collision(local);houses=[];angle??=pathAngle(local,bx,bz);
    objects=new T.Group();group.add(objects);
    for(const a of local)if(a.kind==='house'){
      const walls=building(T,a,ox,oz,facade,roof);if(!walls)continue;
      objects.add(walls);houses.push([a,walls]);
    }
    clearView=vegetation(T,objects,local.filter(plant).map(a=>({...a,x:a.x-ox,z:a.z-oz})));
    group.position.set((ox-bx)/scaleX,0,(oz-bz)/scaleZ);
    group.scale.set(1/scaleX,1,1/scaleZ);
  }
  await refresh();
  const walkRadius=(globalThis.ParallelSceneLayout?.WALK_RADIUS??.66)*Math.max(scaleX,scaleZ);
  const clearance=()=>blocked.clearance(px,pz)/Math.max(scaleX,scaleZ);
  let loading=false;
  function move(before,delta){
    const steps=Math.max(1,Math.ceil(Math.hypot(delta.x,delta.z)/.16));
    const dx=delta.x*scaleX/steps,dz=delta.z*scaleZ/steps;
    const free=(x,z)=>{
      const at=geo(base,(x-bx)/scaleX,(z-bz)/scaleZ);
      if(at.lng< -122.24||at.lng> -122.04||at.lat<37.35||at.lat>37.51)return false;
      return !blocked(x,z,walkRadius,px,pz);
    };
    px=bx+before.x*scaleX;pz=bz+before.z*scaleZ;
    for(let i=0;i<steps;i++){
      if(free(px+dx,pz+dz)){px+=dx;pz+=dz;}
      else if(dx&&free(px+dx,pz))px+=dx;
      else if(dz&&free(px,pz+dz))pz+=dz;
    }
    if(!loading&&(Math.abs(px-ox)>27||Math.abs(pz-oz)>27)){
      loading=true;
      refresh().catch(e=>{if(!signal.aborted)console.warn('Campus scenery unavailable',e.name);})
        .finally(()=>{loading=false;});
    }
    return {x:(px-bx)/scaleX,z:(pz-bz)/scaleZ};
  }
  function view(camera){
    // Hide only the building that would be between the camera and avatar.
    const x=bx+camera.position.x*scaleX,z=bz+camera.position.z*scaleZ;
    clearView(px-ox,pz-oz,x-ox,z-oz,camera.position.y);
    for(const [shape,wall] of houses){
      wall.visible=true;
      if(shape.x1>Math.max(px,x)||shape.x2<Math.min(px,x)||shape.z1>Math.max(pz,z)||shape.z2<Math.min(pz,z))continue;
      for(let i=0;i<=8;i++)if(inside(px+(x-px)*i/8,pz+(z-pz)*i/8,shape.paths)){wall.visible=false;break;}
    }
  }
  function mini(c,heading,residence){
    const n=c.canvas.width,d=n/2;
    c.clearRect(0,0,n,n);
    c.drawImage(ground,(px-ox+28)/span*ground.width,(pz-oz+28)/span*ground.width,104/span*ground.width,104/span*ground.width,0,0,n,n);
    // The residence icon stays on the rim when it is beyond this 104 m view.
    if(residence){
      const [hx,hz]=project(residence),dx=hx-px,dz=hz-pz,r=Math.hypot(dx,dz);
      if(r>3){
        const k=Math.min(n/104,(d-19)/r);
        c.save();c.translate(d+dx*k,d+dz*k);c.fillStyle='#944f36';c.strokeStyle='#fff9e8';c.lineWidth=3;
        c.beginPath();c.arc(0,0,13,0,Math.PI*2);c.fill();c.stroke();
        c.beginPath();c.moveTo(-8,0);c.lineTo(0,-7);c.lineTo(8,0);c.lineTo(6,0);c.lineTo(6,6);
        c.lineTo(-6,6);c.lineTo(-6,0);c.closePath();c.fillStyle='#fff9e8';c.fill();c.restore();
      }
    }
    c.save();c.translate(d,d);c.rotate(-heading);
    c.fillStyle='#174b3f';c.strokeStyle='#fff';c.lineJoin='round';c.lineWidth=5;
    c.beginPath();c.moveTo(0,-21);c.lineTo(15,15);c.lineTo(0,9);c.lineTo(-15,15);c.closePath();c.stroke();c.fill();c.restore();
  }
  signal.addEventListener('abort',()=>{facade.map.dispose();facade.dispose();roof.dispose();},{once:true});
  return {move,view,mini,angle,clearance};
}
