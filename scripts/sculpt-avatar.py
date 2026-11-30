"""Original, redistributable skinned avatar. No third-party character or photo textures.
Run with NumPy + scikit-image. Saves a standards-compliant GLB, including inverse binds.
"""
import json, struct, pathlib
import numpy as np
from skimage.measure import marching_cubes

OUT=pathlib.Path(__file__).resolve().parents[1]/'public/assets/models/parallel-avatar-v2.glb'
step=.011
origin=np.array([-.66,-.025,-.34])
grid=np.stack(np.meshgrid(np.arange(-.66,.67,step),np.arange(-.025,2.02,step),np.arange(-.34,.39,step),indexing='ij'),-1)
def ell(c,r):
 q=(grid-np.array(c))/np.array(r)
 return (np.linalg.norm(q,axis=-1)-1)*min(r)
def capsule(a,b,r):
 a,b=np.array(a),np.array(b);p=grid-a;v=b-a
 t=np.clip(np.sum(p*v,axis=-1)/np.dot(v,v),0,1)
 return np.linalg.norm(p-t[...,None]*v,axis=-1)-r
def union(a,b,k=.035):
 h=np.clip(.5+.5*(b-a)/k,0,1)
 return b*(1-h)+a*h-k*h*(1-h)
def combine(parts,k=.025):
 out=parts[0]
 for p in parts[1:]:out=union(out,p,k)
 return out

# Local coordinates match an anatomical hierarchy, not disconnected joint spheres.
bones=[('Pelvis',-1,(0,1.10,0)),('Spine',0,(0,1.30,0)),('Chest',1,(0,1.75,0)),('Neck',2,(0,1.89,0)),('Head',3,(0,2.17,0))]
for side,s in [('Left',-1),('Right',1)]:
 start=len(bones)
 bones.extend([(side+'Arm',2,(s*.29,1.73,0)),(side+'Elbow',start,(s*.35,1.39,0)),(side+'Hand',start+1,(s*.38,1.08,.01))])
 start=len(bones)
 bones.extend([(side+'Thigh',0,(s*.12,1.09,0)),(side+'Knee',start,(s*.12,.59,.01)),(side+'Foot',start+1,(s*.12,.12,.015))])
centers=np.array([b[2] for b in bones]); names={b[0]:i for i,b in enumerate(bones)}

def taper(a,b,ra,rb):
 a,b=np.array(a),np.array(b);p=grid-a;v=b-a
 t=np.clip(np.sum(p*v,axis=-1)/np.dot(v,v),0,1)
 return np.linalg.norm(p-t[...,None]*v,axis=-1)-(ra+(rb-ra)*t)
def torso(extra=0):
 # A waist, ribcage and shoulder silhouette, continuous at every cross-section.
 y=grid[...,1];levels=[.96,1.06,1.18,1.32,1.47,1.61,1.70,1.76,1.81]
 rx=np.interp(y,levels,[.10,.202,.195,.177,.194,.228,.255,.22,.075])+extra
 rz=np.interp(y,levels,[.075,.133,.125,.118,.138,.143,.124,.095,.060])+extra
 radial=(np.sqrt((grid[...,0]/rx)**2+(grid[...,2]/rz)**2)-1)*np.minimum(rx,rz)
 return np.maximum(radial,np.maximum(.96-y,y-1.81))
skinparts=[torso(),capsule((0,1.73,0),(0,1.96,0),.059)]
for s in [-1,1]:
 skinparts.extend([taper((s*.28,1.72,0),(s*.35,1.39,0),.058,.047),taper((s*.35,1.39,0),(s*.38,1.09,.01),.047,.034),ell((s*.385,1.026,.015),(.041,.065,.024)),taper((s*.12,1.10,0),(s*.12,.59,.01),.085,.063),taper((s*.12,.59,.01),(s*.12,.12,.015),.060,.037),ell((s*.12,.34,.01),(.056,.14,.054)),ell((s*.12,.070,.075),(.060,.043,.125))])
 for i in range(4):
  x=s*.385+(i-1.5)*.017
  skinparts.append(taper((x,1.00,.017),(x,.938+(abs(i-1.5)*.008),.025),.009,.0065))
 skinparts.append(taper((s*.354,1.034,.02),(s*.333,.990,.037),.013,.009))
