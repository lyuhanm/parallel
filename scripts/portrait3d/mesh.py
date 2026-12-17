"""Parametric parts, soft ambient shading and a single rigged GLB primitive."""
import io
import json
import struct
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import sparse
from scipy.ndimage import maximum_filter
from scipy.spatial import cKDTree


def unit(x):
    return x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-12)


def grid_faces(rows, cols, loop=True):
    i = np.arange(rows*cols).reshape(rows, cols)[:-1]
    j = np.roll(i, -1, axis=1)
    if not loop:
        i, j = i[:, :-1], j[:, :-1]
    return np.stack([i, j, i+cols, j, j+cols, i+cols], -1).reshape(-1, 3)


def normals(v, f):
    a, b, c = v[f.T]
    area = np.cross(b-a, c-a)
    n = np.zeros_like(v)
    for i in f.T:
        np.add.at(n, i, area)
    return unit(n)


def ambient(v, n, f):
    """Soft contact shadows. Project samples into low-res directional depth maps."""
    mids = v[f].mean(1)
    samples = np.vstack((v, mids))
    shadow = np.zeros(len(v))
    dirs = 56
    for i in range(dirs):
        h = (2*i+1)/dirs-1
        ang = 2.39996323*i
        d = np.array([np.sin(ang)*np.sqrt(1-h*h), h, np.cos(ang)*np.sqrt(1-h*h)])
        right = np.array([np.cos(ang), 0., -np.sin(ang)])
        mat = np.stack([right, np.cross(d, right), d])
        u, w, z = (samples @ mat.T).T
        x = np.rint((u-u.min())*240).astype(int)
        y = np.rint((w-w.min())*240).astype(int)
        buf = np.full((y.max()+1, x.max()+1), -10.)
        np.maximum.at(buf, (y, x), z)
        depth = maximum_filter(buf, 3)[y[:len(v)], x[:len(v)]]-z[:len(v)]
        cos = np.clip(n @ d, 0, 1)
        shadow += cos * np.clip((depth*cos-.006)*145, 0, 1) * np.exp(-depth*3.5)
    edges = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    a = sparse.coo_matrix((np.ones(len(edges)), edges.T), shape=(len(v),)*2).tocsr()
    a = a+a.T
    a = sparse.diags(1/np.maximum(a.sum(1).A1, 1)) @ a
    occ = shadow*(4/dirs)
    for _ in range(3):
        occ = .36*occ+.64*(a@occ)
    return occ


def shade(v, n, f, color):
    occ = ambient(v, n, f)
    # Warm broad key and soft sky on both sides of the figure.
    x, y, z = n.T
    key = -.42*x+.64*y+.63*z
    val = .053*y + .091*np.tanh(key*1.55) + .028*np.abs(x) - .050
    tint = color * (1+val[:, None])
    tint -= ((.36*occ)[:, None]*color)*np.array([.82, 1.05, 1.2])
    tint += (np.clip(key, 0, 1)**8)[:, None]*[4., 3., 2.]
    return np.clip(tint, 1, 255)


# Upper portion holds the face in parametric coordinates. The remaining area is
# a set of small continuous colour ramps, so both materials work without COLOR_0.
W, H, FACE = 1024, 1024, 768


