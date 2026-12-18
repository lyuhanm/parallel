// Only the neutral garment geometry is shared. Tints, skin, the rig and
// visibility belong to this instance, including when two previews coexist.
import * as T from '../vendor/three-r180.js';

let sharedKit;
export async function loadKit(signal) {
  if (!sharedKit) {
    const response = await fetch(new URL('./garments.json', import.meta.url), { signal });
    if (!response.ok) throw new Error('Cannot load avatar garments');
    const kit = await response.json();
    if (kit.version !== 1 || kit.names.length !== 17 ||
        kit.labels.join() !== 'fixed,skin,color,bottomColor,shoes,skirt') {
      throw new Error('Incompatible garment set');
    }
    sharedKit = kit;
  }
  return sharedKit;
}

const colour = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
const linear = Array.from({ length: 256 }, (_, i) =>
  new T.Color().setRGB(i / 255, 0, 0, T.SRGBColorSpace).r);

function decode(str, Type = Uint8Array) {
  const raw = atob(str);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) bytes[i] = raw.charCodeAt(i);
  return new Type(bytes.buffer);
}

export function wardrobeFor(mesh, kit, skin) {
  const body = mesh.geometry;
  const count = body.attributes.position.count;
  const first = count - kit.bodyCount;
  if (first <= 0 || kit.names.some((name, i) => name !== mesh.skeleton.bones[i]?.name)) {
    throw new Error('Incompatible avatar skeleton');
  }

  // Keep the original head, hair, accessories and both sets of fingers.
  // Replace only the covered surfaces. The garments share the bind pose.
  const keep = new Uint8Array(count);
  keep.fill(1, 0, first);
  for (const [lo, hi] of kit.hands) keep.fill(1, first + lo, first + hi);
  const source = body.index.array;
  const retained = [];
  for (let i = 0; i < source.length; i += 3) {
    if (keep[source[i]]) retained.push(source[i], source[i + 1], source[i + 2]);
  }
  body.setIndex(retained);

  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .97 });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .80; diffuseColor.rgb *= .23;');
  };
  const cache = new Map();
  function make(name) {
    const part = kit.pieces[name];
    const geometry = new T.BufferGeometry();
    const base = decode(part.base), slots = decode(part.slots);
    if (name === 'skirt') geometry.userData.skirtStart = slots.indexOf(5);
    geometry.setAttribute('position', new T.BufferAttribute(decode(part.position, Float32Array), 3));
    geometry.setAttribute('normal', new T.BufferAttribute(decode(part.normal, Float32Array), 3));
    geometry.setAttribute('skinIndex', new T.BufferAttribute(decode(part.skinIndex), 4));
    geometry.setAttribute('skinWeight', new T.BufferAttribute(decode(part.skinWeight), 4, true));
    const colors = new T.BufferAttribute(new Float32Array(base.length), 3);
    geometry.setAttribute('color', colors);
    geometry.setIndex(new T.BufferAttribute(decode(part.triangles, Uint16Array), 1));

    const garment = new T.SkinnedMesh(geometry, material);
    garment.name = 'wear-' + name;
    garment.frustumCulled = false;
    garment.castShadow = garment.receiveShadow = true;
    garment.bind(mesh.skeleton, mesh.bindMatrix);
    mesh.parent.add(garment);

    let previous;
    const item = { garment, apply(palette) {
      garment.visible = true;
      const key = palette.join();
      if (key === previous) return;
      previous = key;
      const tints = palette.map(value => new T.Color(value));
      for (let i = 0; i < slots.length; ++i) {
        const { r, g, b } = tints[slots[i]];
        const offset = i * 3;
        colors.setXYZ(i, r * linear[base[offset]], g * linear[base[offset + 1]], b * linear[base[offset + 2]]);
      }
      colors.needsUpdate = true;
    }};
    cache.set(name, item);
    return item;
  }

  return {
    dress(w) {
      const top = ['sweater', 'hoodie', 'shirt', 'jacket'].includes(w.top) ? w.top : 'sweater';
      const bottom = ['trousers', 'shorts', 'skirt'].includes(w.bottom) ? w.bottom : 'trousers';
      const shoes = ['sneakers', 'boots', 'flats'].includes(w.shoeStyle) ? w.shoeStyle : 'sneakers';
      const fabric = colour(w.bottomColor, '#4b5361');
      const palette = ['#ffffff', colour(skin, '#e8bd99'), colour(w.color, '#8c9c76'),
        fabric, colour(w.shoes, '#f4efdf'), fabric];
      for (const { garment } of cache.values()) garment.visible = false;
      for (const name of [top, bottom, shoes]) (cache.get(name) || make(name)).apply(palette);
    },
    dispose() {
      for (const { garment } of cache.values()) {
        garment.removeFromParent();
        garment.geometry.dispose();
      }
      material.dispose();
      cache.clear();
    }
  };
}
