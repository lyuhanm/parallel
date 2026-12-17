"""Extract landmarks from flat-shaded original artwork. Never consumes user metadata."""
import numpy as np
from scipy import ndimage as ndi
from PIL import Image,ImageDraw
from itertools import combinations
def skinmap(pic):
 r,g,b=np.moveaxis(pic,2,0)
 return (r>189)&(g>128)&(r-g>17)&(r-b>31)&(g-b>8)
def objects(mask,minimum=1):
 lab,count=ndi.label(mask,structure=np.ones((3,3)))
 for i,(a,b) in enumerate(ndi.find_objects(lab),1):
  if (a.stop-a.start)*(b.stop-b.start)<minimum:continue
  y,x=np.where(lab[a,b]==i)
  if len(x)<minimum:continue
  yield x+b.start,y+a.start
def eyes(pic):
 # Retry only if the strict two-pupil test fails. Smaller glints can
 # disappear after resampling. Dark glasses attenuate both pupils.
 for glint,level in [(4,49),(3,51),(2,55),(3,46)]:
  e=pair(pic,glint,level)
  if e is not None:return e
 return None

def pair(pic,glint,level):
 lum=pic[:,:,1]
 dark=lum<103
 # paired glints enclosed by the ink of the pupil
 can=[]
 for x,y in objects((lum>177)&ndi.binary_fill_holes(dark),glint):
  if len(x)>90 or not (119<x.mean()<395 and 139<y.mean()<320):continue
  i,j=round(x.mean()),round(y.mean())
  if np.mean(dark[j-7:j+8,i-7:i+8])<.56:continue
  region=dark[j-18:j+19,i-18:i+19]
  dist=ndi.distance_transform_edt(ndi.binary_fill_holes(region))
  yy,xx=np.where(dist>=.95*dist.max())
  can.append((i+xx.mean()-18,j+yy.mean()-18))
 if len(can)<2:
  # Behind tinted lenses the pupil is darker than the lower rim.
  for x,y in objects(lum<level,145):
   if 12<np.ptp(x)<31 and np.ptp(y)<31 and 130<x.mean()<385 and 150<y.mean()<297:
    can.append((x.mean(),y.mean()))
 pairs=[]
 for a,b in combinations(sorted(can),2):
  dx,dy=np.subtract(b,a);cx,cy=np.mean([a,b],axis=0)
  if 46<dx<121 and abs(dy)<.25*dx:pairs.append((abs(dx-78)+abs(cx-256)*.64+abs(cy-224)*.9+abs(dy),a,b))
 if not pairs:return None
 _,a,b=min(pairs)
 return np.array([a,b])
def locate(pic):
 e=eyes(pic)
 if e is None:raise ValueError('no paired eyes')
 cx,cy=e.mean(0);gx,gy=e[1]-e[0];gap=np.hypot(gx,gy)
 yy,xx=np.mgrid[:pic.shape[0],:pic.shape[1]]
 u=((xx-cx)*gx+(yy-cy)*gy)/gap**2
 v=((yy-cy)*gx-(xx-cx)*gy)/gap**2
 lum=pic[:,:,1];mask=skinmap(pic)
 hairmask=(lum<122)&(abs(u)<1.27)&(yy<cy-.35*gap)
 rows=np.flatnonzero(hairmask.sum(1)>=6)
 if not len(rows):raise ValueError('uncertain head outline')
 top=int(rows[0])
 hair=np.median(pic[hairmask&(yy<top+(cy-top)*.45)],axis=0)
 skin=np.median(pic[(abs(u)<.54)&(v>.34)&(v<.73)],axis=0)
 # Span and valley of the isolated smile. Exclude the bridge and nose.
 area=(abs(u)<.55)&(v>.52)&(v<1.21)
 lips=[]
 for x,y in objects(area&(lum<skin[1]-31),26):
  w=np.ptp(x)
  if w<gap*.21 or np.ptp(y)>.39*gap:continue
  t=u[y,x].mean();k=v[y,x].mean()
  cost=abs(t)*2+abs(k-.824)+abs(w/gap-.56)*.36
  lips.append((cost,x,y))
 if not lips:raise ValueError('mouth')
 _,x,y=min(lips,key=lambda a:a[0])
 mx=(np.min(x)+np.max(x))*.5
 c=np.polyfit(x-mx,y,2)
 my=c[-1]
 smile=max(1,-c[0]*(np.ptp(x)*.47)**2)
 centers=abs(xx-mx)<.18*gap
 middle=np.median(lum[:,int(mx-.15*gap):int(mx+.15*gap)],axis=1)
 idx=np.arange(len(middle))
 score=-ndi.gaussian_filter1d(middle,1.25,order=1)
 expected=.54*gap+my
 valid=(idx>my+.265*gap)&(idx<my+.794*gap)
 chin=float(np.argmax(np.where(valid,score*np.exp(-((idx-expected)/(.38*gap))**2),-1)))
 wide=[]
 for j in range(round(cy+.26*gap),round(cy+.50*gap)):
  local=(abs(u[j])<1.26)&(lum[j]>skin[1]-13)&mask[j]
  l=np.flatnonzero(ndi.binary_closing(local,iterations=2))
  if len(l):wide.append((l[-1]-l[0]+1)/2)
 width=float(np.median(wide)) if wide else gap*1.07
 width=float(np.clip(width,.294*(chin-top),.367*(chin-top)))
 h=chin-top
 def lower_width(j):
  q=np.flatnonzero(mask[j]&(abs(xx[j]-mx)<.38*h)&(lum[j]>skin[1]-18))
  return .5*np.ptp(q) if len(q) else .244*h
 jaw=np.median([lower_width(j) for j in range(round(my)-2,round(my)+3)])
 # Account for the ears overlapping the cheek at eye level.
 width=h*np.clip(.322+.39*(jaw/h-.244)+.175*(width/h-.338),.301,.353)
 return dict(jaw=jaw,cx=float(cx),eye=float(cy),top=top,chin=chin,width=width,gap=float(gap),hair=hair.tolist(),skin=skin.tolist(),
       eyes=e.tolist(),mx=float(mx),mouth=float(my),stroke=float(len(x)/(np.ptp(x)+1)),mw=int(np.ptp(x)+1),smile=float(smile))