def swatch(atlas, c, idx):
    width, height = 64, 16
    ox, oy = (idx % 16)*width, FACE+(idx//16)*height
    if oy+height > H:
        raise ValueError("Too many parts for palette")
    center = c.mean(0)
    axes = np.linalg.eigh((c-center).T @ (c-center))[1][:, ::-1][:, :2]
    coeff = (c-center) @ axes
    low, high = coeff.min(0), coeff.max(0)
    step = np.maximum(high-low, .01)/[width-7, height-5]
    coord = (coeff-low)/step + [3.5+ox, 2.5+oy]
    y, x = np.mgrid[:height, :width]
    values = low + (np.stack([x-3, y-2], -1)*step)
    atlas[oy:oy+height, ox:ox+width] = center + values @ axes.T
    return coord/[W, H]


class Figure:
    def __init__(self):
        self.parts = []
        self.face = None

    def add(self, vertices, faces, colors, weights="Head", face=None):
        v = np.asarray(vertices, float).reshape(-1, 3)
        f = np.asarray(faces, int).reshape(-1, 3)
        color = np.broadcast_to(np.asarray(colors, float).reshape(-1, 3), v.shape)
        if isinstance(weights, str):
            weights = {weights: 1}
        if face is not None:
            self.face = (len(self.parts), face)
        self.parts.append((v, f, color, weights))

    def export(self, joints, path):
        names = list(joints)
        assert len(names) == 17
        pts = np.array(list(joints.values()), float)
        vs, fs, cs, ws = [], [], [], []
        start = 0
        for v, f, c, bone_dict in self.parts:
            vs.append(v)
            fs.append(f+start)
            cs.append(c)
            w = np.zeros((len(v), len(names)))
            for key, weight in bone_dict.items():
                w[:, names.index(key)] = np.asarray(weight).ravel()
            ws.append(w)
            start += len(v)
        v, f, c, w = map(np.vstack, [vs, fs, cs, ws])
        del ws, cs, fs
        assert len(v) < 65535 and np.isfinite(v).all()
        assert np.all(w.sum(1) > 0) and w.min() >= -1e-6
        # Degenerate triangles at poles do not contribute to shading.
        a, b, d = v[f.T]
        f = f[np.linalg.norm(np.cross(b-a, d-a), axis=1) > 1e-13]
        del a,b,d
        n = normals(v, f)
        missing = np.linalg.norm(n, axis=1) < .5
        n[missing] = [0, 1, 0]
        sc = shade(v, n, f, c)
        # Keep nearly tangent locks in the same colour family at intersections.
        # Back-facing and sharply crossing surfaces should keep distinct creases.
        hair = slice(sum(map(len, vs[:self.hair_start])), sum(map(len,vs[:self.hair_end])))
        xyz, norm = v[hair], n[hair]
        if len(xyz) and np.ptp(xyz[:,1])>0:
            radius = min(np.ptp(xyz[:,1]),np.ptp(v[:len(vs[0]),1]))*.033
            edges = cKDTree(xyz).query_pairs(radius, output_type='ndarray')
            i, j = edges.T
            d = np.linalg.norm(xyz[i]-xyz[j], axis=1)
            s = np.sum(norm[i]*norm[j], axis=1)
            weights = np.exp(-3*(d/radius)**2)*np.clip((s-.35)/.6,0,1)
            op = sparse.coo_matrix((weights,(i,j)),shape=(len(xyz),)*2).tocsr()
            op = op+op.T+sparse.eye(len(xyz))
            op = sparse.diags(1/op.sum(1).A1) @ op
            sc[hair] = .58*sc[hair]+.42*(op @ sc[hair])
            del i, j, op, s, d, edges, weights
        atlas = np.zeros((H, W, 3), dtype='f4')
        uv = np.empty((len(v), 2))
        start = 0
        for i, part in enumerate(vs):
            rows = slice(start, start+len(part))
            if i == self.face[0]:
                uv[rows], eyes = self.face[1](sc[rows], W, H, FACE)
            else:
                uv[rows] = swatch(atlas, sc[rows], i)
            start += len(part)
        del sc, start, xyz, norm
        # Detailed hair and noisy artwork can put an otherwise valid file just
        # over the limit. Re-encode from the original atlas, never from JPEG.
        # Retain the exact existing output for all files already within budget.
        for quality in (96,94,92,89,86):
            textures = []
            for face in eyes:
                atlas[:FACE] = face
                im = Image.fromarray(np.vstack([np.clip(a+.5,0,255).astype('uint8') for a in np.array_split(atlas,16)]))
                buf = io.BytesIO()
                im.save(buf, 'JPEG', quality=quality, subsampling=0, optimize=True)
                textures.append(buf.getvalue())
            data = glb(v, f, n, uv, w, names, pts, textures)
            if len(data) < 3_000_000:
                self.texture_quality = quality
                break
        else:
            raise ValueError('Model exceeds the 3 MB limit after texture compression')
        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(data)



def glb(v, f, n, uv, w, names, pts, images):
    data, views, access = bytearray(), [], []

    def view(b):
        data.extend(bytes(-len(data) % 4))
        views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(b)))
        data.extend(b)
        return len(views)-1

    def add(a, dtype, normalized=False, bounds=False):
        a = np.ascontiguousarray(a, dtype=dtype)
        size = 1 if a.ndim == 1 else a.shape[1]
        entry = dict(bufferView=view(a.tobytes()), count=len(a),
                     type={1:'SCALAR', 2:'VEC2', 3:'VEC3', 4:'VEC4', 16:'MAT4'}[size],
                     componentType={'u1':5121, '<u2':5123, '<f4':5126}[dtype])
        if bounds:
            entry.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        if normalized:
            entry['normalized'] = True
        access.append(entry)
        return len(access)-1

    j = np.argsort(-w, axis=1)[:, :4]
    w4 = np.take_along_axis(w, j, 1)
    weights = np.rint(w4/w4.sum(1, keepdims=True)*255).astype(int)
    weights[:, 0] += (255-weights.sum(1))
    attrs = dict(POSITION=add(v, '<f4', bounds=True), NORMAL=add(n, '<f4'),
                 TEXCOORD_0=add(np.rint(np.clip(uv, 0, 1)*65535), '<u2', True),
                 JOINTS_0=add(j, 'u1'), WEIGHTS_0=add(weights, 'u1', True))
    prim = dict(attributes=attrs, indices=add(f.ravel(), '<u2'), material=0)
    parents = dict(Hips=None, Spine='Hips', Chest='Spine', Neck='Chest', Head='Neck')
    for side in ('Left', 'Right'):
        for root, chain in [('Chest', ['UpperArm','LowerArm','Hand']),
                            ('Hips', ['UpperLeg','LowerLeg','Foot'])]:
            for name in chain:
                parents[side+name] = root
                root = side+name
    nodes = []
    for i, name in enumerate(names):
        p = parents[name]
        rel = pts[i] - (pts[names.index(p)] if p else 0)
        node = dict(name=name, translation=rel.tolist())
        kids = [k for k, child in enumerate(names) if parents[child] == name]
        if kids:
            node['children'] = kids
        nodes.append(node)
    nodes.append(dict(name='Body', mesh=0, skin=0))
    ib = np.repeat(np.eye(4)[None], len(names), axis=0)
    ib[:, 3, :3] = -pts
    skin = dict(joints=list(range(len(names))), skeleton=names.index('Hips'),
                inverseBindMatrices=add(ib.reshape(-1, 16), '<f4'))
    mats = []
    for i, name in enumerate(('Open', 'EyesClosed')):
        mats.append(dict(name=name, doubleSided=True,
                         pbrMetallicRoughness=dict(baseColorTexture=dict(index=i),
                         baseColorFactor=[.20,.20,.20,1], metallicFactor=0, roughnessFactor=1),
                         emissiveTexture=dict(index=i), emissiveFactor=[.83,.83,.83]))
    doc = dict(asset=dict(version='2.0', generator='Parallel procedural character'),
               scene=0, scenes=[dict(nodes=[skin['skeleton'], len(nodes)-1])],
               nodes=nodes, skins=[skin], meshes=[dict(primitives=[prim])],
               images=[dict(bufferView=view(b), mimeType='image/jpeg') for b in images],
               textures=[dict(source=0), dict(source=1)], materials=mats, accessors=access,
               bufferViews=views, buffers=[dict(byteLength=len(data))])
    desc = json.dumps(doc, separators=(',', ':')).encode()
    desc += b' '*(-len(desc)%4)
    data.extend(bytes(-len(data)%4))
    return (struct.pack('<4sII', b'glTF', 2, 28+len(desc)+len(data)) +
            struct.pack('<I4s', len(desc), b'JSON') + desc +
            struct.pack('<I4s', len(data), b'BIN\0') + data)
