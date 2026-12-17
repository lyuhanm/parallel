"""Read lip landmarks from the already packed A head without editing the model."""
import io
import json
import struct

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d


def landmarks(folder, r):
    data = (folder / 'avatar.glb').read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+length])
    buf = memoryview(data)[28+length:]

    def view(n):
        v = doc['bufferViews'][n]
        start = v.get('byteOffset', 0)
        return buf[start:start+v['byteLength']]

    prim = doc['meshes'][0]['primitives'][0]
    def attribute(key, n, dtype):
        a = doc['accessors'][prim['attributes'][key]]
        return np.frombuffer(view(a['bufferView']), dtype, count=102*149*n).reshape(102,149,n)
    xyz = attribute('POSITION', 3, '<f4')
    uv = (attribute('TEXCOORD_0', 2, '<u2')/65535)*1024-.5
    atlas = np.asarray(Image.open(io.BytesIO(view(doc['images'][0]['bufferView']))), dtype=float)
    scale = 759*.85/.59
    nominal = 4+759*.05+(r.mouth-.32)*scale
    row = np.argmin(abs(uv[:,74,1]-nominal))
    if not (np.all(np.diff(uv[:,74,1])>0) and abs(xyz[row,74,0]) < .0001):
        raise ValueError('Unsupported head layout')
    # Match the visible lip seam, not the moustache or its two endpoints.
    whiskers = False
    width = .32*min(r.mouth_width*(.345 if whiskers else .5), .102)
    def u(x):
        return np.interp(x, xyz[row,34:115,0],uv[row,34:115,0])
    samples = np.arange(-36,37)
    y0 = int(round(nominal))
    def column(x):
        g = int(u(x))
        return gaussian_filter1d(atlas[y0+samples,g-4:g+5,1].mean(1),1.35)
    mid = column(0)
    # A two-tone lip uses the boundary between its upper and lower halves.
    # A pen stroke uses the centre of the dark line.
    boundary = mid[14]<mid[52]-11 and not whiskers
    def trace(x,center):
        g = column(x)
        if boundary:
            score = np.gradient(g)-.0028*(samples-center)**2
            return samples[score.argmax()]
        cost = g+.015*(samples-center)**2
        valid = abs(samples-center)<(11 if whiskers else 19)
        valley = np.min(cost[valid])
        weights = (np.maximum(0, valley+8-cost)*valid)**1.5
        return np.average(samples,weights=weights)
    base = trace(0,0)
    offsets = np.linspace(-.76,.76,23)
    marks = [trace(t*width,base-12*t*t) for t in offsets]
    rise,center = np.polyfit(offsets**2, marks, 1)
    center = np.clip(center,base-3,base+3)
    rise = np.clip(rise,-32,-1.75)
    # Avoid needle triangles when a cut almost grazes a vertex. The seam may
    # move by at most a quarter of an atlas pixel, well inside the ink.
    front = (np.abs(xyz[:,:,0]) < width*1.38) & (xyz[:,:,2] > .035)
    edge = uv[front,1] - (y0+center) - rise*np.minimum(1,(xyz[front,0]/width)**2)
    if np.min(np.abs(edge)) < .1:
        shifts = np.linspace(-.25,.25,51)
        distance = np.min(np.abs(edge[:,None]-shifts),axis=0)
        center += shifts[np.argmax(np.minimum(distance,.16)-.05*np.abs(shifts))]
    return dict(eye=r.eye, gap=r.gap, brow=r.brow, mouth=r.mouth, mouth_width=r.mouth_width,
                bun=r.style=='bun', beard=bool(whiskers), glasses=bool(r.glasses),
                eyeScale=.31875 if r.style=='tousled' else .4,
                lipY=float(y0+center+.5), lipCurve=float(rise), half=float(width))
