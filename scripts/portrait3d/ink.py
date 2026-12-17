"""Recover each mark in head-space, retaining stroke width and highlights.
The signed fields are transient. Only open/closed texture atlases go into the GLB.
"""
import numpy as np
from scipy import ndimage as ndi
from vision import front,objects

def smooth(z):
    t=np.clip(z,0.,1.)
    return t*t*(3.-2.*t)

class Mark:
    def __init__(self,lum,s,x,y,blur=.58,close=False):
        local=np.zeros_like(lum,bool)
        local[y,x]=True
        self.color=np.quantile(lum[local],.22)
        if close:local=ndi.binary_fill_holes(local)
        self.extent=(int(x.min())-130,int(x.max())-130,int(y.min())-80,int(y.max())-80)
        self.cx=.5*(x.max()+x.min())-130
        self.cy=.5*(y.max()+y.min())-80
        self.weight=len(y)/float(np.ptp(x)+1)
        level=np.clip((s-lum)/max(s-self.color,18),0,1)
        alpha=level*ndi.binary_dilation(local,iterations=1)
        if close:alpha[local&(lum>s-30)]=1.
        # Weighted contours preserve antialiasing but don't import RGB pixels.
        self.field=ndi.spline_filter(ndi.gaussian_filter(alpha,blur),order=3)
    def at(self,x,y,threshold=.5,soft=.62):
        level=ndi.map_coordinates(self.field,[80+y,130+x],order=3,mode='constant',prefilter=False)
        return smooth(.5+(level-threshold)/soft)

