"""Short hair inferred in head units from the top and forehead of a drawing."""
import numpy as np
from numpy import sin,cos,pi
from scipy.ndimage import map_coordinates, gaussian_filter1d, uniform_filter1d, label
from scipy.interpolate import PchipInterpolator, CubicSpline


def analyze_short(rgb,geom):
    """Measure and classify the hair occupying the upper part of the head."""
    cx,top,chin,eye,half=map(float,(geom[k] for k in ('cx','top','chin','eye','width')))
    base=np.array(geom['hair'],float)
    h=chin-top
    # All radii and scan lengths are fractions of image-space head height.
    x=np.linspace(-.63,.63,379)
    y=np.linspace(-.04,.69,220)
    Y,X=np.meshgrid(top+y*h,cx+x*h,indexing='ij')
    patch=np.stack([map_coordinates(c,[Y,X],order=1,mode='nearest') for c in np.moveaxis(rgb,-1,0)],axis=-1)
    luma=patch@np.array([.28,.55,.17])
    # Pick the component which covers most of the crown, ignoring shadows on the face.
    shade=luma<np.clip(.58*base.mean()+89,110,144)
    cc,n=label(shade,np.ones((3,3)))
    central=(abs(x[None,:])<.25)&(y[:,None]>.024)&(y[:,None]<.23)
    votes=np.bincount(cc[central].ravel(),minlength=n+1)
    if not votes[1:].any():
        raise ValueError('No visible dark crown above forehead')
    mask=cc==np.argmax(votes[1:])+1
    # A short run of skin ends a lock, even where a lens rim touches the temple.
    body=uniform_filter1d(mask.astype(float),4,axis=0)>.42
    summit=y[np.argmax(body,axis=0)]
    maxline=np.clip((eye-top)/h-.045,.45,.62)
    forehead=uniform_filter1d((~body).astype(float),4,axis=0)>.71
    edge=(y[:,None]>.146)&forehead&(y[:,None]>summit[None,:]+.023)
    line=np.minimum(maxline,np.where(edge.any(0),y[edge.argmax(0)],maxline))
    central=abs(x)<min(.261,.77*half/h)
    X=x[central]
    z=line[central]
    # Width and asymmetry are measured over the upper half, above the ears.
    rows=(y>.085)&(y<.435)
    L=x[mask.argmax(1)]
    R=x[len(x)-1-mask[:,::-1].argmax(1)]
    center=(L+R)*.5
    width=np.percentile((R-L)[rows]*.5,91)
    lead=np.median(center[(y>.025)&(y<.127)])-np.median(center[rows])
    crest=abs(x)<.245
    topcurve=summit[crest]
    edge_energy=np.mean(abs(z-gaussian_filter1d(z,4)))
    notch=gaussian_filter1d(topcurve,1.45)-gaussian_filter1d(topcurve,9)
    notch[:11]=notch[-11:]=0
    split=x[crest][np.argmax(notch)]
    avg=gaussian_filter1d(z,2.2)
    mid=abs(X)<.123
    lo=np.percentile(avg[mid],9)
    Lft,Rgt=(np.percentile(avg[zone],73) for zone in (X<-.116,X>.116))
    deepest=np.percentile(avg,88)
    s=(y>.388)&(y<.473)
    fade=np.percentile(luma[s][mask[s]],65)-base.mean() if mask[s].any() else 0.
    hair=mask&(y[:,None]>.045)&(y[:,None]<.23)&(abs(x[None,:])<.273)
    contrasts=np.percentile(luma[hair],[8,92])
    from scipy.ndimage import gaussian_filter
    bulk=mask&(y[:,None]>.032)&(y[:,None]<.365)&(abs(x[None,:])<.385)
    luma2=np.where(mask,luma,np.median(luma[hair]))
    texture=gaussian_filter(luma2,1.4)-gaussian_filter(luma2,5.2)
    corn=np.mean(abs(texture[bulk]))
    rag=np.mean(abs(np.diff(gaussian_filter1d(topcurve,1.4))))
    strand=np.mean(abs(z[mid]-gaussian_filter1d(z,4)[mid]))
    hot=np.ptp(contrasts)
    # Closely trimmed temples have a lighter band and a flat hairline.
    flat=np.ptp(avg[mid])<.029 and deepest<.343
    slope=np.median(avg[X<-.113])-np.median(avg[X>.113])
    if flat and fade>36:
        variant='fade'
    elif flat and rag>.00145 and hot<10:
        variant='buzz'
    elif corn>2.06 and strand>.005 and width>.433:
        # A full crown is needed in addition to local texture, so thin
        # parted strands do not turn into curls after resampling.
        variant='coils'
    elif lo>.387 or (lo>.310 and strand>.0031 and deepest-lo<.092):
        variant='fringe'
    elif deepest-lo>.094 or max(Lft,Rgt)>.419:
        variant='parted'
    elif abs(slope)>.034 and (lo>.31 or fade>20 or abs(slope)>.074):
        variant='quiff'
    else:
        variant='sweep'
    # Use the visible opening for curtain bangs. On brushed styles a
    # notch in the silhouette locates the division between the two banks.
    strong=(abs(X)<.198)&(avg<lo+.055)
    if strong.any():
        u=X[strong]
        opening=(u.min()+u.max())/2
        span=np.ptp(u)*.5
    else:
        opening,span=0.,.08
    sign=np.sign(split) or np.sign(slope) or 1.
    if variant=='quiff':
        sign=np.sign(slope) or sign
    if variant in ('sweep','quiff'):
        part=sign*np.clip(abs(split)*.83,.086,.153)
    elif variant in ('buzz','fade'):
        part=0.
    elif variant=='fringe':
        part=sign*np.clip(abs(split),.068,.154)
    else:
        part=.8*opening+.2*split
    # Normalize all physical measurements so a second render never
    # needs pixel coordinates or the image.
    def val(v):return round(float(v),5)
    data=lambda v:[val(a) for a in v]
    envelope=(R-L)*.5
    outline=np.interp([.07,.14,.21,.28,.35,.42,.49],y,gaussian_filter1d(envelope,3))
    length=np.interp(np.linspace(-.26,.26,27),X,gaussian_filter1d(z,1.45))
    # Keep the top of the visible cleft separate from its opening on the
    # forehead. A tilted part need not be centred above its lower end.
    certainty=np.clip((np.max(notch)-.005)/.010,0,1)
    cleft=part+certainty*np.clip(split-part,-.098,.098)
    # Recover the sweep of the fringe from the gradient structure tensor.
    dy,dx=np.gradient(gaussian_filter(luma,1.15))
    inside=(y[:,None]>.22)&(y[:,None]<.475)&(abs(x[None,:])<.238)&mask
    bias=np.sum(-2*dx[inside]*dy[inside])/(np.sum(dx[inside]**2+dy[inside]**2)+1e-6)
    return dict(cleft=val(cleft),bias=val(bias),variant=variant,part=val(part),width=val(width),outline=data(outline),
                line=data(length),opening=val(opening),span=val(span),front=val(lo),
                crest=val(np.clip(lead,-.057,.057)),fade=val(np.clip(fade,0,75)),
                texture=val(np.clip(corn/2.65,0,1)),rough=val(np.clip(edge_energy/.014,0,1)),
                rgb=data(np.median(patch[hair],axis=0)))


