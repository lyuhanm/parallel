// A single fitted portrait. Only the generic wardrobe and renderer are
// loaded from the site. The caller owns the canvas and the in-memory GLB.
import * as T from '../vendor/three-r180.js';
import { GLTFLoader } from '../vendor/avatar-loader.js';
import { loadKit, wardrobeFor } from './wardrobe.js';
import { makeEyeMotion, restingExpression } from './eyes.js';

const modes = new Set(['face', 'full', 'upper', 'lower', 'shoes']);
function checkAbort(signal) {
  if (signal?.aborted) throw new DOMException('Portrait cancelled', 'AbortError');
}

function lightStage(scene, renderer) {
  scene.background = new T.Color('#f3f1e9');
  scene.add(new T.HemisphereLight(0xffffff, 0xd8d0c2, 2.1));
  const sun = new T.DirectionalLight(0xffffff, 1.35);
  sun.position.set(1.2, 2.6, 2.4);
  sun.castShadow = true;
  const shadow = sun.shadow;
  shadow.mapSize.set(1024, 1024);
  Object.assign(shadow.camera, { left: -1.5, right: 1.5, top: 2, bottom: -1.55 });
  shadow.camera.updateProjectionMatrix();
  Object.assign(shadow, { intensity: .52, radius: 3.6, bias: -.0015, normalBias: .02 });
  const floor = new T.Mesh(new T.CircleGeometry(3, 64),
    new T.ShadowMaterial({ color: 0x706552, opacity: .33 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(sun, floor);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
}

function headBounds(position) {
  let front = -Infinity, back = Infinity, radius = 0, top = -Infinity;
  for (let i = 0; i < position.count; ++i) {
    if (position.getY(i) <= 1.27) continue;
    front = Math.max(front, position.getZ(i));
    back = Math.min(back, position.getZ(i));
    radius = Math.max(radius, Math.abs(position.getX(i)));
    top = Math.max(top, position.getY(i));
  }
  if (!Number.isFinite(top)) throw new Error('Incomplete avatar geometry');
  return { top, z: (front + back) * .5, span: Math.max(.545, (front - back) * 1.22, radius * 2.44) };
}

function frameCamera(camera, mode, angle, scale, bounds) {
  const { span, top, z } = bounds;
  const head = 1.273 * scale + (top - 1.273);
  // Aim, minimum height, minimum width and tilt. Keep the face the same
  // size between wardrobe changes, even on a narrow portrait screen.
  const [y, depth, height, width, tilt] = {
    face: [head - .415 * span, z, span, Math.max(.455, span * .82), .007],
    full: [head * .5, 0, head + .23, .90 * scale, .067],
    upper: [head - .515, .012, 1.15, .86 * scale, .03],
    lower: [.47 * scale, 0, 1.05 * scale, .76 * scale, .092],
    shoes: [.135 * scale, .06 * scale, .39 * scale, .56 * scale, .32]
  }[mode];
  camera.fov = mode === 'face' ? 14 : 17;
  const distance = Math.max(height, width / camera.aspect) * .5 / Math.tan(camera.fov * Math.PI / 360);
  const radius = distance * Math.cos(tilt);
  camera.position.set(radius * Math.sin(angle), y + distance * Math.sin(tilt), depth + radius * Math.cos(angle));
  camera.lookAt(0, y, depth);
  camera.updateProjectionMatrix();
}

function standingPose(bones, eyes) {
  // The joints are exported with zero rotation. Aim both arms in world
  // space, then remove the parent's rotation to keep the wrists relaxed.
  const arms = [];
  for (const [side, k] of [['Left', 1], ['Right', -1]]) {
    for (const [name, child, x, z] of [['UpperArm', 'LowerArm', .4, 0], ['LowerArm', 'Hand', .26, .1]]) {
      const direction = bones[side + child].position.clone().normalize();
      const target = new T.Vector3(k * x, -1, z).normalize();
      arms.push([bones[side + name], new T.Quaternion().setFromUnitVectors(direction, target)]);
    }
  }
  const parent = new T.Quaternion();
  return t => {
    bones.Spine.rotation.x = .012 * Math.sin(t * 1.7);
    bones.Head.rotation.set(.015 * Math.sin(t * .9), .07 * Math.sin(t * .45), .025 * Math.sin(t * .6));
    for (const [arm, rotation] of arms) {
      arm.parent.getWorldQuaternion(parent);
      arm.quaternion.copy(parent.invert().multiply(rotation));
    }
    eyes.update(restingExpression(t));
  };
}

function release(scene, materials) {
  const textures = new Set();
  scene.traverse(object => {
    object.geometry?.dispose();
    object.skeleton?.dispose();
    object.shadow?.dispose();
    if (object.material) materials.add(object.material);
  });
  for (const material of materials) {
    for (const item of Object.values(material)) if (item?.isTexture) textures.add(item);
    material.dispose();
  }
  for (const texture of textures) {
    texture.dispose();
    texture.image?.close?.();
  }
}

export async function mount(canvas, { glb, face, skin, wardrobe, mode = 'full', signal }) {
  checkAbort(signal);
  if (!(glb instanceof ArrayBuffer) || glb.byteLength < 32 || glb.byteLength >= 3000000 ||
      new DataView(glb).getUint32(0, true) !== 0x46546c67 ||
      ![face?.eye, face?.gap, face?.brow].every(Number.isFinite) || face.gap <= 0) {
    throw new Error('Invalid fitted portrait');
  }
  const kit = await loadKit(signal);
  checkAbort(signal);
  // Our GLB embeds both eye textures. Block external loader requests.
  const manager = new T.LoadingManager().setURLModifier(url => {
    if (!url.startsWith('blob:')) throw new Error('External avatar resource');
    return url;
  });
  const gltf = await new GLTFLoader(manager).parseAsync(glb, '');
  const scene = new T.Scene();
  scene.add(gltf.scene);
  const materials = new Set();
  const events = new AbortController();
  let renderer, clothes, sizeObserver, intersection, raf, disposed = false;
  const originalTouch = canvas.style.touchAction;
  function dispose() {
    if (disposed) return;
    disposed = true;
    signal?.removeEventListener('abort', dispose);
    events.abort();
    cancelAnimationFrame(raf);
    sizeObserver?.disconnect();
    intersection?.disconnect();
    canvas.style.touchAction = originalTouch;
    clothes?.dispose();
    release(scene, materials);
    renderer?.dispose();
    renderer?.forceContextLoss();
  }

  try {
    checkAbort(signal);
    const bones = {};
    let mesh;
    gltf.scene.traverse(node => {
      if (node.isBone) bones[node.name] = node;
      if (node.isSkinnedMesh) mesh = node;
    });
    if (!mesh?.material.map || !mesh.geometry.index || !bones.Head) throw new Error('Missing avatar rig');
    const open = mesh.material;
    const closed = await gltf.parser.getDependency('material', 1);
    materials.add(open);
    materials.add(closed);
    checkAbort(signal);
    if (!closed.map) throw new Error('Missing blink texture');
    renderer = new T.WebGLRenderer({ canvas, antialias: true });
    lightStage(scene, renderer);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const samples = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    for (const mat of [open, closed]) {
      for (const map of [mat.map, mat.emissiveMap]) if (map) map.anisotropy = samples;
    }
    clothes = wardrobeFor(mesh, kit, skin);
    const eyes = makeEyeMotion({ THREE: T, open, closed }, face);
    mesh.material = eyes.material;
    const pose = standingPose(bones, eyes);
    const bounds = headBounds(mesh.geometry.attributes.position);
    const camera = new T.PerspectiveCamera(17, 1, .05, 50);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let angle = 0, scale = 1, visible = true, lost = false, sized = false, drag;
    let selected = modes.has(mode) ? mode : 'full';
    let time = .24, last = 0;

    function draw() {
      if (!disposed && !lost && sized) {
        frameCamera(camera, selected, angle, scale, bounds);
        pose(time);
        renderer.render(scene, camera);
      }
    }
    function tick(now) {
      if (disposed) return;
      if (now - last >= 1000 / 30 - 1) {
        if (last) time += Math.min(now - last, 100) / 1000;
        last = now;
        draw();
      }
      raf = requestAnimationFrame(tick);
    }
    function resume() {
      cancelAnimationFrame(raf);
      last = 0;
      if (disposed || lost || !sized || document.hidden || !visible) return;
      if (reduced.matches) time = .24;
      draw();
      if (!reduced.matches) raf = requestAnimationFrame(tick);
    }
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      sized = w > 0 && h > 0;
      if (sized) {
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 1440 / Math.max(w, h)));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
      }
      resume();
    }
    function dress(w) {
      if (disposed) return;
      scale = w?.proportion === 'petite' ? .88 : w?.proportion === 'tall' ? 1.08 : 1;
      gltf.scene.scale.setScalar(scale);
      bones.Head.scale.setScalar(1 / scale);
      clothes.dress(w || {});
      draw();
    }
    function setCamera(next) {
      if (!disposed && modes.has(next)) {
        selected = next;
        draw();
      }
    }

    const on = (target, name, fn) => target.addEventListener(name, fn, { signal: events.signal });
    canvas.style.touchAction = 'pan-y';
    on(canvas, 'pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, angle };
    });
    on(canvas, 'pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      angle = drag.angle - (e.clientX - drag.x) * 5 / Math.max(170, canvas.clientWidth);
      draw();
    });
    on(canvas, 'lostpointercapture', e => { if (e.pointerId === drag?.id) drag = null; });
    on(canvas, 'keydown', e => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === 'Home') angle = 0;
      else if (e.key === 'ArrowLeft') angle += Math.PI / 8;
      else if (e.key === 'ArrowRight') angle -= Math.PI / 8;
      else return;
      e.preventDefault();
      draw();
    });
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); lost = true; resume(); });
    on(canvas, 'webglcontextrestored', () => { lost = false; resume(); });
    on(document, 'visibilitychange', resume);
    on(reduced, 'change', resume);
    signal?.addEventListener('abort', dispose, { once: true });
    sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(canvas);
    if (typeof IntersectionObserver !== 'undefined') {
      intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; resume(); });
      intersection.observe(canvas);
    }
    dress(wardrobe);
    resize();
    return { dispose, camera: setCamera, dress };
  } catch (error) {
    dispose();
    throw error;
  }
}
