"""Local checks on the actual head, moving locks and rest-pose sweater."""
import numpy as np


def depth(parts, xy):
    """Largest interpolated Z among all triangles over each sample, including thin locks."""
    result=np.full(len(xy),-np.inf)
    lo,hi=xy.min(0),xy.max(0)
    for v,f,*_ in parts:
        if not len(f) or np.any(v[:,:2].max(0)<lo) or np.any(v[:,:2].min(0)>hi):
            continue
        t=v[f]
        t=t[((t[:,:,:2].max(1)>=lo)&(t[:,:,:2].min(1)<=hi)).all(1)]
        for start in range(0,len(t),512):
            a,b,c=t[start:start+512].transpose(1,0,2)
            u,w=b-a,c-a
            det=u[:,0]*w[:,1]-w[:,0]*u[:,1]
            dx,dy=(xy[:,None,:]-a[None,:,:2]).transpose(2,0,1)
            with np.errstate(invalid='ignore',divide='ignore'):
                i=(dx*w[:,1]-dy*w[:,0])/det
                j=(dy*u[:,0]-dx*u[:,1])/det
                z=a[:,2]+i*u[:,2]+j*w[:,2]
                inside=(i>=-1e-7)&(j>=-1e-7)&(i+j<=1.0000001)&(abs(det)>1e-12)
            result=np.maximum(result,np.where(inside,z,-np.inf).max(1))
    return result


def clear_eyes(model,r):
    hair=model.parts[model.hair_start:model.hair_end]
    patch=np.arange(-2,3)*r.gap*.047
    offsets=np.stack(np.meshgrid(patch,patch),-1).reshape(-1,2)
    probes=np.vstack([offsets+[sign*r.gap*.5,-r.eye-.003] for sign in [-1,1]])
    skin=depth([model.parts[model.face[0]]],probes)
    if not np.isfinite(skin).all():
        raise ValueError('Eye outside face surface')
    for attempt in range(4):
        hits=(depth(hair,probes)>=skin-1e-4).reshape(2,-1)
        if not hits[:,12].any() and hits.sum(1).max()<=3:
            if attempt:
                r.repairs.append('lift-fringe')
            return [int(n) for n in hits.sum(1)]
        if attempt==3:
            raise ValueError('Hair still covers a pupil after adjustment')
        for v,*_ in hair:
            x,y,z=v.T
            reach=np.exp(-((abs(x)-.5*r.gap)/(.57*r.gap))**4-((y+r.eye)/.175)**4)
            y += .065*reach*np.clip((z-r.depth+.185)/.12,0,1)


def clear_sweater(model,r):
    """Estimate the envelope from the actual sweater rings. Leave the nape free."""
    torso=model.parts[model.hair_end][0][:-2].reshape(-1,64,3)
    # The main, monotone panel runs from the hem to the shoulder seam.
    y=torso[:,:,1].mean(1)
    valid=(y>.79*y.max()/1.32)&(y<.92*y.max())
    rows=torso[valid]
    rows=rows[np.argsort(rows[:,:,1].mean(1))]
    levels=rows[:,:,1].mean(1)
    def boundary(v):
        x,h,z=v.T
        rx=np.interp(h,levels,rows[:,:,0].max(1))
        low=np.interp(h,levels,rows[:,:,2].min(1))
        high=np.interp(h,levels,rows[:,:,2].max(1))
        mid=(high+low)*.5
        radius=.5*(high-low)*np.maximum(1-(np.abs(x)/rx)**2.25,0)**(1/2.25)
        # Exclude the neckline and entries beyond the sides of the garment.
        radius *= np.clip((levels[-1]+.013-h)/.024,0,1)*np.clip((h-levels[0]+.02)/.025,0,1)
        return mid,radius
    adjusted=0
    for v,*_ in model.parts[model.hair_start:model.hair_end]:
        if v[:,1].min()>levels[-1]+.013:
            continue
        mid,radius=boundary(v)
        d=v[:,2]-mid
        inside=radius-abs(d)
        if inside.max()<=.004:
            continue
        # Use a soft displacement to keep the thickness of the outermost strands.
        direction=np.where(d>=0,1.,-1.)
        correction=.005*np.logaddexp(0,(inside+.002)/.005)*np.clip(radius/.012,0,1)
        v[:,2]+=correction*direction
        adjusted+=int(np.count_nonzero(inside>.004))
        if np.max(radius-np.abs(v[:,2]-mid))>.004:
            raise ValueError('Hair inside sweater after adjustment')
    if adjusted:
        r.repairs.append('clear-sweater')
    return adjusted


def features(opened,closed,x,y,r):
    """Check visible ink at each pupil and mouth in facial coordinates before packing."""
    if not (np.isfinite(opened).all() and np.isfinite(closed).all()):
        return False
    for sign in (-1,1):
        mask=(abs(x-sign*.5*r.gap)<.18*r.gap)&(abs(y-r.eye)<.145*r.gap)
        if mask.sum()<36:
            return False
        change=abs(opened[mask]-closed[mask]).max(1)
        if np.mean(change>12)<.055 or np.percentile(opened[mask,0],8)>r.skin[0]*.83:
            return False
    mouth=(abs(x)<.49*r.mouth_width)&(abs(y-r.mouth)<.043)
    return bool(mouth.any() and np.ptp(opened[mouth,1])>12)
