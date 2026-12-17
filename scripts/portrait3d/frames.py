"""Build closed, curved eyewires, bridge, hinges and tapered temple arms."""
import numpy as np
from scipy.interpolate import CubicSpline
from mesh import grid_faces, unit


def glasses(model, r):
    if not r.glasses:
        return
    bold = r.glasses == 'square'
    g = r.gap
    r.rings=[]
    half = (.54 if r.tint else .552)*g
    rx, ry = g*np.array([.44,.289] if r.tint else ([.443,.293] if bold else [.39,.334]))
    width = g*(.041 if r.tint else (.019 if bold else .014))
    col = np.clip(r.frame_color, [39,35,35], [195,170,149])
    y0 = -r.eye-.007
    # Gentle wrap keeps the outer corners close to the temples, while the
    # bridge clears the nose even in a three-quarter view.
    def plane(x):
        return r.depth+.026-.049*(x/(half+rx))**2

    def tube(path, radius, color, closed=False, up=(0.,0.,1.), samples=9):
        radius=np.broadcast_to(radius,(len(path),))
        t=unit(np.roll(path,-1,axis=0)-np.roll(path,1,axis=0)) if closed else unit(np.gradient(path,axis=0))
        u=unit(np.cross(t,up))
        v=unit(np.cross(u,t))
        phi=np.arange(samples)[None,:,None]*(2*np.pi/samples)
        norm=u[:,None,:]*np.cos(phi)+v[:,None,:]*np.sin(phi)
        p=path[:,None,:]+radius[:,None,None]*norm
        value=np.maximum(0,norm@np.array([-.32,.73,.56]))**7
        color=color+value[:,:,None]*[34,31,26]
        f=grid_faces(len(path)+int(closed),samples)%(len(path)*samples)
        a,b,c=p.reshape(-1,3)[f.T]
        if np.sum(np.cross(b-a,c-a)*norm.reshape(-1,3)[f[:,0]])<0:
            f=f[:,::-1]
        model.add(p,f,color)
    # Use a superellipse to blend a slim round wire into a rounded acetate rim.
    theta=np.arange(68)*2*np.pi/68
    def arc(t):
        return np.sign(t)*np.abs(t)**(.563 if bold else 1.)
    for sign in (-1,1):
        x=sign*(half+rx*arc(np.cos(theta)))
        q=arc(np.sin(theta))
        y=y0+ry*q+.010*(abs(x)/g-.5)
        x*=1+(.063 if bold else .006)*q
        r.rings.append(sum(len(v) for v,*_ in model.parts))
        tube(np.column_stack((x,y,plane(x))),width*(1+.255*q),col,True)
        # The front end passes into the rim. Both ends taper inside opaque parts.
        anchor=half+rx
        arm_y=y0+(.056 if bold else .031)
        side=r.width+.02
        z=r.ear_z
        p=np.array([[anchor-.009,arm_y,plane(anchor)+.002],
                    [anchor+.009,arm_y,plane(anchor)-.002],
                    [side,arm_y+.002,plane(anchor)-.052],
                    [side+.011,arm_y+.007,.18],
                    [side+.011,-r.ear_y+.52*r.ear_h,z+.105],
                    [side+.004,-r.ear_y+.44*r.ear_h,z+.024],
                    [side-.017,-r.ear_y+.17*r.ear_h,z-.055]])
        p[:,0]*=sign
        knots=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
        f=np.linspace(0,1,31)
        path=CubicSpline(knots/knots[-1],p,bc_type='natural')(f)
        tube(path,width*np.interp(f,[0,.026,.13,.56,.88,1],[.1,1.28,1.06,.82,.88,.09]),col,up=(0,1,0))
        # Small inset polished pin where the temple hinges.
        t=np.linspace(-1,1,8)
        pin=np.stack([np.full_like(t,sign*(anchor+.003)),arm_y+t*width*.78,
                      np.full_like(t,plane(anchor)+.84*width)],1)
        tube(pin,width*.62*np.sqrt(1-t*t),np.array([186.,161.,112.]),samples=8)
    x=np.linspace(-(half-rx+.006),half-rx+.006,24)
    y=y0+(.036 if bold else .018)+(.006 if bold else .013)*(1-(x/x[-1])**2)
    tube(np.column_stack([x,y,plane(x)+.004*(1-(x/x[-1])**2)]),
         width*np.interp(x/x[-1],[-1,-.9,0,.9,1],[.4,1.1,.89,1.1,.4]),col)
