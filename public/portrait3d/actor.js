// The fitted and default characters share the same 17-joint bind pose.
// All gesture directions are actor-local, even after a turn or a manual move.
import * as T from '../vendor/three-r180.js';

const V = T.Vector3, Q = T.Quaternion;
const Z = new V(0, 0, 1);
const sides = ['Right', 'Left']; // the props use index 0 for the hand at negative X
const sceneScale = 1.55;
const ease = (x, a = 0, b = 1) => T.MathUtils.smoothstep(x, a, b);
const clamp = T.MathUtils.clamp;
const gestures = new Set(['wave', 'nod', 'dance', 'cheer', 'talk']);
const bothBusy = new Set(['photo','browse','tidy','guitar','paint','cook','bake','pottery']);
const rightBusy = new Set(['write','puzzle','sing','basketball']);
const freeMotion = new Set(['idle','walk','travel','social','talk']);
const tau = 2*Math.PI;
const follow = (value,target,dt,rate) => value+(target-value)*(1-Math.exp(-dt*rate));

// Open the mouth along the signed lip seam measured from this exact atlas.
// Use the bind position to gate the shader to the front facial patch. Ink and
// emissive colour share the same displaced UV and the same recessed lining.
function surfaceMotion({mesh, face, bones}) {
  if (!face || ![face.lipY, face.lipCurve, face.half].every(Number.isFinite) || face.half <= 0) return;
  const material = mesh.material;
  const eyes = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const seam = new T.Vector4(face.lipY, face.lipCurve, face.half, 0);
  const right = mesh.skeleton.bones.indexOf(bones.RightHand);
  const wrist = new V().setFromMatrixPosition(mesh.skeleton.boneInverses[right].clone().invert());
  const palm = new T.Vector4(wrist.x,wrist.y,wrist.z,0);
  // The atlas carries baked colour. Leave enough of it in the ambient term
  // to retain skin tones, but let the scene's soft key describe the cheeks.
  material.emissiveIntensity = .88;
  material.color.multiplyScalar(1.62);
  material.roughness = .9;
  material.customProgramCacheKey = () => key + '-speech-wave-2';
  material.onBeforeCompile = function(shader, renderer) {
    eyes.call(this, shader, renderer);
    shader.uniforms.lipSeam = { value: seam };
    shader.uniforms.palmOrigin = {value:palm};
    shader.uniforms.palmAxis = {value:indexSide};
    shader.uniforms.fingers = {value:down};
    // The hand has one joint. Uncurl and fan the finger tips slightly while
    // waving, leaving the wrist and palm locked to the animated skeleton.
    shader.vertexShader = `
      varying vec2 lipPosition;
      uniform vec4 palmOrigin;
      uniform vec3 palmAxis, fingers;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      lipPosition = position.xz;
      if (palmOrigin.w > 0. && abs(skinIndex.x - ${right}.0) < .5) {
        vec3 offset = position - palmOrigin.xyz;
        float depth = dot(offset,fingers);
        float radial = dot(offset,palmAxis);
        float spread = smoothstep(.052,.122,depth) * palmOrigin.w;
        transformed += spread * (palmAxis * (.57*radial) - cross(palmAxis,fingers) * .006);
      }`);
    shader.fragmentShader = 'uniform vec4 lipSeam; varying vec2 lipPosition;\n' +
      shader.fragmentShader.replace('vec4 portraitInk = texture2D(map,portraitUV);', `
        float lx = lipPosition.x / lipSeam.z;
        float ly = vMapUv.y * 1024. - lipSeam.x - lipSeam.y * min(1., lx * lx);
        float gap = 0.;
        // Only displace the painted corners, measured from this person's
        // curved lip seam. Leave the centre and the resting smile intact.
        if (lipPosition.y > .035 && abs(lx) < 1.4 && abs(ly) < 43.) {
          float cornerLift = 7. * (eyeSmile-.25) * smoothstep(.2, .89, abs(lx))
            * (1.-smoothstep(.95,1.4,abs(lx))) * (1.-smoothstep(9.,43.,abs(ly)));
          ly += cornerLift;
          portraitUV.y += cornerLift / 1024.;
        }
        if (lipSeam.w > .001 && lipPosition.y > .035 && abs(lx) < 1. && abs(ly) < 74.) {
          gap = 29. * lipSeam.w * (1. - smoothstep(.12, 1., abs(lx)));
          float lift = clamp(ly, -.24 * gap, .76 * gap);
          portraitUV.y -= lift * (1. - smoothstep(26.,74.,abs(ly))) / 1024.;
        }
        vec4 portraitInk = texture2D(map,portraitUV);
        if (gap > .2) {
          float depth = ly + .24 * gap;
          float cover = smoothstep(-1.,1.,min(depth,gap-depth));
          vec3 lining = mix(vec3(.110,.025,.031),vec3(.39,.084,.092),smoothstep(.5,.88,depth/gap));
          float teeth = smoothstep(9.,20.,gap) * (1.-smoothstep(.13,.24,depth/gap));
          lining = mix(lining, vec3(.82,.67,.52), teeth * (1.-smoothstep(.35,.75,abs(lx))));
          portraitInk.rgb = mix(portraitInk.rgb, lining, cover);
        }`).replace('#include <roughnessmap_fragment>', `
          #include <roughnessmap_fragment>
          // Catch the existing studio reflection on the eyes. Follow the
          // eyelids as they move so closed eyes stay matte.
          vec2 cornea = vec2((abs(portraitUV.x-.5)/eyeChart.w-.5)/.18, fromY/.12);
          float wet = (1.-smoothstep(.54,1.,length(cornea))) * (1.-blink) * eyeGate;
          roughnessFactor = mix(roughnessFactor,.36,wet);
        `);
  };
  material.needsUpdate = true;
  return {seam,palm};
}

