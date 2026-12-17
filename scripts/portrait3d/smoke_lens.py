"""Optical insert for the illustrated sunglasses. Non-skinned child of Head
with a shallow convex curvature sampled directly from each exported eyewire."""
import struct,json
import numpy as np
def lenses(glb,r):
    raw=glb.read_bytes()
    n=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+n])
    buf=bytearray(raw[28+n:28+n+doc['buffers'][0]['byteLength']])
    def get(i,k):
        a=doc['accessors'][i]
        v=doc['bufferViews'][a['bufferView']]
        return np.frombuffer(buf,dtype='<f4',count=a['count']*k,offset=v.get('byteOffset',0)).reshape(-1,k).copy()
    pos=get(doc['meshes'][0]['primitives'][0]['attributes']['POSITION'],3)
    idx=next(i for i,a in enumerate(doc['nodes']) if a['name']=='Head')
    pivot=-get(doc['skins'][0]['inverseBindMatrices'],16)[doc['skins'][0]['joints'].index(idx),12:15]
    vertices=[];indices=[];colors=[]
    for start in r.rings:
        edge=pos[start:start+68*9].reshape(68,9,3).mean(1)-pivot
        center=edge.mean(0)
        center[2]+=.0032
        for j in range(8):
            radius=(j+.004)/7.
            ring=center+(edge-center)*radius
            ring[:,2]+=.0024*radius*(1-radius)
            off=len(vertices)
            vertices.extend(ring)
            for k,p in enumerate(ring):
                tint=np.clip((p[1]-center[1])/.036,-1,1)
                glint=np.exp(-((p[0]-center[0]+.017+.31*(p[1]-center[1]))/.004)**2)*max(0,tint)
                colors.append([.042+.023*glint+.006*tint,.035+.021*glint+.006*tint,.032+.019*glint+.006*tint,.866+.026*tint])
                if j:
                    a=off+k;b=off+(k+1)%68
                    indices.extend([a,b,b-68,b-68,a-68,a])
    def put(data,t,c,n):
        a=np.array(data,dtype=t)
        assert np.isfinite(a).all()
        buf.extend(bytes(-len(buf)%4))
        v=dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes)
        buf.extend(a.tobytes());doc['bufferViews'].append(v)
        d=dict(bufferView=len(doc['bufferViews'])-1,count=len(a),type=n,componentType=c)
        if n=='VEC3':d.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        doc['accessors'].append(d)
        return len(doc['accessors'])-1
    assert len(r.rings)==2 and max(indices)<len(vertices)
    prim=dict(attributes=dict(POSITION=put(vertices,'<f4',5126,'VEC3'),COLOR_0=put(colors,'<f4',5126,'VEC4')),indices=put(indices,'<u2',5123,'SCALAR'),material=len(doc['materials']))
    doc['materials'].append(dict(name='Smoked acetate',doubleSided=True,alphaMode='BLEND',extensions={'KHR_materials_unlit':{}},pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.31)))
    doc.setdefault('extensionsUsed',[]).append('KHR_materials_unlit')
    doc['nodes'][idx].setdefault('children',[]).append(len(doc['nodes']))
    doc['nodes'].append(dict(name='Tinted lenses',mesh=len(doc['meshes'])))
    doc['meshes'].append(dict(primitives=[prim]))
    doc['buffers'][0]['byteLength']=len(buf)
    desc=json.dumps(doc,separators=(',',':')).encode()
    desc+=b' '*(-len(desc)%4);buf.extend(bytes(-len(buf)%4))
    payload=struct.pack('<4sIII4s',b'glTF',2,28+len(desc)+len(buf),len(desc),b'JSON')+desc+struct.pack('<I4s',len(buf),b'BIN\0')+buf
    assert len(payload)<3000000
    glb.write_bytes(payload)
