/* Shared furniture footprints and swept, sliding avatar collision. Virtual scene units. */
(function(root){
 'use strict';
 const BODY_RADIUS=.56;
 // Leave room for the outer edge of a tall avatar’s sleeve in a tucked pose.
 const WALK_RADIUS=.66, JOG_RADIUS=.84;
 const BED=Object.freeze({x:0,z:.2,width:1.90,depth:3.20,surface:.82,footZ:1.43,pillowZ:-.76});
 const ROOM=Object.freeze({standing:{x:-1.95,z:1.2},desk:{x:3.6,z:-2.65,seatTop:.52},bounds:{minX:-5.42,maxX:5.42,minZ:-4.42,maxZ:4.42}});
 function distanceToBox(p,o){const dx=p.x-o.x,dz=p.z-o.z,c=Math.cos(o.yaw||0),s=Math.sin(o.yaw||0),x=dx*c-dz*s,z=dx*s+dz*c,ex=Math.max(Math.abs(x)-o.width/2,0),ez=Math.max(Math.abs(z)-o.depth/2,0);return Math.sqrt(ex*ex+ez*ez);}
 function hits(p,o,r=BODY_RADIUS){return distanceToBox(p,o)<r-1e-9;}
 function clearance(p,obstacles,bounds){
  let space=bounds?Math.min(p.x-bounds.minX,bounds.maxX-p.x,p.z-bounds.minZ,bounds.maxZ-p.z):Infinity;
  for(const o of obstacles)space=Math.min(space,distanceToBox(p,o));
  return space;
 }
 function free(p,obstacles=[],radius=BODY_RADIUS,bounds){return Number.isFinite(p.x)&&Number.isFinite(p.z)&&(!bounds||p.x>=bounds.minX+radius&&p.x<=bounds.maxX-radius&&p.z>=bounds.minZ+radius&&p.z<=bounds.maxZ-radius)&&!obstacles.some(o=>hits(p,o,radius));}
 function clear(p,obstacles=[],radius=BODY_RADIUS,bounds){if(free(p,obstacles,radius,bounds))return {...p};for(let ring=1;ring<=100;ring++){const d=ring*.10;for(let i=0;i<32;i++){const angle=i/32*Math.PI*2,q={x:p.x+Math.sin(angle)*d,z:p.z+Math.cos(angle)*d};if(free(q,obstacles,radius,bounds))return q;}}return null;}
 function move(start,delta,obstacles=[],radius=BODY_RADIUS,bounds){let p=clear(start,obstacles,radius,bounds);if(!p)return {...start};const length=Math.hypot(delta.x,delta.z);if(!Number.isFinite(length))return p;const n=Math.max(1,Math.ceil(length/.06)),dx=delta.x/n,dz=delta.z/n;for(let i=0;i<n;i++){const both={x:p.x+dx,z:p.z+dz};if(free(both,obstacles,radius,bounds)){p=both;continue;}const x={x:p.x+dx,z:p.z},z={x:p.x,z:p.z+dz};if(Math.abs(dx)>Math.abs(dz)){if(free(x,obstacles,radius,bounds))p=x;else if(free(z,obstacles,radius,bounds))p=z;}else{if(free(z,obstacles,radius,bounds))p=z;else if(free(x,obstacles,radius,bounds))p=x;}}return p;}
 // In shared workrooms the back row looks through the gaps between the
 // front pair. Leave a continuous aisle between their desks and chair backs.
 const rows=new Set(['library','classroom','workshop','kitchen','studio','music-room',
   'cafe','dance-studio','yoga-studio','karaoke','party','shops']);
 function activitySlot(i,count,environment,motion){
  if(count>=4&&count<=5&&rows.has(environment)&&motion!=='piano'){
   const front=i<2,step=['guitar','paint'].includes(motion)?2.16:1.96;
   // Two groups of two have a half-step offset as well.
   const column=count===4?[-.75,.25,-.25,.75][i]:[-.5,.5,-1,0,1][i];
   return {x:column*step,z:front?1.91:-.72};
  }
  const gap=['library','classroom','workshop','cafe','dance-studio','yoga-studio'].includes(environment)?1.32:1.26;
  return {x:(i-(count-1)/2)*gap,z:1.2};
 }
 // The paths are 3.15 units wide. Keep shoes on the paving and leave
 // swing space between rows, even at the turn of a jogging cycle.
 function pathSlot(index,count){
  const single=index===count-1 && count%2===1;
  return {x:single?0:index%2?.7:-.7,z:1.2-1.44*Math.floor(index/2)};
 }
 function groupStep(actors,delta,obstacles,bounds,radius=WALK_RADIUS){
  const length=Math.hypot(delta.x,delta.z);
  if(!Number.isFinite(length)||!length)return {x:0,z:0};
  const scale=Math.min(1,.035/length),x=delta.x*scale,z=delta.z*scale;
  const safe=(dx,dz)=>actors.every(({actor:{position:p}})=>
    free({x:p.x+dx,z:p.z+dz},obstacles,radius,bounds));
  if(safe(x,z))return {x,z};
  if(z&&safe(0,z))return {x:0,z};
  return {x:x&&safe(x,0)?x:0,z:0};
 }
 root.ParallelSceneLayout={BODY_RADIUS,WALK_RADIUS,JOG_RADIUS,clearance,BED,ROOM,hits,free,clear,move,activitySlot,pathSlot,groupStep};
})(globalThis);
