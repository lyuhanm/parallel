"""Analytic portrait paint driven by measurements and isolated 2D contour fields."""
import numpy as np
from ink import smooth

def gauss(a):
    return np.exp(-a*a)

def softdisk(x,y,w,h):
    return gauss(x/w)*gauss(y/h)

def blend(colors,mask,target):
    colors+=np.clip(mask,0.,1.)[...,None]*(np.asarray(target)-colors)

def edge(d,w=.003):
    return smooth(.5-d/w)

def ellipse(x,y,w,h):
    return np.hypot(x/w,y/h)-1.

def stroke(a,y,x,width,c,alpha=1.):
    blend(a,alpha*edge(np.hypot(x,y)-width),c)

def paint_face(r,x,y,base):
    k=r.gap/80.
    rx,ry,lash,bw,thick,arch,cx,cy=r.pose
    soft=r.soft
    # Gentle peach bounce below the eyes, with edge softness that scales
    # with the measured cheek spots and highlights that follow the bone.
    u=abs(x); v=y-r.eye; stain=r.skin+[4.,-13.,-6.]
    blend(base,softdisk(x,y-.585,.23,.29)*.39,r.skin+[8,7,9])
    cheek=np.clip(cx,.174,.24)
    q=u-cheek;z=v-np.clip(cy,.065,.148)+q*.19
    c=np.clip(.55*r.shadow+.45*np.array([250.,141.,130.]),[212,138,119],[251,184,161])
    blend(base,softdisk(q,z,.086,.052)*(.31+.125*soft),c)
    blend(base,softdisk(q,z,r.blush[0]*1.12,r.blush[1]*1.15)*(.25+.055*soft),c)
    blend(base,softdisk(q-.006,z+.021,.025,.009)*.21*soft,[255,231,208])
    blend(base,softdisk(x,y-.938,.076,.037)*.22,[255.,234.,206.])
    if r.dot is not None:
        dx,dy=r.dot
        stroke(base,x-dx,v-dy,.0061,[159.,104.,84.],.78)

    # Preserve bridge direction and the actual turn of the ink at the tip;
    # on the sides this shading is carried by the raised bridge itself.
    area=(u<.11)&(abs(y-r.nose)<.149)
    a=base[area]; q=x[area]; z=y[area]-r.nose
    blend(a,softdisk(q,z,.049,.029)*.24,[243.,147.,125.])
    blend(a,softdisk(q+.006,z+.018,.017,.010)*.55,[255.,241.,214.])
    if 'nose' in r.ink:
        m=r.ink['nose']
        dy=z/(k*(.94-.19*soft))+m.extent[3]-1.7
        dx=q/(k*(.99-.05*soft))
        turn=m.at(dx,dy,.64,.78)
        opacity=.58-.17*soft+.27*smooth((z+.044)/.035)
        blend(a,turn*opacity,[191.,121.,85.])
    else:
        nx=q*r.flip
        t=np.clip((z+r.nose_height)/r.nose_height,0,1)
        stroke(a,z+r.nose_height*(1-t),nx+.009+.014*t,.0059,[191,128,93],.81)
        stroke(a,z,nx-np.clip(nx,-.023,.009),.0061,[191,128,93],.86)
    base[area]=a

    # Use a separate contour for each smile. The way the lip meets each
    # corner stays in the original drawing, as does a broad or narrow lower lip.
    area=(u<.171)&(abs(y-r.mouth)<.087)
    q=x[area];v=y[area]-r.mouth;a=base[area]
    f=q/(.5*r.mouth_width); t=np.clip(f,-1,1)
    seam=v+r.arc*t*t
    if 'lips' in r.ink:
        m=r.ink['lips']; full=m.fullness
        dy=v/k+m.cy;dx=q/k+m.cx
        smile=m.at(dx,dy,.47,.59)
    else:
        full=.2
        smile=edge(np.hypot(seam,(f-t)*r.mouth_width*.5)-.007)
    rose=np.array([216,116,96])*r.warmth+r.lip*(1-r.warmth)
    blend(a,softdisk(q,seam-.001,.067,.023)*(.15+.17*soft),rose)
    blend(a,softdisk(q,v-.031,.042,.008)*.18,[165,93,77])
    gradient=smooth(.48+seam/(.023+.018*full))
    pigment=rose+(gradient[:,None]-.5)*[40,46,34]+[-4,-3,-2]
    blend(a,smile,pigment)
    blend(a,smile*softdisk(q+.010,seam-.008,.021,.0039)*full*.58,[255,206,176])
    blend(a,smile*(.39+.11*full)*gauss((abs(f)-.94)/.13),[143.,73.,60.])
    base[area]=a
    closed=base.copy()
    for side in (-1,1):
        mask=(abs(x-side*.5*r.gap)<.435*r.gap)&(y>r.brow-.076)&(y<r.eye+.092)
        q=side*x[mask]-.5*r.gap;v=y[mask]-r.eye;a=base[mask]
        b=r.ink.get(('brow',side));s=side
        other=r.ink.get(('brow',-side))
        if b is None or (getattr(b,'partial',False) and other and not getattr(other,'partial',False)):
            s=-side;b=r.ink.get(('brow',s))
        browcol=np.clip(.78*r.browcol+.22*r.hair[1]+[9,4,2],[57,44,38],[148,116,96])
        if b is not None:
            dx=q/(k*.979)+40
            z=(v/k-b.cy)/(.936-.146*soft)+b.cy
            archmask=b.at(s*dx,z,.51,.73)
            distance=(dx-abs(b.cx))/((b.extent[1]-b.extent[0])*.5)
            opacity=.99-.18*smooth((-distance-.35)*1.6)-.13*smooth((distance-.65)*3)
            blend(a,archmask*opacity,browcol)
        else:
            t=np.clip((q-r.off)/(.52*bw),-1,1)
            z=r.brow-r.eye+arch*(t*t-.53)+.001*t
            size=thick*(.421-.061*soft)*(1.08-.20*t-.52*t**4-.265*smooth((t-.61)/.39))
            stroke(a,v-z,q-r.off-t*bw*.52,size,browcol)
        # Subtle colour at the lash line, shared between open and closed lids.
        blend(a,softdisk(q-.007,v+ry*.84,.072,.027)*(.105+.15*soft),[200,114,91])
        blend(a,softdisk(q-.012,v-ry*.95,.055,.009)*(.12+.12*soft),[220,135,115])
        lid=a.copy(); eye=r.ink.get(('eye',side))
        half=np.clip(lash*.51,.037,.072)
        t=np.clip((q-.005)/half,-1.,1.)
        stroke(lid,v-.015+.022*t*t,q-.005-t*half,.0061-.002*t*t,r.iris*.78)
        closed[mask]=lid
        if r.tint:
            blend(a,edge(ellipse(q,v,rx,ry),.07),r.iris)
            base[mask]=a;continue
        # Small intentional lift, limited to leave clearance around frames.
        scale=1.+(.009 if r.glasses else .013)+.025*soft
        if eye:
            ex=eye.rx*k*scale;ey=eye.ry*k*scale
            X=side*(q/(k*scale)+40)
            Y=v/(k*scale)
            # Light detached tips use a lower threshold than ink-dark wings.
            outer=smooth((q/ex-.89)/1.18)
            shape=eye.at(X,Y,.5+(.17 if eye.ry>11 else -.11)*outer,.54)
            glx,gly,glr=np.asarray(eye.glint)*k*scale
        else:
            ex=rx*scale;ey=ry*scale
            shape=edge(ellipse(q,v,ex,ey),.07)
            glx,gly,glr=r.glint,-.25*ey,.23*ex
        U=side*q/ex;V=v/ey
        rad=np.hypot(U,V)
        iris=np.clip(r.iris,[42.,34.,31.],[110,91,70])
        honey=np.clip(iris*[1.29,1.19,1.10]+[26,5,-1],[99,62,41],[161,107,72])
        shadow=iris*[.60,.54,.59]
        tone=shadow+(honey-shadow)*smooth((V+.5)*.76)[:,None]
        # Warm reflected arc, darker limbal rim and the small offset pupil.
        ring=gauss((rad-.71)/.175)*smooth((V-.24)*2.)
        tone+=ring[:,None]*[24.,18.,6.]
        blend(tone,smooth((rad-.70)/.33),shadow)
        blend(tone,edge(np.hypot(U,(V+.071)*.96)-.552,.086),shadow*.79)
        blend(a,shape,tone)
        glow=softdisk(side*q-glx,v-gly,ex*.42,ey*.37)
        blend(a,shape*glow*.34,[255,222,180])
        glr=np.clip(glr,.0055,.0108)
        stroke(a,side*q-glx,v-gly,glr,[255,254,239],shape)
        stroke(a,U*ex-.44*ex,v-.43*ey,.0042,[255,213,168],shape*(.68+.18*soft))
        base[mask]=a
    return base,closed