// The skirt is attached to the pelvis, not either thigh. Lay its front over
// both knees when seated and let each side follow the nearer leg during a step.
function skirtDrape(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal;
  const first = geometry.userData.skirtStart;
  if (!Number.isInteger(first) || first < 0) return;
  const base = p.array.slice(), seated = base.slice();
  const depth = .312;
  for (let i = first; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const u = clamp((.799 - y) / depth, 0, 1);
    const rx = .155 + .053*u, rz = .106 + .028*u;
    const a = Math.atan2(x/rx, (z+.003)/rz), s = Math.sin(a), c = Math.cos(a);
    const pleat = clamp((Math.hypot(x/rx, (z+.003)/rz)-1)*rz, -.009,.009);
    const rise = ease(u,0,.36), back = ease(u,.09,1), hem = ease(u,.73,1);
    const flat = Math.sign(c) * Math.pow(Math.max(0,1-Math.abs(s)**4.3),1/4.3);
    const front = ease(flat,-.05,.78);
    const inset = .012*clamp(-s*n.getX(i)-c*n.getZ(i),0,1)*rise;
    const dx = s*(.166 + .044*rise + .019*u + pleat - inset);
    const dy = Math.max(.650, .799 + (-.057 + .114*Math.max(0,flat) + .086*Math.min(0,flat))*rise
      + (pleat-inset)*flat - .003*hem - .111*ease(u,.77,1)*Math.max(0,flat));
    const dz = (1-back)*Math.min(c,0)*.11 + .232*(back+(u-back)*ease(.5+.5*c)) +
      front*(.121+.086*ease(u,0,.79)) + .55*pleat*hem - inset*front*ease(u,.55,.84);
    const blend = ease(u,0,.135);
    seated[3*i] = x + (dx-x)*blend;
    seated[3*i+1] = y + (dy-y)*blend;
    seated[3*i+2] = z + (dz-z)*blend;
  }
  let prior = 'standing',priorRight,priorLeft;
  return (pose, right, left) => {
    if (pose === prior && right === priorRight && left === priorLeft) return;
    prior = pose;
    priorRight = right;
    priorLeft = left;
    if (pose === 'walk') {
      for (let i = first; i < p.count; i++) {
        const x = base[3*i], y = base[3*i+1], z = base[3*i+2];
        const u = clamp((.799-y)/depth,0,1);
        const swing = (right+(left-right)*ease(.5+x/.195))*u*ease(u,.06,.35)*depth;
        const travel = swing*(.61+.39*ease(.5+(swing<0?-z:z)/.22));
        p.setXYZ(i, x*(1+.068*u), y+.13*Math.abs(travel), z*(1+.18*ease(u,.065,.345))+travel);
      }
    } else p.array.set(pose === 'sit' ? seated : base);
    p.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

const down = new V(-.11,-1,.10).normalize();
const palmNormal = new V(.47,0,.88).cross(down).normalize();
const indexSide = down.clone().cross(palmNormal).normalize();
const handFrame = new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(indexSide,down,palmNormal)).invert();

// During stance the foot travels backwards in actor space at walking speed.
// Solve the actual thigh and shin lengths for a level shoe, then roll the
// toe slightly in the air. Opposite feet are half a cycle apart.
function strideLeg(rig,i,cycle,reach,dip,weight) {
  const phase=(cycle+i*.5)%1;
  const swing=Math.max(0,phase*2-1);
  const forward=reach*(phase<.5?1-phase*4:2*ease(swing)-1);
  const lift=Math.sin(Math.PI*swing)**2*weight;
  const drop=-rig.knees[i].position.y-rig.feet[i].position.y-dip-.069*lift;
  solveLeg(rig,i,forward,drop,lift*(.11+.25*Math.cos(Math.PI*swing)));
}

function solveLeg(rig,i,forward,drop,roll) {
  const knee=rig.knees[i].position,foot=rig.feet[i].position;
  const a=Math.hypot(knee.y,knee.z),b=Math.hypot(foot.y,foot.z);
  const flex=Math.acos(clamp((drop*drop+forward*forward-a*a-b*b)/(2*a*b),-1,1));
  const thigh=Math.atan2(forward,drop)+Math.atan2(b*Math.sin(flex),a+b*Math.cos(flex));
  const upper=Math.atan2(knee.z,-knee.y)-thigh;
  const lower=Math.atan2(foot.z,-foot.y)-thigh+flex;
  rig.legs[i].rotation.set(upper,0,0);
  rig.knees[i].rotation.set(lower-upper,0,0);
  rig.feet[i].rotation.set(-lower+roll,0,0);
}

export function createActor(world, options, x, z, instance) {
  const group = new T.Group();
  group.position.set(x,0,z);
  const rig = group.userData;
  let model, b, scale, hip0, motion, drape, skirt, closed = false;
  let wardrobe = options.wardrobe || {};
  const grips = [new T.Group(), new T.Group()];
  const faceCentre = new T.Group();
  const seed = globalThis.ParallelExpression?.seed([options.name,x,z].join('|')) ?? .31;
  const angle = seed * Math.PI * 2;
  let lastTime, blend = 0, active, start = null;
  let speed=0,cycle=seed<.5 ? .25 : .75,previousX=x,previousZ=z;
  let headTurn=0,eyesTurn=0;
  const inv = new Q(), aim = new Q(), temp = new Q(), orientation = new Q();
  const direction = new V(), local = new V(), pivot = new V(), pole = new V(), side = new V();
  const frame = new T.Matrix4();
  const hand = new V(), normal = new V();

  // The three shoe styles have different toe and heel profiles. Cache each
  // sole in ankle space so turning and raising a foot move its contact patch.
  const soles=[[],[]], solePoint=new V();
  function readSoles() {
    soles[0].length=soles[1].length=0;
    for(const part of model.mesh.parent.children){
      if(!part.visible||!/^wear-(sneakers|boots|flats)$/.test(part.name))continue;
      const {position:p,skinIndex}=part.geometry.attributes;
      const {bones,boneInverses}=part.skeleton;
      for(let j=0;j<p.count;j++){
        if(p.getY(j)>.05)continue; // include the wider bevel around the sole
        const index=skinIndex.getX(j),side=rig.feet.indexOf(bones[index]);
        if(side>=0)soles[side].push(new V().fromBufferAttribute(p,j).applyMatrix4(boneInverses[index]));
      }
    }
  }
  function support(i) {
    const foot=rig.feet[i];
    foot.updateWorldMatrix(true,false);
    let lift=-Infinity,lowest=Infinity;
    for(const point of soles[i]){
      solePoint.copy(point).applyMatrix4(foot.matrixWorld);
      lowest=Math.min(lowest,solePoint.y);
      lift=Math.max(lift,rig.floorAt(solePoint.x,solePoint.z)-solePoint.y);
    }
    return lift===-Infinity?rig.floorAt(group.position.x,group.position.z):lowest+lift;
  }
  function plantFeet() {
    const right=support(0),left=support(1);
    rig.baseY=group.position.y=Math.min(right,left);
    if(Math.abs(right-left)<.00001)return;
    // At a rug edge only the higher leg needs to bend. Preserve the stride,
    // the shoe angle and both segment lengths while lifting that ankle.
    const i=right>left?0:1,leg=rig.legs[i],knee=rig.knees[i],foot=rig.feet[i];
    const roll=leg.rotation.x+knee.rotation.x+foot.rotation.x;
    foot.getWorldPosition(solePoint);
    group.worldToLocal(solePoint).divideScalar(scale).sub(b.Hips.position).sub(leg.position);
    solveLeg(rig,i,solePoint.z,-solePoint.y-Math.abs(right-left)/scale,roll);
    return true;
  }
  function placeFeet(striding=false) {
    if(rig.seated||rig.lying)return;
    if(!striding){
      b.Hips.position.copy(hip0);
      for(let i=0;i<2;i++){
        rig.legs[i].quaternion.identity();
        rig.knees[i].quaternion.identity();
        rig.feet[i].quaternion.identity();
      }
    }
    const uneven=rig.floorAt&&plantFeet();
    if(!skirt?.visible)return;
    if(striding||uneven)drape?.('walk',-Math.sin(rig.legs[0].rotation.x),-Math.sin(rig.legs[1].rotation.x));
    else drape?.('standing');
  }

  function dimensions() {
    const ratio = wardrobe.proportion === 'petite' ? .88 : wardrobe.proportion === 'tall' ? 1.08 : 1;
    scale = sceneScale * ratio;
    rig.bodyRatio = ratio;
    model.scene.scale.setScalar(scale);
    b.Head.scale.setScalar(1/ratio);
    faceCentre.position.set(0,.155,.01);
    for (const grip of grips) grip.scale.setScalar(1/sceneScale);
    rig.headY = 1.273*scale + .155*sceneScale;
    rig.height = 1.273*scale + .327*sceneScale;
    rig.shoulder = 1.131*scale;
    rig.hip = (hip0.y + b.RightUpperLeg.position.y) * scale;
    readSoles();
    const garment = model.scene.getObjectByName('wear-skirt');
    if (garment && garment !== skirt) {
      skirt = garment;
      drape = skirtDrape(garment.geometry);
    }
  }

  function attach(next) {
    model = next;
    b = model.bones;
    group.add(model.scene);
    hip0 = b.Hips.position.clone();
    b.Head.add(faceCentre);
    const pair = suffix => sides.map(s=>b[s+suffix]);
    const wrists = pair('Hand');
    wrists.forEach((wrist,i)=>{
      grips[i].position.set(i?.004:-.004,-.043,.005);
      wrist.add(grips[i]);
    });
    Object.assign(rig, {
      head: faceCentre, body:b.Chest, torso:b.Spine, arms:pair('UpperArm'),
      elbows:pair('LowerArm'), hands:grips, wrists, legs:pair('UpperLeg'),
      knees:pair('LowerLeg'), feet:pair('Foot')
    });
    motion = surfaceMotion(model);
    drape = skirt = null;
    dimensions();
  }

  // Solve in the unscaled parent frame to retain both segment lengths.
  const wristOffset = new V(), wristFrame = new Q();
  function reach(i, target, worldQuaternion, elbowPole) {
    const arm = rig.arms[i], elbow = rig.elbows[i], wrist = rig.wrists[i];
    arm.parent.updateWorldMatrix(true,false);
    local.fromArray(target);
    // A fixed palm orientation makes the wrist (not the centre of the
    // palm) the IK endpoint. Its offset scales with the body, not the tool.
    hand.copy(wrist.position);
    if (worldQuaternion) {
      wristFrame.copy(worldQuaternion).normalize();
      local.sub(wristOffset.copy(grips[i].position).multiplyScalar(scale).applyQuaternion(wristFrame));
    } else hand.add(grips[i].position);
    arm.parent.worldToLocal(local).sub(arm.position);
    const l1 = elbow.position.length();
    const l2 = hand.length();
    const d = clamp(local.length(), Math.abs(l1-l2)+.0001, l1+l2-.0001);
    if (local.lengthSq() < 1e-10) local.set(0,-1,0);
    local.normalize();
    if (elbowPole) pole.copy(elbowPole);
    else pole.set(i?1:-1,-.55,-.18);
    pole.addScaledVector(local,-pole.dot(local));
    if (pole.lengthSq()<1e-10) {
      pole.set(0,Math.abs(local.y)<.9?1:0,Math.abs(local.y)<.9?0:1);
      pole.addScaledVector(local,-pole.dot(local));
    }
    pole.normalize();
    const along = (l1*l1-l2*l2+d*d)/(2*d);
    pivot.copy(local).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
    direction.copy(elbow.position).normalize();
    arm.quaternion.setFromUnitVectors(direction,side.copy(pivot).normalize());
    local.multiplyScalar(d).sub(pivot).normalize().applyQuaternion(inv.copy(arm.quaternion).invert());
    elbow.quaternion.setFromUnitVectors(hand.normalize(),local);
    if (worldQuaternion) wrist.quaternion.copy(elbow.getWorldQuaternion(inv)).invert().multiply(wristFrame);
    else wrist.quaternion.identity();
  }

  // Pose corrections live on this actor's private geometry. Keep only the
  // changed bind coordinates so switching back to standing is lossless.
  const displaced = new Map();
  function restoreCloth() {
    for (const [p, changes] of displaced) {
      for (let j=0; j<changes.length; j+=2) p.array[changes[j]]=changes[j+1];
      p.needsUpdate = true;
    }
    displaced.clear();
  }
  function drapeOnSupport(bed) {
    restoreCloth();
    group.updateMatrixWorld(true);
    const point = new V(), matrix = new T.Matrix4(), inverse = group.matrixWorld.clone().invert();
    model.scene.traverseVisible(part=>{
      const seatedCloth=!bed && /^wear-(trousers|shorts|skirt)$/.test(part.name);
      if (!part.isSkinnedMesh || (!bed && part !== model.mesh && !seatedCloth)) return;
      const {position:p,skinIndex,skinWeight} = part.geometry.attributes;
      const seen = new Uint8Array(p.count), changes = [];
      const {bones,boneInverses} = part.skeleton;
      // A reclining actor's local Z points up. Account for skin-weighted
      // rotations when pressing clothing and the back of the hair onto a bed.
      const up = bed && bones.map((bone,i)=>
        matrix.multiplyMatrices(bone.matrixWorld,boneInverses[i]).elements[9]);
      // A shorter leg slopes down towards the front edge of the cushion.
      // Only compress the fabric in contact with it. Transform the vertical
      // correction back into bind space using the blended bone orientations.
      const vertical = seatedCloth && bones.map((bone,i)=>{
        const m=matrix.multiplyMatrices(bone.matrixWorld,boneInverses[i]).elements;
        return new V(m[1],m[5],m[9]);
      });
      const gradient = new V();
      for (const index of part.geometry.index.array) {
        if (seen[index]) continue;
        seen[index] = 1;
        if (!seatedCloth && p.getZ(index)>-.018) continue;
        part.getVertexPosition(index,point).applyMatrix4(part.matrixWorld);
        if (seatedCloth) {
          const lift=rig.seatTop-point.y;
          if (lift<=0 || lift>.064) continue;
          point.applyMatrix4(inverse);
          const contact=1-ease(Math.abs(point.z),.26,.313);
          if (!contact) continue;
          gradient.set(0,0,0);
          for (let j=0;j<4;j++)
            gradient.addScaledVector(vertical[skinIndex.getComponent(index,j)],skinWeight.getComponent(index,j));
          gradient.multiplyScalar(lift*contact/Math.max(.25,gradient.lengthSq()));
          for (let j=0;j<3;j++){
            const offset=3*index+j;
            changes.push(offset,p.array[offset]);
            p.array[offset]+=gradient.getComponent(j);
          }
          continue;
        }
        let dz;
        if (bed) {
          const d = ((point.x-group.position.x)/.54)**2 + ((point.z-bed.pillowZ)/.274)**2;
          const y = bed.surface + (d<1 ? .015+.076*Math.sqrt(1-d) : 0);
          if (point.y>=y+.009) continue;
          let gain=0;
          for(let j=0;j<4;j++)
            gain += up[skinIndex.getComponent(index,j)] * skinWeight.getComponent(index,j);
          dz = Math.max(0,y+.005-point.y)/Math.max(.4,gain);
        } else {
          point.applyMatrix4(inverse);
          // A loose tail should fall over the back of the chair.
          const blend = ease(1.43-point.y-rig.baseY,0,.195)*ease(-point.z,.015,.076);
          dz = Math.min(0,-.424 - point.z) * blend / Math.min(scale,sceneScale);
        }
        if (Math.abs(dz) < .00001) continue;
        changes.push(3*index+2,p.getZ(index));
        p.setZ(index,p.getZ(index)+dz);
      }
      if (changes.length) { p.needsUpdate=true; displaced.set(p,changes); }
    });
  }

  function reset() {
    restoreCloth();
    if (rig.seated||rig.lying) speed=0;
    for (const bone of Object.values(b)) bone.quaternion.identity();
    b.Hips.position.copy(hip0);
    model.scene.quaternion.identity();
    faceCentre.quaternion.identity();
    rig.seated = rig.lying = false;
    rig.baseY = group.position.y = 0;
    group.rotation.x = group.rotation.z = 0;
    drape?.('standing');
  }

  function sit(seatTop=.52) {
    reset();
    rig.seated = true;
    rig.seatTop = seatTop;
    const hip = seatTop + .091*scale;
    rig.baseY = group.position.y = hip - rig.hip;
    // The bind knees sit slightly forward of the hip. Account for that
    // offset so both soles remain flush for short and tall avatars.
    const knee = b.RightLowerLeg.position;
    const angleAt = floor => Math.acos(clamp((-knee.y+(rig.baseY-floor)/scale)/Math.hypot(knee.y,knee.z),-1,1))
      - Math.atan2(knee.z,-knee.y);
    const initial=angleAt(0);
    for (let i=0; i<2; i++) {
      // Locate the seated shoe first. It may land on a different rug from
      // the chair. Keep the pelvis on the cushion when adjusting the knee.
      rig.legs[i].rotation.x = -initial;
      rig.knees[i].rotation.x = initial;
      if(rig.floorAt){
        const theta=angleAt(support(i));
        rig.legs[i].rotation.x=-theta;
        rig.knees[i].rotation.x=theta;
      }
      rig.arms[i].rotation.set(-.87,0,i?-.28:.28);
      rig.elbows[i].rotation.set(-1,0,i?-.35:.35);
    }
    drape?.('sit');
    drapeOnSupport();
  }

  function lie(bed={surface:.82, footZ:1.43}) {
    reset();
    rig.lying = true;
    active = null;
    rig.bed = bed;
    group.rotation.set(-Math.PI/2,0,0);
    group.position.set(bed.x||0,bed.surface+.106*scale,bed.footZ);
    b.Spine.rotation.x=.118;
    b.Chest.rotation.x=.083;
    b.Neck.rotation.x=.054;
    rig.legs.forEach(leg=>leg.rotation.x=-.091);
    rig.knees.forEach(knee=>knee.rotation.x=.266);
    rig.feet.forEach(foot=>foot.rotation.x=-.175);
    rig.arms.forEach((arm,i)=>arm.rotation.z=i?-.21:.21);
    rig.elbows.forEach(elbow=>elbow.rotation.x=-.09);
    group.updateMatrixWorld(true);
    const pillowZ = faceCentre.getWorldPosition(local).z;
    rig.support = {...bed,pillowZ};
    drapeOnSupport(rig.support);
    rig.baseY = group.position.y;
    model.eyes.update({blink:1});
  }

  function dress(w) {
    restoreCloth();
    wardrobe = w || {};
    model.clothes.dress(wardrobe);
    dimensions();
    if (rig.seated) sit(rig.seatTop);
    if (rig.lying) lie(rig.bed);
  }

  function replace(next) {
    if (closed) { next.dispose(); return; }
    if (model === next) return;
    restoreCloth();
    const previous = model;
    const oldBones = b;
    attach(next);
    model.clothes.dress(wardrobe);
    dimensions();
    for (const name of Object.keys(b)) b[name].quaternion.copy(oldBones[name].quaternion);
    b.Hips.position.copy(oldBones.Hips.position);
    model.scene.quaternion.copy(previous.scene.quaternion);
    if (rig.lying) lie(rig.bed);
    if (rig.seated) { drape?.('sit'); drapeOnSupport(); }
    previous.scene.removeFromParent();
    previous.dispose();
  }

  // Rotate the raised arm continuously through vertical instead of taking
  // the shortest arc, which flips the wrist at the top of a wave.
  function swing(upper,child,theta,forward,weight) {
    direction.copy(child.position).normalize();
    aim.setFromAxisAngle(Z,Math.atan2(-direction.x,-direction.y)-theta);
    direction.applyQuaternion(aim);
    local.set(-Math.sin(theta),-Math.cos(theta),forward).normalize();
    aim.premultiply(temp.setFromUnitVectors(direction,local));
    upper.parent.getWorldQuaternion(inv).invert();
    aim.premultiply(inv.multiply(orientation));
    upper.quaternion.slerp(aim,weight);
  }

  function play(name) {
    if (!gestures.has(name) || closed || rig.lying) return false;
    const occupied=bothBusy.has(rig.activityMotion);
    active = occupied && ['wave','cheer'].includes(name) ? 'nod' : name;
    start = null;
    return true;
  }

  function stroll(dt,walking,free) {
    const distance=Math.hypot(group.position.x-previousX,group.position.z-previousZ);
    previousX=group.position.x;previousZ=group.position.z;
    // Ignore teleports and changes of scene origin. A blocked walker should
    // come to rest even if a key is held down.
    const pace=walking&&dt>0&&distance<.42?Math.min(2.35,distance/dt):0;
    speed=free?follow(speed,pace,dt,pace>speed?11:15):0;
    if (speed<.008) { speed=0;return false; }
    const cadence=1.09+.66*speed;
    cycle=(cycle+dt*.5*cadence)%1;
    const reach=Math.min(.265,.5*speed/(cadence*scale));
    const step=Math.cos(tau*cycle),weight=ease(speed,0,.82);
    const length=-rig.knees[0].position.y-rig.feet[0].position.y;
    const dip=(length-Math.sqrt(length*length-reach*reach))*(.32+.68*step*step)+.004*weight;
    b.Hips.position.y-=dip;
    b.Spine.rotation.y=.063*step*weight;
    b.Spine.rotation.x+=.036*weight;
    b.Spine.rotation.z=.034*Math.sin(tau*cycle)*weight;
    b.Head.rotation.x-=.031*weight;
    b.Head.rotation.y-=.043*step*weight;
    b.Head.rotation.z-=.66*b.Spine.rotation.z;
    for (let i=0;i<2;i++){
      strideLeg(rig,i,cycle,reach,dip,weight);
      const sign=i?1:-1;
      // The shoulder follows the opposite leg. Wrists lag the shoulders.
      const swing=-sign*Math.cos(tau*cycle-.21);
      rig.arms[i].rotation.x+=swing*reach*1.22;
      rig.elbows[i].rotation.x+=weight*(-.22+.084*swing);
      rig.wrists[i].rotation.x=.054*sign*weight*Math.cos(tau*cycle-.54);
    }
    return true;
  }

  const lifted=new V(),rest=new V(),wavePole=new V(),waveWrist=new Q(),waveTarget=[];
  const wideArm=new Q(),wideElbow=new Q(),wideWrist=new Q(),palmAim=new Q();
  // Keep the original sweeping wave in open space. Near a wall or another
  // walker the elbow folds behind the arm and the palm rises beside the face.
  function tuck(i,room,w,rock,forward) {
    const sign=i?1:-1,arm=rig.arms[i],elbow=rig.elbows[i],wrist=rig.wrists[i];
    wideArm.copy(arm.quaternion);
    wideElbow.copy(elbow.quaternion);
    wideWrist.copy(wrist.quaternion);
    if(i)palmAim.set(palmAim.x,-palmAim.y,-palmAim.z,palmAim.w);
    lifted.set(sign*(.36+.025*rock),2.072,.205).multiplyScalar(rig.bodyRatio);
    lifted.applyQuaternion(orientation).add(group.position);
    rest.lerp(lifted,w);
    rest.y+=.114*forward;
    waveWrist.slerp(aim.copy(palmAim).premultiply(orientation),ease(w,.18,1));
    reach(i,rest.toArray(waveTarget),waveWrist,wavePole.set(sign*.5,-.2,-1));
    arm.quaternion.slerp(wideArm,room);
    elbow.quaternion.slerp(wideElbow,room);
    wrist.quaternion.slerp(wideWrist,room);
  }
  function gesture(time) {
    if (closed || rig.lying) return;
    // Props add their own head accents after the base pose. Keep the gaze
    // anchor independent and leave each planted shoe at its solved angle.
    b.Head.quaternion.multiply(faceCentre.quaternion);
    faceCentre.quaternion.identity();
    if (!active) return;
    start ??= time;
    const t = time - start;
    if (t >= 2.25) { active=null; return; }
    const w = ease(t,0,.44)*(1-ease(t,1.74,2.25));
    if(!w||!['wave','cheer','dance'].includes(active))return;
    const room=rig.closeGroup?0:rig.gestureClearance?ease(rig.gestureClearance(),.88,1.34):1;
    if (active === 'wave' || active === 'cheer') {
      const beat = ease(t,.37,.65)*(1-ease(t,1.43,1.79));
      const phase = 10.1*(t-.5);
      const rock = beat*Math.cos(phase);
      const elbow = 3.08+.185*rock;
      const lift = active === 'cheer' ? 2.40 : 1.65;
      group.getWorldQuaternion(orientation);
      const forward = Math.sin(Math.PI*w);
      const tilt = elbow - Math.PI + .32*beat*Math.cos(phase-.49)+.068;
      hand.set(Math.sin(tilt),Math.cos(tilt),.065+.093*rock).normalize();
      normal.set(.14+.085*rock,.044,1);
      side.crossVectors(hand,normal).normalize();
      normal.crossVectors(side,hand);
      aim.setFromRotationMatrix(frame.makeBasis(side,hand,normal)).multiply(handFrame);
      if(rig.seated || rightBusy.has(rig.activityMotion) || rig.tools?.length){
        // Lift out of the working pose before rotating the palm. Interpolating
        // joint angles directly can sweep fingers through keys, cups and books.
        const i=rightBusy.has(rig.activityMotion)?1:0,sign=i?1:-1;
        if(i)aim.set(aim.x,-aim.y,-aim.z,aim.w);
        const ratio=rig.bodyRatio;
        rig.hands[i].getWorldPosition(rest);
        lifted.set(sign*(.407+.042*rock),2.072,.194).multiplyScalar(ratio);
        lifted.applyQuaternion(orientation).add(group.position);
        rest.lerp(lifted,w);
        rest.y+=.114*forward;
        waveWrist.copy(rig.wrists[i].getWorldQuaternion(inv)).slerp(aim.premultiply(orientation),ease(w,.18,1));
        if(rig.seated){
          // Start with the elbow already solved for the desk. Switching to
          // the wave's bend too soon drops the cuff through the keyboard.
          wavePole.copy(rig.elbows[i].position).applyQuaternion(rig.arms[i].quaternion).normalize();
          wavePole.lerp(lifted.set(sign,-.55,-.18),ease(w,0,.38));
        }
        reach(i,rest.toArray(waveTarget),waveWrist,rig.seated?wavePole:undefined);
        return;
      }
      if(room<1){
        rig.hands[0].getWorldPosition(rest);
        rig.wrists[0].getWorldQuaternion(waveWrist);
      }
      palmAim.copy(aim);
      swing(b.RightUpperArm,b.RightLowerArm,lift,.38+.74*forward,w);
      swing(b.RightLowerArm,b.RightHand,elbow,.32+1.23*forward+.045*rock,w);
      aim.copy(palmAim).premultiply(b.RightLowerArm.getWorldQuaternion(inv).invert().multiply(orientation));
      b.RightHand.quaternion.slerp(aim,w);
      if(room<1)tuck(0,room,w,rock,forward);
      if (active === 'cheer') {
        if(room<1){
          rig.hands[1].getWorldPosition(rest);
          rig.wrists[1].getWorldQuaternion(waveWrist);
        }
        wideArm.copy(b.LeftUpperArm.quaternion);
        wideElbow.copy(b.LeftLowerArm.quaternion);
        b.LeftUpperArm.rotation.set(-.32,0,1.90);
        b.LeftLowerArm.rotation.set(-.35,0,.46);
        b.LeftUpperArm.quaternion.slerp(wideArm,1-w);
        b.LeftLowerArm.quaternion.slerp(wideElbow,1-w);
        if(room<1)tuck(1,room,w,-rock,forward);
      }
    }
    if (active === 'dance' && !rig.seated && !rig.tools?.length && !rig.closeGroup && !rightBusy.has(rig.activityMotion)) {
      for (let i=0;i<2;i++) {
        const beat=Math.sin(6.6*t+i);
        // Blend from the current stride, including the last steps as the
        // gesture ends. Resetting the arm angles to zero snaps the cuffs.
        const side=i?1:-1;
        wideArm.copy(rig.arms[i].quaternion);
        wideElbow.copy(rig.elbows[i].quaternion);
        rig.arms[i].rotation.set(-.21+(.07+.09*beat)*(1-room),0,side*room*(.79+.37*beat));
        rig.elbows[i].rotation.set(-.19-.66*room,0,side*.48*room);
        rig.arms[i].quaternion.slerp(wideArm,1-w);
        rig.elbows[i].quaternion.slerp(wideElbow,1-w);
      }
    }
  }

  function animate(time,walking,kind,deferGestures=false) {
    if (closed) return;
    const dt = lastTime == null ? .016 : clamp(time-lastTime,0,.05);
    lastTime = time;
    const sleeping = rig.lying || kind === 'sleep';
    const free=!sleeping&&!rig.seated&&!rig.tools?.length&&freeMotion.has(rig.activityMotion||'idle');
    const speaking = !sleeping && (rig.talking || active === 'talk');
    blend = follow(blend,speaking?1:0,dt,9);
    const e = globalThis.ParallelExpression?.sample(time,seed,blend,sleeping?'sleep':kind);
    const t = active ? time-(start ?? time) : 0;
    const w = ease(t,0,.42)*(1-ease(t,1.76,2.25));
    // A brief side glance, a fixation, then a return. Eyes move first and
    // the neck catches up. Keep the working gaze on instruments and books.
    const beat=(time+seed*8.2)%(9.8+seed*2.8);
    const glance=free?(ease(beat,1.38,1.49)-ease(beat,2.37,2.53)
      -.78*(ease(beat,6.32,6.45)-ease(beat,6.92,7.08)))*(1-.75*blend)*(1-w):0;
    const gaze=rig.gaze||0;
    eyesTurn=follow(eyesTurn,gaze+.112*glance,dt,31);
    headTurn=follow(headTurn,gaze+.084*glance,dt,6.7);
    const accent=blend*ease(Math.sin(time*3.47+angle),.28,1);
    const greeting=(active==='wave'||active==='cheer')?w:0;
    const smile=sleeping?0:clamp(.25+.21*blend+.34*w+.074*accent+.064*Math.sin(time*1.3+angle),0,.92);
    model.eyes.update({
      blink:sleeping?1:1-(e?.blink??1),
      lookX:clamp((e?.gazeX||0)*61+3.6*(eyesTurn-headTurn)+.12*glance,-.69,.69),
      lookY:(e?.gazeY||0)*100+.10*glance,
      brow:(e?.browLift||0)*115+.18*w+.14*accent+.053*Math.sin(time*1.4+angle),
      surprise:.26*greeting*(1-ease(t,.48,1.08))+.074*accent,smile
    });
    if (motion) {
      const pulse = ease(Math.sin(time*20.3+angle+.84*Math.sin(time*4.7)),-.72,.95);
      const phrase = ease(Math.sin(time*2.8+angle),-.99,-.62);
      // Only the right hand has the finger-spread shader. If the left
      // hand is waving, keep the right hand wrapped around its tool.
      motion.palm.w = sleeping||rightBusy.has(rig.activityMotion)?0:greeting;
      motion.seam.w = sleeping?0:blend*phrase*(.05+pulse*(.44+.26*accent+.11*Math.sin(time*9)));
    }
    if (rig.lying) {
      group.position.y = rig.baseY + .0015*Math.sin(time*1.15);
      return;
    }
    faceCentre.quaternion.identity();
    b.Spine.rotation.set(.011*Math.sin(time*1.7),0,0);
    b.Chest.rotation.set(0,0,0);
    b.Head.rotation.set(e?.headNod||0,headTurn+.032*Math.sin(time*.39+angle),e?.headTilt||0);
    if (free) {
      const breath=Math.sin(time*(1.48+.13*seed)+angle);
      const shift=(.022*Math.sin(time*.9+angle)+.031*Math.sin(time*.47+angle*2))*(1-ease(speed,.05,.55));
      const turn=.038*Math.sin(time*.68+angle)*(.45+.55*blend);
      b.Spine.rotation.x=.013*breath;
      b.Spine.rotation.z=shift;
      b.Chest.rotation.set(.012*breath-.022*accent,turn,-.32*shift);
      b.Head.rotation.x+=.043*accent-.019*breath;
      b.Head.rotation.y-=.56*turn;
      b.Head.rotation.z+=.024*Math.sin(time*1.18+angle)-.63*shift;
    }
    if (rig.seated && ['study','class','journal'].includes(kind)) b.Head.rotation.x+=.085;
    if (active === 'nod') b.Head.rotation.x+=w*(.075+.105*Math.sin(t*7.2));
    if (active === 'dance') {
      b.Spine.rotation.z = .112*w*Math.sin(t*6.6);
      b.Head.rotation.z += .07*w*Math.sin(t*6.6-.6);
    }
    if (active === 'wave' || active === 'cheer') {
      b.Spine.rotation.z=-.038*w;
      b.Chest.rotation.y=.066*w;
      b.Head.rotation.z+=.098*w;
      b.Head.rotation.x+=.079*w*Math.sin(t*3.3);
    }
    b.Hips.position.copy(hip0);
    model.scene.quaternion.identity();
    rig.wrists.forEach(wrist=>wrist.quaternion.identity());
    // Athletic routines have their own timed steps and prop choreography.
    const athletic = walking && !rig.seated && !free;
    const phase = time*(rig.activityMotion==='jog'?7.5:5);
    let floor = Infinity;
    for (let i=0; i<2; i++) {
      const k = i?1:-1;
      if (athletic) {
        const s = Math.sin(phase)*k, swing = .34*s;
        const bend = .095+.43*Math.max(0,k*Math.cos(phase))**2;
        rig.legs[i].rotation.set(-swing-bend,0,0);
        rig.knees[i].rotation.set(2*bend,0,0);
        rig.feet[i].rotation.set(swing-bend,0,0);
        rig.arms[i].rotation.set(.32*s,0,0);
        rig.elbows[i].rotation.set(-.29+.08*s,0,0);
        // Plant the supporting foot while its partner clears the floor.
        const drop = rig.knees[i].position.y*(Math.cos(swing+bend)-1) + rig.knees[i].position.z*Math.sin(swing+bend)
          + rig.feet[i].position.y*(Math.cos(swing-bend)-1) + rig.feet[i].position.z*Math.sin(swing-bend);
        floor = Math.min(floor,drop);
      } else if (rig.seated) {
        const cinema = kind==='movie', meal = kind==='meal' && !i;
        rig.arms[i].rotation.set(cinema?-.26:-.87+.025*Math.sin(time*.86+i),0,k*(cinema?-.13:-.27));
        rig.elbows[i].rotation.set(cinema?-.76:-1-(meal?.22*Math.sin(time*1.3):0),0,-k*.34);
      } else {
        const emphasis = i ? (e?.gesture||0) : 0;
        if(free){
          const loose=Math.sin(time*1.49+angle+i*.73);
          rig.arms[i].rotation.set(.063+.022*loose-emphasis*.25,0,-k*(.051-.011*loose));
          rig.elbows[i].rotation.set(-.163-emphasis*.49+.029*loose,0,-k*.027*emphasis);
          rig.wrists[i].rotation.set(-.045*loose-emphasis*.09,k*.078*emphasis,0);
        }else{
          rig.arms[i].rotation.set(.018*Math.sin(time*.57+angle+i)-emphasis*.19,0,-k*.015);
          rig.elbows[i].rotation.set(-.042-emphasis*.34,0,0);
        }
      }
    }
    if (athletic) {
      b.Hips.position.y -= floor;
      b.Spine.rotation.y = -.054*Math.sin(phase);
    }
    placeFeet(stroll(dt,walking,free)||athletic);
    if (!deferGestures) gesture(time);
  }

  function dispose() {
    if (closed) return;
    closed = true;
    for (const grip of grips) group.add(grip);
    displaced.clear();
    model.scene.removeFromParent();
    model.dispose();
  }

  Object.assign(rig, { seated:false, lying:false, talking:false, gaze:0, baseY:0,
    stand:reset, sit, lie, reach, play, gesture, animate, placeFeet, replace, dress, dispose });
  attach(instance);
  world.add(group);
  return group;
}