skinfield=combine(skinparts,.020)

def chain_weights(y,chain,bounds):
 k=int(np.searchsorted(bounds,y));lo=max(0,k-1);hi=min(3,k)
 if k<3 and abs(y-bounds[k])<.07:
  lo=k;hi=k+1;t=np.clip((y-bounds[k]+.07)/.14,0,1)
 elif k>0 and abs(y-bounds[k-1])<.07:
  lo=k-1;hi=k;t=np.clip((y-bounds[k-1]+.07)/.14,0,1)
 else:lo=hi=k;t=0
 out={chain[lo]:float(1-t)};out[chain[hi]]=out.get(chain[hi],0)+float(t)
 return out

def weight(vertices):
 # Smooth shoulder/hip influence regions prevent stretched strips at hard axial cutoffs.
 joints=np.zeros((len(vertices),4),np.uint16);weights=np.zeros((len(vertices),4),np.float32)
 for i,(x,y,z) in enumerate(vertices):
  side='Left' if x<0 else 'Right';ax=abs(x)
  torso_w=chain_weights(y,[0,1,2,3],[1.23,1.51,1.79]);result={}
  def mix(source,amount):
   for joint,w in source.items():result[joint]=result.get(joint,0)+w*amount
  leg_mix=float(np.clip((1.16-y)/.20,0,1)) if ax<.27 else 0
  arm_start=np.interp(y,[.90,1.08,1.30,1.45,1.60,1.73,1.81],[.24,.24,.25,.225,.22,.22,.29])
  arm_mix=float(np.clip((ax-arm_start)/.065,0,1))*float(np.clip((1.82-y)/.06,0,1)) if y>.90 else 0
  # Hands/fingers follow their own chain all the way to the fingertips.
  mix(torso_w,(1-leg_mix)*(1-arm_mix))
  if leg_mix:
   right=float(np.clip((x+.06)/.12,0,1))
   for leg,amount in [('Left',1-right),('Right',right)]:
    mix(chain_weights(y,[names[leg+'Foot'],names[leg+'Knee'],names[leg+'Thigh'],0],[.20,.65,1.07]),leg_mix*amount)
  if arm_mix:mix(chain_weights(y,[names[side+'Hand'],names[side+'Elbow'],names[side+'Arm'],2],[1.13,1.44,1.77]),(1-leg_mix)*arm_mix)
  ranked=sorted(result.items(),key=lambda pair:pair[1],reverse=True)[:4];total=sum(w for _,w in ranked)
  for k,(joint,w) in enumerate(ranked):joints[i,k]=joint;weights[i,k]=w/total
 return joints,weights

parts=[]
def add(name,field,material):
 verts,faces,normals,_=marching_cubes(field,level=0,spacing=(step,step,step),allow_degenerate=False,gradient_direction='ascent')
 verts+=origin
 faces=faces[:,[0,2,1]]
 # marching cubes normals point into negative field in this orientation; compute outward explicitly.
 normals=-normals
 parts.append((name,verts.astype('<f4'),faces.astype('<u4'),normals.astype('<f4'),material))
add('Skin',skinfield,0)
upper=[torso(.024)]
for s in [-1,1]:upper.extend([taper((s*.27,1.71,0),(s*.35,1.39,0),.078,.063),taper((s*.35,1.39,0),(s*.378,1.10,.01),.064,.051)])
cloth=combine(upper,.034)
# A clean neck opening and a shaped hem; topology is closed and smooth.
cloth=np.maximum(cloth,1.035-grid[...,1]);cloth=np.maximum(cloth,grid[...,1]-1.79)
cloth=np.maximum(cloth,-capsule((0,1.74,0),(0,2,0),.071))
add('Upper',cloth,1)
trousers=[ell((0,1.085,0),(.219,.16,.15))]
shorts=[ell((0,1.085,0),(.219,.16,.15))]
for s in [-1,1]:
 trousers.extend([taper((s*.12,1.09,0),(s*.12,.59,.01),.102,.083),taper((s*.12,.59,.01),(s*.12,.16,.015),.084,.064)])
 shorts.append(capsule((s*.12,1.08,0),(s*.12,.80,.004),.102))