def trace(pic,t,d):
    p,x,y=front(pic,t)
    lum=p[:,:,1]; s=t['skin'][1];ink={}
    tint=d['glasses']=='tinted'
    eye_limit=min(s-46,158) if not tint else 48
    def region(mask,area=15):
        return list(objects(mask,area))
    for side in (-1,1):
        # Keep only the uninterrupted stroke attached to a pupil. A bridge,
        # a spectacle rim and a strand ending above the eye are separate marks.
        dx=x*side-40
        if not tint:
            for a,b in region((lum<eye_limit)&(dx>-28)&(dx<36)&(abs(y)<21),110):
                u,v=dx[b,a],y[b,a]
                if np.min(u*u+v*v)>17 or min(v)<=-20 or max(v)>=20 or np.ptp(u)>52:continue
                mark=Mark(lum,s,a,b,.59,True)
                u0=u[(v>=0)&(v<=4)&(np.abs(u)<15)]
                if len(u0)<5 or not 11<np.ptp(u0)<31:continue
                mark.rx=.5*np.median([np.ptp(u[(v==row)&(abs(u)<15)])+1 for row in range(0,5) if ((v==row)&(abs(u)<15)).any()])
                mark.ry=.5*(np.ptp(v[abs(u)<=3])+1)
                if not 7<mark.ry<17:continue
                mark.flick=float(np.clip((max(u)-mark.rx)/10,0,1))
                mask=(dx**2+y**2<.94*mark.rx*mark.ry)&(lum>177)
                if 1<=mask.sum()<=64:
                    mark.glint=(float(x[mask].mean()-40*side),float(y[mask].mean()),np.clip(np.sqrt(mask.sum()/np.pi),1.45,3.7))
                else:mark.glint=(-3.,-3.,2.45)
                ink['eye',side]=mark
                break
        # A lens and a brow can touch. Only use a complete stroke and
        # estimate the other from symmetry if the hairstyle covers one side.
        frame=d['glasses']!='none'
        for a,b in region((lum<min(161,s-45))&(dx>-28)&(dx<48)&(y<-15)&(y>-56),29):
            u,v=dx[b,a],y[b,a]
            if not 19<np.ptp(u)<66 or not 2<np.ptp(v)<22:continue
            if min(v)<=-54 or max(v)>(-23 if frame else -17) or not (-12<np.mean(u)<17):continue
            if not 2.65<len(a)/(np.ptp(u)+1)<15:continue
            ink['brow',side]=Mark(lum,s,a,b,.94)
    # A brow can meet hair, or almost touch spectacles. Trace visible
    # interior segments column by column, demanding skin on both sides.
    for side in (-1,1):
        if ('brow',side) in ink:continue
        usable=[]
        for q in np.arange(17,74):
            col=lum[:,130+side*q]
            starts=np.flatnonzero((col[1:]<s-45)&(col[:-1]>=s-45))+1
            for lo in starts:
                if not 30<lo<(53 if d['glasses']!='none' else 59):continue
                ends=np.flatnonzero(col[lo:]>s-39)
                if not len(ends) or not 3<=ends[0]<=14:continue
                hi=lo+ends[0]
                if hi>62 or (d['glasses']!='none' and hi>57):continue
                if np.mean(col[lo-3:lo])<s-23 or np.mean(col[hi:hi+2])<s-30:continue
                usable.append((q,lo,hi))
                break
        if len(usable)<12:continue
        cols,lo,hi=np.array(usable).T
        top=np.median(.5*(lo+hi))
        keep=(abs(.5*(lo+hi)-top)<7)
        cols,lo,hi=cols[keep],lo[keep],hi[keep]
        if len(cols)<12 or np.ptp(cols)>len(cols)*1.55:continue
        center=.5*(lo+hi-1)
        centered=cols-44
        reg=np.array([centered**2,centered,np.ones_like(centered)]).T
        ridge=np.diag([400**2,42**2,0])
        coef=np.linalg.solve(reg.T@reg+ridge,reg.T@center+ridge@np.array([.009,.0,top]))
        left=min(25,cols.min());right=max(62,cols.max())
        q=side*x;v=(q-left)/(right-left)
        axis=np.polyval(coef,q-44)-80
        radius=np.clip(np.median(hi-lo)*.51,1.52,5.6)*(1.1-.26*v-.43*v**5)
        alpha=np.minimum(np.minimum((q-left+2.2)/3.,(right+1.8-q)/4.),radius-abs(y-axis)+.42)
        mark=Mark(lum,s,130+side*cols,np.int32(center))
        mark.field=ndi.spline_filter(ndi.gaussian_filter(smooth(alpha),.84))
        mark.cy=top-80;mark.cx=side*.5*(left+right)
        mark.extent=(int(min(left*side,right*side)),int(max(left*side,right*side)),int(lo.min())-80,int(hi.max())-80)
        mark.weight=float(np.median(hi-lo));mark.partial=True
        ink['brow',side]=mark
    # Capture the entire smile. Its upper and lower boundaries let an
    # open, filled-in smile differ from a thin arc even at equal width.
    ym=(t['mouth']-t['eye'])*80/t['gap']
    for a,b in region((abs(x)<47)&(abs(y-ym)<18)&(lum<s-30),42):
        u,v=x[b,a],y[b,a]
        if np.ptp(u)<22 or abs(np.mean(u))>10 or np.ptp(v)>30:continue
        m=Mark(lum,s,a,b,.64)
        m.width=float(np.ptp(u)+1)
        center=np.percentile(v[abs(u-m.cx)<5],[4,96])
        m.cy=float(np.mean(center))
        m.height=float(np.ptp(center)+1)
        m.fullness=float(np.clip((m.height-4)/6,0,1))
        ink['lips']=m
    for a,b in region((abs(x)<22)&(y>7)&(y<56)&(lum<s-28),20):
        u,v=x[b,a],y[b,a]
        if np.ptp(v)<8 or np.ptp(u)>21 or v.max()>=54 or v.min()<9:continue
        if np.ptp(v)>38 or abs(u.mean())>13:continue
        ink['nose']=Mark(lum,s,a,b,.71)
    return ink

def observations(ink):
    marks={}
    for key,val in ink.items():
        name=key if isinstance(key,str) else key[0]+('_L' if key[1]<0 else '_R')
        marks[name]=dict(bounds=val.extent,weight=round(val.weight,3),partial=bool(getattr(val,"partial",False)))
    return marks