def auto_short(model, r):
    """Build a single palette part, preserving the face and skinning layout."""
    from mesh import grid_faces, unit
    from portrait import smooth, gauss
    def curve(u,*values):
        return CubicSpline(np.linspace(0.,1.,len(values)),values,bc_type='natural')(u)

    class Cropped:
        def add(self,v,f,c,uv):
            self.vertices.append(v.reshape(-1,3))
            self.faces.append(f+self.n)
            self.colors.append(np.broadcast_to(c,v.shape).reshape(-1,3))
            self.uv.append(np.broadcast_to(uv,v.shape[:2]).ravel())
            self.n += v.size//3

        def flush(self):
            from fibre_atlas import install
            coords={len(self.fig.parts):np.concatenate(self.uv)}
            self.fig.add(np.vstack(self.vertices),np.vstack(self.faces),np.vstack(self.colors))
            strength=.72+.32*self.cut['texture'] if not self.clip else .54
            install(self.fig,coords,self.base,strength,cap=True)

        def lock(self,p,n,width,thick,phase,tone,cols=11,split=1,tip=.85):
            # Preserve the roll of each combed section even near the part.
            # Dense cuts plus the rims can exceed 3 MB even with compressed
            # atlases. Keep the same locks and endpoints, sampling the main
            # curves a little less often. Fine splits already use those rows.
            rows=len(p)
            if self.full and self.r.glasses and cols>4:
                rows-=rows//8
            u=np.linspace(0,1,rows)
            arc=np.r_[0.,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
            def comb(field):
                t=np.stack([np.interp(u*arc[-1],arc,v) for v in field.T],1)
                return gaussian_filter1d(t,1.04,axis=0,mode='nearest')
            p,n=comb(p),unit(comb(n))
            tang=unit(np.gradient(p,axis=0))
            cross=unit(gaussian_filter1d(np.cross(n,tang),.62,axis=0))
            up=unit(np.cross(tang,cross))
            bell=np.maximum(0.,sin(pi*u))**.59
            scale=bell*(1.27-.50*u)*(1-.68*smooth((u-tip+.12)/(1.12-tip)))
            w = width*scale
            d = thick*bell*(1.19-.56*u)*.90
            # More subdivisions on the visible side than on the buried underside.
            crest=np.linspace(0,pi,cols-2)
            angle=(np.r_[crest,pi*1.33,pi*1.67] if cols>4 else np.arange(4)*pi*.5)[None,:]
            a,b=cos(angle),sin(angle)
            k=sin(phase)*.18
            v=p[:,None,:]+cross[:,None,:]*(w[:,None]*a)[...,None]
            v+=up[:,None,:]*(d[:,None]*b*(1+k*a))[...,None]
            streak=(.37*cos(phase+14*a)+.23*sin(phase*2+7*a))*np.maximum(0,b)
            sheen=gauss((u[:,None]-.49-.082*cos(phase)-a*.052)/.166)
            light=(-.54+.77*b + .09*a + streak)*(.59+.41*bell[:,None])
            light+=(.43+.14*cos(phase*3))*sheen+.18*cos(phase)+tone
            light-=.37*(1-bell[:,None])
            if cols==4:
                light=.45*light+(.13+.09*cos(phase)+.53*sheen)*bell[:,None]
            if self.full:
                # A broad soft reflection follows the turn of the lock rather
                # than a stripe of highlights at a fixed height.
                crest=np.clip(b,0,1)
                gleam=gauss((u[:,None]-.53-.073*a-.086*sin(phase))/.116)
                colorband=.30*gauss((a+.18+.13*cos(phase))/.39)+.23*gauss((a-.5)/.17)
                light=(-.68+.76*b+.17*a+.17*cos(phase)+tone)
                light=light+(colorband+.66*gleam+.19*sheen+.42*streak)*crest
                light-=.26*(1-bell[:,None])
                if cols==4:light=.55*light+.39*bell[:,None]
                light=np.maximum(-.98,light)
            # Bend the comb lines with the lock rather than projecting them
            # across the head. At the tip all lines meet the same vertex.
            seed=phase+.37*len(self.vertices)
            span=min(width*725.,85.)
            start=600+328*sin(seed*1.73)
            r=u[:,None]
            uu=start+span*(a+(.077*sin(4*r+phase)+.035*cos(6*r-seed))*(1-a*a))
            soft=np.maximum(b,0)*bell[:,None]
            gleam=gauss((r-.51-.087*cos(phase)-.073*a)/.086)
            wave=a+.098*sin(4*r+phase)
            light=light+soft*(.24*gleam+.16*cos(10*wave+phase)-.12*cos(18*wave-seed))
            self.add(v, grid_faces(len(p),cols), self.base+self.shine*light[...,None],uu)
            # Thin, tapered accents stay on their original section. The outer
            # layer of the section also receives its own longitudinal highlight.
            if cols>=9 and width>.038:
                j=np.arange(len(v))
                anchor=.5+.208*sin(phase)+.096*sin(phase+4*u)
                qi=anchor*(cols-3)
                low=qi.astype(int)
                path=v[j,low]+(v[j,low+1]-v[j,low])*(qi-low)[:,None]
                spread=(.0019+.0006*sin(phase))*bell**1.65
                center=path+up*(.002-.008*(1-bell)**2)[:,None]
                strip=center[:,None,:]+(cross*spread[:,None])[:,None,:]*np.array([1.,-1.])[None,:,None]
                glow=(.45+.39*sin(phase*1.8)+.72*gauss((u-.45-.12*sin(phase))/.21))*bell-.19*(1-bell)
                if self.full:
                    glow=.22+bell*(.33+.43*cos(phase)+.96*gauss((u-.46)/.12))
                color=self.base+self.shine*glow[:,None,None]
                self.add(strip,grid_faces(len(v),2,loop=False),color,start+np.array([[0.,2.]]))
            # Short tapered secondary locks separate gently along the
            # forehead. Leave the eye line and glasses clear. A shaped tip
            # has a rounded cross section and keeps its own rim in profile.
            if cols==12 or (cols==10 and width>.047 and sin(phase)>.27):
                side=1. if cos(phase*2.31)>.0 else -1.
                offset=side*(.50+.15*sin(phase+u*3.87))
                end=smooth((u-.59)/.41)
                fade=smooth((u-.19)/.4)*smooth((1-u)/.29)**.49
                shift=w*offset+side*end*width*(.285+.102*cos(phase))
                lift=d*np.sqrt(1-offset**2)+.003*fade-.012*(1-u)**4
                path=p+cross*shift[:,None]+up*lift[:,None]
                path+=tang*(end*(.003+.013*sin(phase*2.76)))[:,None]
                path[:,1]=np.maximum(path[:,1],-self.r.eye+.056)
                size=width*(.116+.024*cos(phase*2.72))*fade
                arc4=np.arange(4)[None,:]*(pi*.5)
                mini=path[:,None,:]+size[:,None,None]*(
                    cross[:,None,:]*cos(arc4)[...,None]+
                    .58*up[:,None,:]*sin(arc4)[...,None])
                tone=.21+.224*sin(phase)+.5*sin(arc4)+.55*gauss((r-.57)/.143)
                self.add(mini,grid_faces(len(p),4),self.base+self.shine*tone[...,None],
                         start+span*side*.55+4.*cos(arc4))
            # Sister strands run down the parent, leaving its outline at the tip.
            for i in range(split):
                sign=(1 if sin(phase)>.0 else -1)*(1 if i==0 else -1)
                offset=sign*(.43+.22*cos(phase+3*u)+.18*sin(phase*2))
                tail=smooth((u-.53)/.47)
                shift=offset*w+sign*tail*width*(.42+.31*cos(phase+i))
                q=p+cross*shift[:,None]+up*(d*np.sqrt(1-offset**2)+.003*bell-.012*(1-u)**5)[:,None]
                q+=tang*(tail*(.013+.018*sin(phase*2+i)))[:,None]
                fine=width*(.068+.043*(1+cos(phase*4+i)))
                self.lock(q,up,fine,.50*fine,phase+i+1.0,tone+.25,4,0,.77)


        def __init__(self,fig,r):
            self.fig,self.r=fig,r
            self.vertices, self.faces, self.colors, self.uv = [],[],[],[]
            self.n=0
            self.cut=c=r.cut
            self.variant=c['variant']
            self.clip = self.variant=='buzz'
            self.quiff = self.variant=='quiff'
            self.reverse=c['part']<0 and self.variant in ('sweep','quiff')
            self.edge=np.asarray(c['line'],float)
            if self.reverse:
                self.edge=self.edge[::-1]
            self.base = np.array(c['rgb'],float)*(.946 if self.clip else .88)
            self.shine = np.array([20.,18.,17.])*(.76+.41*c['texture'])
            # Use the facial cross sections, so that the close cut has no skin gap.
            skull = fig.parts[fig.face[0]][0].reshape(102,149,3)
            y = -skull[:,74,1]
            self.head = PchipInterpolator(y,np.stack([skull[:,:,0].max(1),skull[:,:,2].max(1),
                                                     skull[:,:,2].min(1)],axis=1))
            self.mid = np.argmax(skull[50,:,0])
            self.axis = PchipInterpolator(y,skull[:,self.mid,2])
            h=np.array([0,.019,.055,.108,.169,.24,.295,.37,.45,.53,.6,.7,.8,.874])
            rx=np.array([0,.116,.199,.265,.315,.349,.365,.371,.364,.349,.33,.284,.22,.14])
            if self.quiff:
                rx+=np.array([0,.007,.011,.017,.020,.014,.006,.005,0,0,0,0,0,0])
            elif not self.clip:
                rx+=np.array([0,.021,.030,.029,.027,.024,.022,.014,.009,0,0,0,0,0])
            rz=np.array([.03,.156,.23,.304,.348,.375,.385,.389,.389,.379,.35,.304,.24,.18])
            zb=-np.array([-.03,.106,.177,.24,.289,.327,.345,.359,.355,.336,.308,.25,.174,.116])
            self.core=PchipInterpolator(h,np.stack([rx,rz,zb],1))
            self.part=abs(c['part'])/.286
            self.full=self.variant in ('parted','fringe','coils')
            if self.full:
                self.base=np.array(c['rgb'])*[.942,.924,.943]
                self.shine=np.array([24.,22.,21.])*(.95+.22*c['texture'])
                self.cleft=c.get('cleft',c['part'])
            self.band=min(c['front'],.40)
            self.volume=np.clip((c['width']-.406)/.085,0,1)
            self.scan=np.linspace(-.26,.26,len(self.edge))

        def rim(self,a):
            aa=abs(a)
            # Filter small spikes out of the skin contact edge; they are
            # modelled as separate locks above the core.
            x=.345*sin(a)
            line=np.interp(x,self.scan,gaussian_filter1d(self.edge,1.5))
            if self.full:
                measured=np.interp(x,self.scan,gaussian_filter1d(self.edge,1.12))
                # Pull the cap up under falling locks. The exposed opening
                # follows the skin boundary, including its small centre dip.
                fall=smooth((measured-self.band-.009)/.082)
                line=measured-(.002+.051*fall)
                line=np.minimum(line,self.band+.088+.024*smooth((aa-.58)/.2))
                line+=.0026*sin(31*a+.8)+.0019*sin(76*a+.57)
                if self.variant=='fringe':
                    line=np.minimum(line,measured-.053)
                if self.variant=='coils':
                    line-=.013
            elif self.clip:
                line-=.017
            elif self.variant=='fade':
                line-=.004
            else:
                line=np.minimum(line,self.band+.068)-.009
            # Keep the temple high over the ears and extend a slim sideburn in front.
            edge=.408+.070*smooth((aa-.94)/.306)
            ear=self.r.ear_y-.122
            front=line+(edge-line)*smooth((aa-.694)/.307)
            base=front+(ear-front)*smooth((aa-1.012)/.323)
            base+=(self.r.eye+.028-ear)*gauss((aa-1.359)/.091)
            if self.full:
                base-=.022*gauss((aa-1.35)/.083)
                base+=.012*gauss((aa-1.367)/.043)
            return base+(.755+.041*gauss((aa-pi)/.65)-ear)*smooth((aa-1.862)/.846)

        def scalp(self,a,h,lift=0):
            h=np.maximum(h,0.)
            w,f,b=np.moveaxis(self.core(h),-1,0)
            x,front,back=np.moveaxis(self.head(np.maximum(h,.080)), -1,0)
            mid=self.axis(np.maximum(h,.080))
            # A graduated cut fits just outside the skull above both ears.
            band=smooth((h-.28)/.195)
            side=.011+.011*(1-band)
            w=np.maximum(w,x+side)
            w=np.where(h<.076,self.core(h)[...,0],w)
            w+=(x+side-w)*band
            # Keep the upper temple volume seen in the reference below
            # the widest section. Narrow cuts still follow the ear.
            if not self.clip:
                w+=.014*smooth((self.cut['width']-.35)/.07)*gauss((h-.473)/.093)
            b=np.minimum(b,back-.025)
            b=np.where(h<.08,self.core(h)[...,2],b)
            f=np.maximum(f,front+.016)
            f=np.where(h<.08,self.core(h)[...,1],f)
            if self.clip:
                f+=(front+.013-f)*smooth((h-.128)/.154)
            m=(f+b)*.5+(mid-(f+b)*.5)*smooth((h-.199)/.208)
            q,p=sin(a),cos(a)
            X,Z=w*q,m+p*np.where(p>=0,(f-m)*(1+.125*q*q*p),m-b)
            # Fit the drawn crown width with a margin for the combed surface.
            shape=self.cut['outline']
            target=np.interp(h,[.07,.14,.21,.28,.35,.42,.49],shape)
            margin=.008 if self.clip else .041 if self.full else .026
            adjust=np.clip(target-w-margin,-.032,.048)*smooth(h/.103)*smooth((.513-h)/.122)
            X+=adjust*q
            offset=self.cut['crest']*(-1 if self.reverse else 1)
            X+=offset*smooth((.28-h)/.205)
            if self.full:
                Z+=(.012+.023*self.volume)*smooth((.506-h)/.18)*smooth(h/.14)*p
            if self.full:
                # Two softly lifted banks and a real recession at the cleft.
                delta=X-self.cleft
                h=h+.017*gauss(delta/.054)*gauss(h/.12)*smooth((Z+.16)/.18)
                if self.variant!='fringe':
                    h=h-.009*gauss((abs(delta)-.14)/.095)*gauss(h/.15)
                else:
                    h=h+.005*cos(32*X+.7)*gauss(h/.12)
            n=unit(np.stack([X,.406-h,Z-.024],-1))
            return np.stack([X,-h,Z],-1)+n*np.asarray(lift)[...,None],n

        def cap(self):
            a=np.linspace(-pi,pi,210 if self.clip else 160,endpoint=False)[None,:]
            t=np.linspace(0,1,110 if self.clip else 44)[:,None]
            h=self.rim(a)*t**1.39
            v,n=self.scalp(a,h)
            if self.clip:
                x,y,z=np.moveaxis(v,-1,0)
                theta=np.arctan2(x,.399+y)
                # Serrated upper contour, with staggered ridges running backwards.
                phi=theta*61-1.12*sin(7*theta)+.59*sin(16*theta+1.8)-3*z+1.23*sin(32*z+11*theta)
                ridge=.5+.40*sin(phi)+.15*sin(2*phi+.4)
                relief=(.003+.011*gauss((z-.041)/.102))*smooth((.387+y)/.148)
                ridge+=.113*sin(127*z-35*theta)+.059*cos(201*x-49*y-113*z)
                v+=n*(relief*ridge)[...,None]
                v[:,:,0]+=relief*ridge*.72*cos(theta)
                v[:,:,1]+=relief*ridge*.25*sin(theta)
            # A narrow bevel disappears into the real scalp at the hairline.
            inner=v[-1]*[.805,1,.805]+[0,.042,.008]
            v=np.vstack((v,(.94*v[-1]+.06*inner)[None],(.76*v[-1]+.24*inner)[None],inner[None]))
            x,y,z=np.moveaxis(v,-1,0)
            side=smooth((abs(a)-.84)/.46)
            fade=smooth((-y-.245)/.16)*side
            grain=sin(37*a-7*y)+.54*cos(48*a+8*y)
            light=1+.023*grain+.143*smooth((-y-.17)/.113)-.05*smooth((-y-.57)/.18)
            shade=1-.08*smooth((-y-.39)/.32)
            if self.full:
                shade+=.03*cos(a*27+y*6)*smooth((-y-.25)/.18)
            color=self.base*(light*shade)[...,None]+fade[...,None]*[5,4,3]
            if self.full:
                distance=self.rim(a)+y
                color+=self.shine*(.18*sin(39*a+19*y)-.55+.50*smooth((.073-distance)/.086))[...,None]
            if self.clip:
                rise=self.rim(a)+y
                shape=.052+.016*cos(57*a+17*y)+.012*sin(98*a-8*y)
                edge=smooth((shape-rise+.013)/.025)*(1-side)
                color=color*.935+edge[...,None]*[13.,12.,10.]
            color+=fade[...,None]*max(0.,self.cut['fade']-6.)*np.array([1.24,1.02,.95])
            # A folded chart keeps both seams continuous even on a close crop.
            az=a+.024*sin(3*a+6*y)+.039*sin(2*a-4*y)
            drift=.004*sin(89*y+az*9) if self.clip else .103*y
            uu=91+51*np.arcsin(sin(6*(az+drift)))
            self.add(v,grid_faces(*v.shape[:2])[:,::-1],color,uu)

        def comb(self):
            u=np.linspace(0,1,19)
            # The longer bank sweeps to the viewer's left. On the high
            # quiff its lower edge dips over the temple.
            for i in range(12):
                q=i/11
                phase=2.4*i
                a=curve(u,self.part+.083,self.part+.004,.088-.24*q,-.61-.226*q,-1.20-.593*q)
                height=.264-.142*q
                if self.quiff:
                    h=curve(u,height,.208-.110*q,.202-.151*q,.276-.203*q,.365-.258*q)
                else:
                    h=curve(u,height+.021,.256-.172*q,.238-.166*q,.239-.168*q,.335-.213*q)
                h+=.012*sin(phase+4*u)*sin(pi*u)
                lift=curve(u,-.024,.012,.025+.017*cos(phase),.021,.042+.012*cos(phase))
                if not self.quiff:
                    a=curve(u,.37-.124*cos(phase),.276-.045*cos(phase),.048-.24*q,-.573-.35*q,-1.26-.63*q)
                    h=curve(u,.284-.064*q,.261-.100*q,.243-.154*q,.224-.179*q,.352-.263*q)
                    h+=.013*sin(phase+3.89*u)*sin(pi*u)
                    lift=curve(u,-.018,.014,.025+.014*cos(phase),.019,.037+.016*cos(phase))
                h+=(self.band-(.248 if self.quiff else .287))*(1-q)**1.25
                p,n=self.scalp(a,h,lift)
                self.lock(p,n,.034+.006*cos(phase),.016,phase,.004,10,1 if i%3==0 else 0)
            for i in range(7):
                q=i/6
                phase=2.399*i
                a=curve(u,self.part-.044,self.part+.23,.879+.224*q,1.22+.37*q,1.57+.63*q)
                h=curve(u,.237-.103*q,.200-.070*q,.219-.104*q,.261-.102*q,.368-.163*q)
                p,n=self.scalp(a,h,curve(u,-.012,.012,.017,.015,.024+.013*cos(phase)))
                self.lock(p,n,.037,.016,phase,-.083,10,0)
            # The crest lifts away from the part, with a short counter-sweep.
            for i in range(7):
                q=i/6
                a=curve(u,.679,.664,.437,.111,-.142-.312*q)
                if self.quiff:
                    h=curve(u,.166,.097,.063,.029,.031)+.076*q
                    lift=curve(u,-.013,.017,.038,.048,.046+.017*cos(i*2.39))
                else:
                    h=curve(u,.188,.143,.088,.053,.066)+.067*q
                    lift=curve(u,-.013,.017,.029,.040,.039+.013*cos(i*2.39))
                p,n=self.scalp(a,h,lift)
                self.lock(p,n,.026+.017*q,.017,i*2.39,.154,9,0)
            if self.quiff:
                for i in range(2):
                    a=curve(u,.638,.83,.971,1.18,1.43)
                    h=curve(u,.194,.166,.134,.113,.101)+.014*i
                    p,n=self.scalp(a,h,curve(u,-.012,.017,.028,.037,.048))
                    self.lock(p,n,.014,.010,i*2.39,.038,9,0)
            # A few tapered breaks at the hairline keep the part open and high.
            if not self.quiff:
                # Lift the lower roots straight off the brow, curving out over the left temple.
                for i in range(11):
                    phase=2.399*i
                    q=i/10
                    a0=self.part*.79-.808*q
                    a=curve(u,a0+.061,a0-.156,a0-.445,-.869-.191*q,-1.374-.067*q)
                    h=curve(u,self.rim(a0)-.012,.238+.045*q,.175+.073*q,.183+.053*q,.254+.073*q)
                    lift=curve(u,-.009,.019,.031+.012*cos(phase),.024,.024+.014*sin(phase))
                    p,n=self.scalp(a,h,lift)
                    self.lock(p,n,.025+.007*sin(phase),.014,phase,.102,10,0)
            for i in range(10):
                a=self.part+.135-.078*i
                phi=2.397*i
                end=self.rim(a)+(.021 if i<4 and not self.quiff else .004)+.008*sin(phi)
                h=.173+(end-.173)*u
                angle=a+(.198 if i<4 else -.172)*(1-u)
                p,n=self.scalp(angle,h,curve(u,-.016,.008,.014,.008,.001))
                self.lock(p,n,.018+.004*cos(phi),.008,phi,-.08,7,0)

        def back(self):
            for layer in range(2):
                u=np.linspace(0,1,13)
                for i,a in enumerate(np.linspace(1.20,2*pi-1.20,22 if self.full else 29)):
                    phi=2.39*i-.72*layer
                    aa=(a+pi)%(2*pi)-pi
                    side=smooth((2.64-abs(aa))/1.03)
                    start=.037+.15*layer+.018*cos(phi)
                    end=.277+.183*layer-.141*layer*side+.041*cos(phi)
                    if self.full:
                        end+=.10*layer+.025
                    h=start+(end-start)*u
                    angle=aa-(.334*np.sign(aa)*side+.24*(1-side))*(1-u)+.025*layer
                    lift=curve(u,-.013,.003,.010,.012,.015+.009*cos(phi))
                    p,n=self.scalp(angle,h,lift)
                    self.lock(p,n,.047+.010*sin(phi),.015 if self.full else .010,phi,-.014,8,0)
            if self.full:
                for i,a in enumerate(np.linspace(1.41,4.87,20)):
                    phi=2.39*i
                    side=np.sign(pi-a)
                    end=min(self.rim((a+pi)%(2*pi)-pi),.737+.041*sin(phi))
                    angle=a-(.23*side+.117*cos(phi))*(1-u)+.087*sin(pi*u)
                    p,n=self.scalp(angle,.302+(end-.302)*u,curve(u,-.013,.005,.011,.016,.014))
                    self.lock(p,n,.053+.014*cos(phi),.017,phi,-.115,7,0)
            # Feathered points above the ear.
            u=np.linspace(0,1,11)
            for s in (-1,1):
                for i in range(4 if self.full else 9):
                    h=.203+.014*i
                    a=s*curve(u,.90,1.132,1.456,1.692)
                    p,n=self.scalp(a,h-.053*sin(pi*u)+.012*u,-.012+.015*sin(pi*u)+.014*u)
                    self.lock(p,n,.020,.012,2.38*i,-.17,7,0)

        def fringe_tip(self,x):
            # Follow the actual outer locks of the scanned fringe, allowing
            # the temples to extend below the eyebrow line.
            e=np.interp(x,self.scan,self.edge)
            return min(e,self.r.eye-.075+.059*smooth((abs(x)-.197)/.098))

        def banks(self,rolled=False):
            # The two banks of hair leave the part in shallow arcs and sweep
            # backward. Start on the front surface instead of at the pole.
            u=np.linspace(0.,1.,19)
            for s in (-1,1):
                for i in range(6):
                    q=i/5
                    ph=2.399*i+s*.66
                    root=self.cleft/(.307-.114*q)
                    a=curve(u,root,root+s*.34,s*(.98+.21*q),s*(1.42+.14*q),s*(1.62+.55*q))
                    h=curve(u,.235-.178*q,.158-.135*q,.176-.147*q,.254-.172*q,.399-.213*q)
                    h+=.008*cos(ph+5*u)*sin(pi*u)
                    lift=curve(u,-.019,.011,.020+.009*sin(ph),.025,.015+.007*cos(ph))
                    if rolled:
                        h+=.025*sin(6*u+ph)*sin(pi*u)
                        lift+=.012*sin(pi*u)
                    p,n=self.scalp(a,h,lift)
                    self.lock(p,n,.057+.005*sin(ph),.024+.005*cos(ph),ph,.11,10,0)
                # One light flick above the crown changes the silhouette.
                for i in range(2):
                    ph=s*1.77+2.37*i
                    h=curve(u,.101,.041,.022,.036,.095+.039*sin(ph))
                    a=curve(u,self.cleft/.236,self.cleft/.215+s*.132,s*.84,s*1.25,s*(1.56+.27*cos(ph)))
                    p,n=self.scalp(a,h,curve(u,-.023,.014,.028,.034,.033+.021*sin(ph)))
                    self.lock(p,n,.031+.009*cos(ph),.013,ph,.064,9,0)

        def curtains(self):
            c=self.cut
            self.banks()
            opening=c['opening']
            u=np.linspace(0.,1.,23)
            if self.variant=='fringe':
                # One family of overlapping crescent-shaped side bangs. Use
                # the sign of the photographed edge flow to choose a side.
                direction=np.sign(c.get('bias',0)) if abs(c.get('bias',0))>.10 else -np.sign(c['part'])
                for i in range(13):
                    q=i/12
                    ph=i*2.399+c['part']*12
                    x=direction*(.311-.624*q+.009*sin(ph))
                    a1=np.arcsin(np.clip(x/.39,-.96,.96))
                    a0=self.cleft/.292+.34*a1
                    a=curve(u,a0,a0*.76+.14*a1-.13*direction,
                            .60*a1+.29*a0-.221*direction,a1-(.129+.055*sin(ph))*direction,a1)
                    end=self.fringe_tip(x)-.007+.017*cos(ph)
                    h=curve(u,.045+.042*q,.127,.213,.309,end)
                    if c['front']>.412:
                        h=curve(u,.047+.037*q,.171,.304,.418,end)
                    lift=curve(u,-.012,.020+.005*sin(ph),.036+.010*cos(ph),.034+.008*sin(ph),.008)
                    p,n=self.scalp(a,h,lift)
                    self.lock(p,n,.066+.012*sin(ph),.022+.002*cos(ph),ph,.105,12,0,.90)
                return
            # The visible left/right margins of the forehead are measured
            # independently rather than mirroring one preset bank.
            for s in (-1,1):
                edge=opening+s*max(.016,c['span']*.91)
                depth=s*(s*.325-edge)
                for i in range(7):
                    q=i/6
                    ph=i*2.399+s*1.41+opening*23
                    x=edge+s*depth*q+.008*sin(ph)
                    stop=np.arcsin(np.clip(x/.387,-.96,.96))
                    stop+=s*(.057*sin(ph)+.058*(q-.56))
                    start=self.cleft/.309+s*(.025+.026*q)
                    bend=(.084+.076*c['rough'])*sin(ph)*.39
                    a=curve(u,start,.72*start+.32*stop+s*(.063+.098*q),
                            .28*start+.78*stop+s*(.069+.107*q)+bend,
                            stop+s*(.048+.046*q-.073*sin(ph)),stop)
                    low=self.fringe_tip(x)-.006+.008*sin(ph)
                    high=.116-.037*q+.009*sin(ph)
                    h=curve(u,high,high-.018+.035*(1-q),
                            .518*low+.021-.033*q,.74*low-.013*q,low)
                    lift=curve(u,-.019,.021,.037+.010*sin(ph),.032+.009*cos(ph),.005)
                    p,n=self.scalp(a,h,lift)
                    self.lock(p,n,.052+.008*q+.012*sin(ph),.018+.004*cos(ph),ph,.084,12,i==2,.89)
                # Flow out from the measured forehead margin into the same
                # banks as the outside wave. Keep the roots sunk in the cap.
                for i in range(7):
                    ph=2.399*i+s
                    q=i/6
                    x=opening+s*c['span']*(q*.94+.02)
                    a0=np.arcsin(x/.349)
                    h0=self.rim(a0)+.006+.002*cos(ph)
                    end=np.arcsin(s*.75)+.342*s*(1-q)
                    a=curve(u,a0,a0+s*.061,a0+s*.278,a0+s*.631,end)
                    h=curve(u,h0,h0-.058,h0-.111,h0-.077,h0-.018)
                    p,n=self.scalp(a,h,curve(u,-.011,.007+.005*cos(ph),.015,.018,.005))
                    self.lock(p,n,.029+.009*cos(ph),.011,ph,-.055,9,0)
                for i in range(2):
                    ph=s*1.49+i*1.765
                    x=opening+s*(.013+.007*i)
                    a0=np.arcsin(x/.35)
                    a=curve(u,a0,a0+s*.119,a0+s*.435,a0+s*.679,a0+s*.907)
                    h0=self.rim(a0)-.015*i
                    h=curve(u,h0-.024,h0-.092,h0-.145,h0-.123,h0-.013)
                    p,n=self.scalp(a,h,curve(u,-.012,.009,.025,.023,.003))
                    self.lock(p,n,.034+.013*i,.013,ph,-.026,10,0)
                for i in range(2):
                    phi=s*1.48+i*2.399
                    x=edge+s*(.012+.013*i)
                    end=self.fringe_tip(x)+.006+.022*sin(phi)
                    theta=np.arcsin(x/.387)
                    a=curve(u,self.cleft/.34,theta,theta+s*.041,theta-s*.036,theta+s*.014)
                    h=curve(u,.137,.185,.24,.289+.084*(end-.29),end)
                    p,n=self.scalp(a,h,curve(u,-.019,.017,.039,.041,.012))
                    self.lock(p,n,.016+.005*i,.008,phi,.18,8,0)

        def curled(self):
            self.banks(True)
            c=self.cut
            u=np.linspace(0.,1.,23)
            # Rounded C-shaped sections turn out at the sides. Vary their
            # height and width while sharing a main direction on each bank.
            # Skip alternating cells. Staggered roots and irregular turning
            # angles keep the two banks from reading as repeating plaits.
            density=c['rough']
            for s in (-1,1):
                for k,count in enumerate([5,5,4]):
                    for i in range(count):
                        ph=2.399*i+1.97*k+1.04*s+2.4*c['bias']
                        base=self.cleft/.38+s*(-.083+.321*i+.064*k+.073*sin(ph))
                        high=.078+.069*k+.025*sin(ph)
                        wind=s*(.247+.103*sin(ph)-.047*k)
                        angle=base+wind*(.62-.89*cos((4.17+.63*sin(ph))*u+.38)+.33*u)
                        h=high+(.148+.032*cos(ph))*u+.032*sin(4.09*u-.92)
                        h+=.024*sin(2*pi*u+ph)*sin(pi*u)
                        h+=.038*cos(ph)*smooth(u)
                        lift=curve(u,-.008,.021,.047+.011*cos(ph),.039+.009*sin(ph),.008)
                        p,n=self.scalp(angle,h,lift)
                        self.lock(p,n,.047+.012*sin(ph),.015+.004*cos(ph),ph,.02,11,(i+k)%2,.75)
                        if (i+k)%2==0:
                            a=angle+s*(.014+.081*sin(pi*u))-.089*s*u**3
                            p,n=self.scalp(a,h-.002-.014*sin(pi*u),lift-.005+.009*smooth(u))
                            self.lock(p,n,.013+.004*cos(ph),.008,ph+1.8,.091,8,0,.72)
            # A single free curl falls where the drawing dips most deeply.
            inside=abs(self.scan)<.144
            idx=np.argmax(gaussian_filter1d(self.edge,1)[inside])
            x=self.scan[inside][idx]
            turn=np.sign(x-c['opening']) or 1
            for i in range(2):
                a0=x/.383
                a=curve(u,self.cleft/.30,a0-.11*turn,a0-.06*turn,a0+.09*turn,a0+.018*turn)-.084*i*turn
                h=curve(u,.174,.254,.329,.392,self.fringe_tip(x)+.041-.045*i)
                p,n=self.scalp(a,h,curve(u,-.018,.079,.086,.059,.009))
                self.lock(p,n,.032-.011*i,.016,2.39*i,.19,11,0)

        def brush(self):
            # Short strokes grow away from the forehead and back over the crown.
            u=np.linspace(0,1,14)
            for layer in range(2):
                for i,a in enumerate(np.linspace(-1.43,1.43,26)):
                    phase=2.386*i+1.63*layer
                    hi=.051+.021*cos(phase)+.089*layer
                    low=.225+.018*cos(phase)+.031*abs(a)-.064*(1-layer)
                    h=low+(hi-low)*u+.012*sin(phase)*sin(pi*u)
                    angle=a+.56*u-.17+.14*sin(phase)*sin(pi*u)
                    lift=curve(u,-.025,-.007,.003,.010,.016+.007*sin(phase))
                    p,n=self.scalp(angle,h,lift)
                    self.lock(p,n,.039+.012*sin(phase),.011,phase,.096,9,0)

        def build(self):
            self.cap()
            if not self.clip:
                self.back()
                if self.variant=='coils':
                    self.curled()
                elif self.variant=='fade':
                    self.brush()
                elif self.full:
                    self.curtains()
                else:
                    self.comb()
            if self.reverse:
                for points in self.vertices:
                    points[:,0]*=-1
                self.faces=[f[:,::-1] for f in self.faces]
            self.flush()

    Cropped(model,r).build()