add('Pants',np.maximum(combine(trousers,.03),grid[...,1]-1.16),2)
add('Shorts',np.maximum(combine(shorts,.03),grid[...,1]-1.16),2)
for style,ry,rz in [('Sneakers',.073,.156),('Flats',.065,.147),('Boots',.08,.156)]:
 shoe=[]
 for s in [-1,1]:
  shoe.append(ell((s*.12,.081,.077),(.081,ry,rz)))
  if style=='Boots':shoe.append(capsule((s*.12,.09,0),(s*.12,.29,0),.078))
 add(style,combine(shoe,.025),3)

# Standards-compliant GLB: one skinned node per garment, independent bones on every clone.
binary=bytearray();views=[];accessors=[]
def accessor(arr,typ,component):
 while len(binary)%4:binary.append(0)
 arr=np.ascontiguousarray(arr);offset=len(binary);raw=arr.tobytes();binary.extend(raw)
 views.append({'buffer':0,'byteOffset':offset,'byteLength':len(raw)})
 record={'bufferView':len(views)-1,'componentType':component,'count':len(arr),'type':typ}
 if typ=='VEC3':record.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
 accessors.append(record);return len(accessors)-1
nodes=[{'name':'ParallelAvatar','children':[]}]
for i,(name,parent,point) in enumerate(bones):
 relative=np.array(point)-(centers[parent] if parent>=0 else 0)
 nodes.append({'name':name,'translation':relative.tolist(),'children':[]})
 if parent>=0:nodes[parent+1]['children'].append(i+1)
 else:nodes[0]['children'].append(i+1)
inverse=np.repeat(np.eye(4,dtype='<f4')[None],len(bones),axis=0)
inverse[:,:3,3]=-centers
ib=accessor(inverse.transpose(0,2,1).reshape(-1,16),'MAT4',5126)
meshes=[]
for name,v,f,n,mat in parts:
 j,w=weight(v)
 attrs={'POSITION':accessor(v,'VEC3',5126),'NORMAL':accessor(n,'VEC3',5126),'JOINTS_0':accessor(j,'VEC4',5123),'WEIGHTS_0':accessor(w,'VEC4',5126)}
 meshes.append({'name':name,'primitives':[{'attributes':attrs,'indices':accessor(f.reshape(-1),'SCALAR',5125),'material':mat}]})
 nodes.append({'name':name,'mesh':len(meshes)-1,'skin':0});nodes[0]['children'].append(len(nodes)-1)
doc={'asset':{'version':'2.0','generator':'Parallel original implicit surface sculpt v2 · balanced proportions and tapered anatomy','copyright':'Parallel project; original geometry, no external character assets'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':nodes,'meshes':meshes,'skins':[{'inverseBindMatrices':ib,'skeleton':1,'joints':list(range(1,len(bones)+1))}],'materials':[{'name':name,'pbrMetallicRoughness':{'baseColorFactor':color,'metallicFactor':0,'roughnessFactor':rough}} for name,color,rough in [('Skin',[.75,.51,.35,1],.5),('Upper',[.8,.67,.28,1],.8),('Bottom',[.19,.23,.3,1],.85),('Shoes',[.8,.78,.72,1],.6)]],'accessors':accessors,'bufferViews':views,'buffers':[{'byteLength':len(binary)}]}
j=json.dumps(doc,separators=(',',':')).encode();j+=b' '*((-len(j))%4);binary+=b'\0'*((-len(binary))%4)
OUT.write_bytes(struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(binary))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(binary),0x004e4942)+binary)
print(json.dumps({'file':OUT.name,'bytes':OUT.stat().st_size,'vertices':sum(len(p[1]) for p in parts),'triangles':sum(len(p[2]) for p in parts),'bones':len(bones)}))
