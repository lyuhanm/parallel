"""Validate the GLB structure, bind pose, geometry and texture swap."""
import json,struct
from io import BytesIO
from PIL import Image
import numpy as np


def validate(path):
    raw=path.read_bytes()
    magic,version,size,n,typ=struct.unpack('<4sIII4s',raw[:20])
    assert magic==b'glTF' and version==2 and size==len(raw)<3000000 and typ==b'JSON'
    g=json.loads(raw[20:20+n])
    content=raw[28+n:]
    def view(i):
        a=g['bufferViews'][i]
        start=a.get('byteOffset',0)
        return content[start:start+a['byteLength']]
    def array(i):
        a=g['accessors'][i]
        return np.frombuffer(view(a['bufferView']),{5121:'u1',5123:'<u2',5126:'<f4'}[a['componentType']]).reshape(a['count'],-1)
    assert len(g['meshes'])==len(g['skins'])==len(g['meshes'][0]['primitives'])==1
    prim=g['meshes'][0]['primitives'][0]
    attrs=prim['attributes']
    v,normal,uv,j,w=[array(attrs[k]) for k in ['POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0']]
    assert len(set(map(len,(v,normal,uv,j,w))))==1 and array(prim['indices']).max()<len(v)
    assert np.isfinite(v).all() and np.allclose(np.linalg.norm(normal,axis=-1),1,atol=1e-5)
    assert np.allclose([v[:,1].min(),v[:,1].max()],[0,1.6],atol=1e-5)
    assert (w.sum(axis=1)==255).all() and (j<17).all()
    assert len(g['materials'])==2 and len(g['images'])==2
    images=[np.array(Image.open(BytesIO(view(a['bufferView'])))) for a in g['images']]
    diff=np.any(images[0]!=images[1],axis=-1)
    assert diff.sum()>100 and not diff[768:].any()
    skeleton=g['skins'][0]
    rest=array(skeleton['inverseBindMatrices']).reshape(-1,4,4)
    nodes=g['nodes']
    assert set(nodes[i]['name'] for i in skeleton['joints'])==set(['Hips','Spine','Chest','Head','Neck']+[s+k for s in ('Left','Right') for k in ('UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot')])
    def walk(i,t):
        p=nodes[i]
        assert 'rotation' not in p and 'matrix' not in p
        t=t+np.array(p['translation'])
        assert np.allclose(t,-rest[skeleton['joints'].index(i),3,:3])
        for c in p.get('children',[]):walk(c,t)
    walk(skeleton['skeleton'],np.zeros(3))