def front(pic,t):
 # Resample to an eye-centred coordinate system. All distances below use
 # this common drawing scale, with an interocular distance of 80.
 (x0,y0),(x1,y1)=t['eyes']
 y,x=np.mgrid[-80:161,-130:131]
 a=t['cx']+(x*(x1-x0)-y*(y1-y0))/80
 b=t['eye']+(y*(x1-x0)+x*(y1-y0))/80
 return np.stack([ndi.map_coordinates(c,[b,a],order=1) for c in np.moveaxis(pic,2,0)],2),x,y

def detail(pic,t):
 p,x,y=front(pic,t)
 lum=p[:,:,1];s=t['skin'][1]
 def color(mask,default):
  return np.median(p[mask],axis=0).tolist() if mask.any() else list(default)
 # Detect a continuous bridge and bilateral arcs, also when hair touches the frame.
 bridge=(abs(x)<=8)&(y>-22)&(y<3)
 dark=(lum<s-32)
 over=(dark&bridge).sum(1)
 lens=(abs(x)>15)&(abs(x)<67)&(abs(y)<17)
 tint=bool(np.mean(dark[lens])>.76)
 side=(abs(x)>7)&(abs(x)<76)&(y>13)&(y<35)
 frame=bool(tint or (over.max()>=13 and np.sum(dark&side)>70))
 rim='none'
 if frame:
  line=dark&side
  u,v=abs(x[line]),y[line]
  rounded=np.percentile(u,15)<16 or len(v)<265
  rim='tinted' if tint else ('round' if rounded else 'square')
 # Ink on the bridge of the nose is disconnected from both cheeks.
 nose=[]
 for a,b in objects((abs(x)<19)&(y>9)&(y<58)&(lum<s-30),25):
  if np.ptp(b)<8 or np.ptp(a)>23 or b.max()-80>54:continue
  nose.append((len(a),int(np.ptp(b)),int(np.ptp(a)),float(np.mean(a)-130),float(b.max()-80)))
 _,nh,nw,nd,nb=max(nose,default=(0,18,13,-4,39))
 # A brow is a compact curved mark above each eye. With bangs or glasses,
 # accept a single visible arch and fall back only for obscured dimensions.
 brows=[]
 for a,b in objects((abs(x)>.20*80)&(abs(x)<87)&(y<-15)&(y>-54)&(lum<min(153,s-55)),35):
  q=np.abs(a-130);w=np.ptp(a)+1;h=np.ptp(b)+1
  if w<21 or w>65 or h>21 or h<3 or b.min()<=27 or (frame and b.max()>57) or not (28<q.mean()<59):continue
  k=np.polyfit(q-q.mean(),b-80,2)
  z=(q<np.percentile(q,85))&(q>np.percentile(q,10))
  thick=len(a)/w
  if thick<3:continue
  brows.append([float(np.mean(b)-80),float(w),float(thick),float(np.clip(k[0]*(w*.48)**2,1,11)),float((q.max()+q.min())*.5-40), *np.median(p[b[z],a[z]],axis=0).tolist()])
 if brows:
  brow=np.median(brows,axis=0).tolist()
 else:
  brow=[-32,39,6.1,4.3,5,*np.clip(np.array(t['hair'])*1.38,47,130)]
 # Size of each iris from its filled central component. Ignore neighbouring
 # spectacle rims and the slender arch above the iris.
 irises=[]
 for sign in [-1,1]:
  dx=sign*x-40
  inner=(abs(dx)<23)&(abs(y)<19)
  region=ndi.binary_fill_holes(inner&(lum<(49 if tint else 122)))
  marker=ndi.binary_opening(region,iterations=3)
  for a,b in objects(marker,80):
   if (abs(np.mean(a)-130-40*sign)>6 or abs(b.mean()-80)>5):continue
   dy=b-80;xx=sign*(a-130)-40
   if not ((dy>=-1)&(dy<=3)).any() or not (abs(xx)<3).any():continue
   ax=np.ptp(xx[(dy>=-1)&(dy<=3)])+1
   ay=np.ptp(dy[abs(xx)<3])+1
   lash=(lum<125)&(abs(y+8)<7)&(dx>-18)&(dx<31)
   # Only count lashes connected to the upper pupil, omitting the rims.
   labels,_=ndi.label(lash,np.ones((3,3)))
   central=np.argmax(np.bincount(labels[(abs(dx)<6)&(y>-10)&(y<-2)],minlength=2)[1:])+1 if lash.any() else 0
   if central:lash=labels==central
   wh=(lum>198)&region&(dx**2+y**2<10**2)
   ix=np.mean(x[wh]-sign*40) if wh.any() else -2
   if not np.isfinite(ix):ix=-2.
   shade=(dx**2+(y-2)**2<6**2)&(lum<125)
   if not (11<=ax<=30 and 12<=ay<=35):continue
   irises.append([ax/2,ay/2,np.ptp(x[lash])+1 if lash.any() else 23,ix,*color(shade,[70,63,53])])
 iris=np.median(irises,axis=0).tolist() if irises else [10.4,12.1,31,-2,69,58,46]
 blush=(abs(x)>46)&(abs(x)<71)&(y>16)&(y<49)&(lum<s-9)&(lum>s-32)&(p[:,:,0]>t['skin'][0]-14)
 blobs=[]
 for a,b in objects(blush,66):
  if np.ptp(a)<9 or np.ptp(b)<8:continue
  blobs.append([float(np.mean(abs(a-130))),float(np.mean(b-80)),float(np.ptp(a)),float(np.ptp(b)),*np.median(p[b,a],axis=0).tolist()])
 cheek=np.median(blobs,axis=0).tolist() if blobs else [56,32,20,16,*np.subtract(t['skin'],[3,16,11])]
 lip=(abs(x)<34)&(abs(y-((t['mouth']-t['eye'])*80/t['gap']))<8)&(lum<s-39)
 dot=None;stud=0
 for a,b in objects(lum<s-30,6):
  if np.ptp(a)>9 or np.ptp(b)>9:continue
  u=(a.mean()-130);v=(b.mean()-80)
  if 76<abs(u)<103 and 17<v<47 and len(a)>20 and lum[b,a].mean()<138:stud=int(np.sign(u))
  if 36<abs(u)<64 and 35<v<58 and 90<lum[b,a].mean()<s-30:dot=[float(u),float(v)]
 # Require two isolated pale drops below the ears, against the hair.
 pale=(lum>200)&(np.ptp(p,axis=2)<46)&(abs(x)>59)&(abs(x)<105)&(y>27)&(y<84)
 drops=bool(min(np.sum(pale&(x>0)),np.sum(pale&(x<0)))>265)
 # Inspect an area below the chin for a compact, centred jewellery detail.
 yy,xx=np.indices(pic.shape[:2])
 du=(xx-t['mx'])/t['gap']*80
 dv=(yy-t['chin'])/t['gap']*80
 chip=(abs(du)<38)&(dv>31)&(dv<96)
 charm=False
 for a,b in objects(chip&(np.ptp(pic,axis=2)<39)&(pic[:,:,1]>158)&(pic[:,:,1]<205),52):
  if (abs(du[b,a].mean())<8 and 7<np.ptp(du[b,a])<21 and 8<np.ptp(dv[b,a])<21 and
     dv[b,a].max()<94 and dv[b,a].min()>44 and dv[b,a].mean()>56):
   row=int(np.median(b))
   edges=skinmap(pic[row-2:row+3])&((abs(du[row-2:row+3])>12)&(abs(du[row-2:row+3])<20))
   charm=bool(edges.sum()>t['gap']*.32)
 return dict(iris=iris,glasses=rim,frame=color(bridge&dark,[60,50,47]),nose=[nh,nw,nd,nb],brow=brow,brows_observed=len(brows),cheek=cheek,lip=color(lip,[188,131,101]),mole=dot,drops=drops,stud=stud,pendant=charm)
