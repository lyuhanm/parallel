/* Continuous, smooth hair volumes. Appearance describes the generated drawing only. */
(function(root){
'use strict';
const clamp=(v,lo,hi,f)=>Math.min(hi,Math.max(lo,Number.isFinite(Number(v))?Number(v):f));
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function styleOf(a={}){const style=['short','bob','long','curly','tied'].includes(a.hairStyle)?a.hairStyle:'short';return {style,long:['long','curly'].includes(style),length:style==='long'||style==='curly'?clamp(a.hairLength,.65,1.25,.9):style==='bob'?.40:.18,width:clamp(a.faceWidth,.86,1.12,1),wave:style==='curly'?.035:clamp(a.hairWave,0,.035,.010),part:clamp(a.hairPart,-.18,.18,a.bangStyle==='curtain'?0:-.075),bangs:a.bangStyle||'side',sweep:a.hairSweep||'both'};}
// Shared sample functions allow silhouette checks without allocating a renderer.
function rawHairPoint(u,v,a={}){
 const s=styleOf(a),az=(u-.5)*Math.PI*2,front=Math.max(0,Math.cos(az)),sidePart=s.bangs==='side'?(s.part>0?-1:1)*.22*Math.sin(az)*front*front:0,theta=1.35-front*(s.bangs==='curtain'?.46:s.bangs==='side'?.29:.20)+sidePart,split=.42;
 if(v<=split){const th=v/split*theta,lift=Math.exp(-(((az-s.part*3)/.9)**2))*.018*Math.sin(th);return [Math.sin(az)*.300*Math.sin(th)*s.width,.035+.344*Math.cos(th)+lift,-.025+Math.cos(az)*.287*Math.sin(th)];}
 const t=(v-split)/(1-split),edge=Math.max(0,Math.min(1,(Math.abs(az)-.98)/.34)),mask=edge*edge*(3-2*edge),y0=.035+.344*Math.cos(theta)+Math.exp(-(((az-s.part*3)/.9)**2))*.018*Math.sin(theta),r0=.300*Math.sin(theta),drop=(y0+s.length)*mask,end=r0+((s.style==='bob'?.265:s.long?.280:.245)-r0)*mask,tangent=.300/.344*Math.cos(theta)/Math.sin(theta)*drop;
 const radius=(2*t**3-3*t*t+1)*r0+(t**3-2*t*t+t)*tangent+(-2*t**3+3*t*t)*end+(t**3-t*t)*(-.06*mask)+s.wave*Math.sin(t*4.1+az*2)*t*t*mask+.0017*Math.sin(az*8+t*1.2)*Math.sin(Math.PI*t)*mask;
 const hem=(.007*Math.sin(az*5+.7)+.003*Math.cos(az*8))*t**7*mask;
 return [Math.sin(az)*radius*s.width,y0-drop*t+hem,-.025+Math.cos(az)*radius*.287/.300];
}
function hairPoint(u,v,a={}){
 const p=rawHairPoint(u,v,a),az=(u-.5)*Math.PI*2,s=styleOf(a),edge=smooth((Math.abs(az)-.98)/.34),hv=v<=.42?v:.42+(v-.42)*edge,amount=.0045*Math.sin(Math.PI*hv)**2*Math.exp(-((hv/.66)**4)),wave=Math.cos(az*5-hv*2.3+s.part*4)*amount;
 const lobe=(.008+.004*(s.style==='short'))*Math.sin(Math.PI*hv)**2*Math.cos(az*(s.style==='short'?6:4)-hv*3.0),out=wave+lobe;
 // A single broad, asymmetric mass follows the artwork's sweep; it is not a set of hanging strands.
 const side=s.sweep==='left'?-1:s.sweep==='right'?1:0,fall=smooth((v-.42)/.58),back=edge,nonSwept=(1-side*Math.sin(az))*.5;
 const drift=s.long?side*.055*fall*back:0,shorten=s.long&&side?.16*nonSwept*fall*back:0;
 return [p[0]+Math.sin(az)*out*s.width+drift,p[1]+out*.15+shorten,p[2]+Math.cos(az)*out];
}
function capPoint(u,v,a={}){return hairPoint(u,v*.42,a);}
function backPoint(u,v,a={}){const az=1.10+u*(Math.PI*2-2.20),u0=((az/(Math.PI*2)+.5)%1+1)%1;return hairPoint(u0,.42+v*.58,a);}
function bezier(points,t){const v=1-t;return [0,1,2].map(i=>v*v*v*points[0][i]+3*v*v*t*points[1][i]+3*v*t*t*points[2][i]+t*t*t*points[3][i]);}
function build(T,parent,a={},outfitMaterial){
 const s=styleOf(a),group=new T.Group();parent.add(group);group.userData.feature='continuous-hair';
 const fiber=document.createElement('canvas');fiber.width=512;fiber.height=512;const c=fiber.getContext('2d');c.fillStyle='#f7f7f7';c.fillRect(0,0,512,512);
 // Microscopic, low-contrast fibers support a broad satin highlight instead of striped geometry.
 for(let i=0;i<370;i++){c.strokeStyle=i%3?'rgba(155,145,134,.09)':'rgba(255,255,255,.32)';c.lineWidth=.35;c.beginPath();const x=(i*173)%512;c.moveTo(x,0);c.bezierCurveTo(x-1,170,x+1,350,x,512);c.stroke();}
 const map=new T.CanvasTexture(fiber);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const mat=new T.MeshPhysicalMaterial({color:'#ffffff',vertexColors:true,map,bumpMap:map,bumpScale:.000025,roughness:.48,clearcoat:.16,clearcoatRoughness:.50,anisotropy:.48,envMapIntensity:.56,side:T.DoubleSide});
 const base=new T.Color(a.hairColor||'#49382e'),tip=base.clone().lerp(new T.Color('#b68c64'),.08),shadow=base.clone().multiplyScalar(.89),moving=[];
 function surface(nu,nv,sample,tag,material=mat){const vertices=[],uv=[],colors=[],idx=[];
  for(let v=0;v<=nv;v++)for(let u=0;u<=nu;u++){const p=sample(u/nu,v/nv);vertices.push(...p);uv.push(u/nu,v/nv);const flow=.5+.5*Math.cos(u/nu*Math.PI*8-v/nv*3),color=shadow.clone().lerp(base,Math.min(1,v/nv*3+.25)).lerp(tip,v/nv*.35+flow*.045*Math.sin(Math.PI*v/nv));colors.push(color.r,color.g,color.b);if(u<nu&&v<nv){const n=v*(nu+1)+u;idx.push(n,n+nu+1,n+1,n+1,n+nu+1,n+nu+2);}}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();const m=new T.Mesh(geo,material);m.castShadow=true;m.receiveShadow=false;m.userData.feature=tag;group.add(m);return m;
 }
 // One welded crown-to-tip surface removes the old horizontal cap/back join.
 const body=surface(160,90,(u,v)=>hairPoint(u,v,a),'hair-continuous-volume');const bn=body.geometry.attributes.normal;for(let v=0;v<=90;v++){const i=v*161,j=i+160,n=new T.Vector3(bn.getX(i)+bn.getX(j),bn.getY(i)+bn.getY(j),bn.getZ(i)+bn.getZ(j)).normalize();bn.setXYZ(i,n.x,n.y,n.z);bn.setXYZ(j,n.x,n.y,n.z);}
 // All duplicated crown vertices share one smooth normal, removing the pinwheel specular artifact.
 const crown=new T.Vector3();for(let u=0;u<=160;u++)crown.add(new T.Vector3().fromBufferAttribute(bn,u));crown.normalize();for(let u=0;u<=160;u++)bn.setXYZ(u,crown.x,crown.y,crown.z);
 // A thin closed hem supplies real thickness at the silhouette, rather than a comb of open tips.
 surface(112,6,(u,v)=>{const p=backPoint(u,1,a),az=1.10+u*(Math.PI*2-2.20),r=.012*Math.sin(v*Math.PI);return [p[0]-Math.sin(az)*.014*v,p[1]-r,p[2]-Math.cos(az)*.014*v];},'hair-soft-edge');
 // Closed, rounded locks have real thickness; the old flat ribbons had sharp paper-like edges.
 function sweep(points,width,tag,phase=0){
  const nu=24,nv=52,lock=surface(nu,nv,(u,t)=>{
   const point=bezier(points,t),before=bezier(points,Math.max(0,t-.001)),after=bezier(points,Math.min(1,t+.001)),dx=after[0]-before[0],dy=after[1]-before[1],len=Math.hypot(dx,dy)||1,angle=u*Math.PI*2;
   const profile=Math.pow(Math.sin(Math.PI*(.012+t*.984)),.60)*(1-.58*t),w=width*profile,depth=Math.max(.001,w*.28);
   const p=[point[0]-dy/len*Math.cos(angle)*w,point[1]+dx/len*Math.cos(angle)*w,point[2]+Math.sin(angle)*depth+.003*Math.sin(Math.PI*t)];
   if(tag.includes('fringe')||tag.includes('temple')||tag.includes('quiff')){const radius=Math.hypot(p[0]/(.302*s.width),(p[1]-.035)/.347,(p[2]+.025)/.289),blend=Math.max(0,1-t/.84)*.88,factor=1+(1.035/Math.max(.1,radius)-1)*blend;p[0]*=factor;p[1]=.035+(p[1]-.035)*factor;p[2]=-.025+(p[2]+.025)*factor;}
   return p;
  },tag);
  // Average the wrap seam normals so the satin reflection does not split down a lock.
  const n=lock.geometry.attributes.normal;for(let v=0;v<=nv;v++){const i=v*(nu+1),j=i+nu,x=n.getX(i)+n.getX(j),y=n.getY(i)+n.getY(j),z=n.getZ(i)+n.getZ(j),len=Math.hypot(x,y,z)||1;n.setXYZ(i,x/len,y/len,z/len);n.setXYZ(j,x/len,y/len,z/len);}
  moving.push(lock);return lock;
 }
 const direction=s.part>0?-1:1;
 if(s.bangs==='side'||!['curtain','straight','wispy'].includes(s.bangs)){
  // The side-parted forehead silhouette is sculpted into the continuous cap above.
  // Intersecting fringe overlays made hard triangular highlights at both temples.
  if(s.style==='short')sweep([[s.part-.025*direction,.345,-.018],[direction*.13,.415,.10],[direction*.246,.283,.148],[direction*.246,.169,.16]],.065,'hair-soft-quiff');
 }else if(s.bangs==='curtain'){
  for(const side of[-1,1])sweep([[s.part,.34,.065],[side*.13,.33,.233],[side*.268,.163,.173],[side*.283,-.09,.026]],.072,'hair-curtain-fringe');
 }else{
  surface(80,34,(u,v)=>{const az=(u-.5)*2.20,th=.69+v*(.57+.02*Math.sin(u*12)),rx=.301,ry=.347,z=.298*Math.cos(az)*Math.sin(th)-.023;return [Math.sin(az)*rx*Math.sin(th)*s.width,.036+Math.cos(th)*ry+(s.bangs==='wispy'?.008:0)*Math.sin(u*32)*v**6,z+.008*Math.sin(Math.PI*v)];},'hair-continuous-bangs');
 }
 if(s.long){const sides=s.sweep==='left'?[-1]:s.sweep==='right'?[1]:[-1,1];for(const side of sides){const amount=s.style==='curly'?.055:s.wave;sweep([[side*.247,.15,.052],[side*(.34+amount),-.25,.175],[side*(.26-amount),-s.length*.64,.245],[side*.240,-s.length*.94,.15]],s.sweep==='both'?.076:.094,'hair-shoulder-sweep',side);}}
 if(s.long)for(const side of[-1,1])sweep([[side*.255,.075,.041],[side*.276,-.10,.15],[side*.245,-.25,.18],[side*.235,-.34,.095]],.027,'hair-face-frame');
 if(s.style==='bob')for(const side of[-1,1])sweep([[side*.25,.11,.05],[side*.31,-.10,.105],[side*.32,-.29,.079],[side*.24,-.40,.005]],.058,'hair-bob-cheek');
 if(s.style==='tied'){
  const tie=new T.Mesh(new T.TorusGeometry(.064,.016,10,36),outfitMaterial||mat);tie.position.set(0,-.12,-.315);group.add(tie);
  sweep([[0,-.10,-.32],[.06,-.32,-.45],[-.03,-.68,-.42],[.06,-.84,-.32]],.13,'hair-ponytail');
 }
 group.userData.animate=(time,walking)=>{const amount=walking?.009:.0025;moving.forEach((m,i)=>{m.rotation.z=Math.sin(time*(walking?2.7:.7)+i*.35)*amount*(s.long?1:.32);});};
 return group;
}
root.ParallelHair={build,hairPoint,capPoint,backPoint,styleOf};
})(globalThis);
