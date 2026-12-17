"""Infer and reconstruct a long hairstyle from a single segmented front view.

Image analysis is independent of the rendering pipeline. Coordinates in the cut
are normalized by the distance from the highest hair pixel to the chin.
"""
import numpy as np
from scipy import ndimage as ndi
from scipy.interpolate import CubicSpline,PchipInterpolator


def analyze_long(rgb,geom):
    """Measure side curtains, face opening, hem and the shape of each shoulder lock."""
    pic=np.asarray(rgb,float)
    if not geom or 'cx' not in geom:
        return {'is_long':False,'variant':'unresolved'}
    top=float(geom['top'])
    h=max(1.,float(geom['chin'])-top)
    cx=float(geom['cx'])
    width=float(geom['width'])/h
    eye=(float(geom['eye'])-top)/h
    hair=np.array(geom['hair'],float)
    # Work in a shared sampling frame, independent of source resolution.
    rate=240
    x=np.arange(-178,179)/rate
    y=np.arange(452)/rate
    px=np.rint(cx+x*h).astype(int)
    py=np.rint(top+y*h).astype(int)
    valid=((py>=0)&(py<len(pic)))[:,None]&((px>=0)&(px<pic.shape[1]))
    sample=pic[py.clip(0,len(pic)-1)[:,None],px.clip(0,pic.shape[1]-1)]
    # Reject non-facial drawings where the patch below the eyes contains no
    # paired skin fields rather than treating light background as pale hair.
    if np.mean(hair)>160:
        r,g,b=np.moveaxis(sample,-1,0)
        cheek=(abs(x)[None,:]<width*.74)&(y[:,None]>eye+.055)&(y[:,None]<eye+.157)
        if not cheek.any() or np.mean(((r>g+11)&(g>b+7))[cheek])<.49:
            return {'is_long':False,'variant':'unresolved'}
    ink=(np.linalg.norm(sample-hair,axis=2)<59)&valid
    ink=ndi.binary_closing(ink,structure=np.ones((2,2)))
    # Require consistent hair on the two sides of the jaw. Narrow locks,
    # unlike a full fall, can indicate that the hair is tied behind the head.
    sidebands=[]
    for s in (-1,1):
        cols=(s*x>.61*width)&(s*x<2.1*width)
        rows=(y>max(.86,eye+.19))&(y<1.)
        spans=ink[rows][:,cols].sum(1)/rate
        sidebands.append(np.median(spans))
    broad=max(sidebands)>.072 and min(sidebands)>.038
    tied=not broad and min(sidebands)>.009
    if not (broad or tied):
        return {'is_long':False,'variant':'short'}
    # The first clear band below the crown is skin. Scanning down avoids
    # picking up eyebrows, eyeglass rims or dark eyes as part of the fringe.
    cols=np.flatnonzero(abs(x)<width*.84)
    field=ink[:,cols]
    clear=ndi.minimum_filter1d((~field).astype(float),5,axis=0)
    ok=(y[:,None]>.13)&(clear>.9)
    line=ndi.gaussian_filter1d(np.minimum(y[np.argmax(ok,axis=0)],eye),1.4)
    xx=x[cols]
    middle=abs(xx)<.54*width
    full=np.median(line[abs(xx)<width*.265])>eye-.141
    seam=middle&(line<line[middle].min()+.004)
    part=float(np.median(xx[seam]))
    peak=float(np.min(line[middle]))
    if full:
        part=0.
        peak=float(np.median(line[abs(xx)<width*.265]))
    # Disjoint additional locks below a shallow part are a side fringe.
    side_fall=[]
    for s in [-1,1]:
        rows=(y>max(peak+.074,.274))&(y<eye-.14)
        inside=(xx-part)*s>.016
        strip=field[rows][:,inside]
        pieces=((~strip[:,:-1])&strip[:,1:]).sum(1)+strip[:,0].astype(int)
        side_fall.append(float(np.mean(pieces>=2)) if len(pieces) else 0.)
    sidebang=0 if full or tied or max(side_fall)<.40 else (-1 if side_fall[0]>side_fall[1] else 1)
    sides=[]
    for s in (-1,1):
        xx2=x*s
        indices=np.flatnonzero((xx2>.05)&(xx2<.71))[::s]
        a=ink[:,indices]
        axis=xx2[indices]
        inner=np.where(a.any(1),axis[a.argmax(1)],.8)
        outer=np.where(a.any(1),axis[-1-a[:,::-1].argmax(1)],0)
        low=(y>1.215)&(y<1.48)
        front=bool(np.mean((inner[low]<.385)&(a[low].sum(1)>6))>.27)
        lower=np.flatnonzero((a[:,axis<.52].sum(1)>4)&(y>.78))
        end=float(y[lower[-1]]) if len(lower) else 1.
        # Infer visible silhouette change, discounting isolated thin flyaways.
        thick=ndi.binary_opening(a,structure=np.ones((3,9)))
        edge=ndi.gaussian_filter1d(np.where(thick.any(1),axis[-1-thick[:,::-1].argmax(1)],0),4.)
        # S bends reverse direction at least once between ear and shoulder.
        curve=edge[(y>.655)&(y<1.113)]
        reversal=np.sum(abs(np.diff(curve)))-abs(curve[-1]-curve[0])
        waviness=min(.21,max(reversal,np.ptp(curve)*.46))
        if front:
            hem=edge[(y>1.198)&(y<1.47)]
            waviness=max(waviness,.81*(hem[-1]-hem.min()))
        floaters=a & (axis[None,:]>(edge[:,None]+.029))
        loose=np.mean(floaters[(y>.565)&(y<.81)].any(1))
        # Exposed ear skin is exterior to the temple and warmer than hair.
        red,green,blue=np.moveaxis(sample,-1,0)
        ear=(red>175)&(red-green>13)&(green-blue>4)
        area=(xx2>width*.958)&(xx2<width+.083)
        exposed=np.mean(ear[(y>eye-.02)&(y<eye+.133)][:,area])
        # Use the front silhouette as a lateral guide at chest and shoulder.
        profile=[]
        for level in [.86,1.,1.16,1.29,1.435,1.55]:
            rows=np.flatnonzero((abs(y-level)<.025)&(outer>inner))
            if len(rows)<3:continue
            lo,hi=np.median(inner[rows]),np.median(outer[rows])
            if level>1.2 and lo>.436:continue
            profile.append([round(level,3),round(float(lo),3),round(float(hi),3)])
        sides.append(dict(front=front,ear=bool(exposed>.128),loose=bool(loose>.28),
                          curve=round(float(waviness),3),end=round(end,3),profile=profile))
    asym=sides[0]['front']!=sides[1]['front']
    curves=[s['curve'] for s in sides]
    # With a straight fall a turned head can cause one stepped edge.
    # Require some bend on both sides or a distinct one-shoulder wave.
    wave=(max(curves)>.104 and min(curves)>.045) or (asym and sum(curves)>.12)
    variant='tied' if tied else ('waves' if wave else 'straight')
    # Extend partially visible hair by a third of a head when the lower edge
    # intersects the circular portrait crop. Natural tips stay at their level.
    end=max(s['end'] for s in sides)
    hem=ink&(y[:,None]>max(1.32,end-.107))
    outside=(np.linalg.norm(sample-np.mean(pic[:4,:4],axis=(0,1)),axis=2)<19)|(~valid)
    cropped=(np.count_nonzero(hem&ndi.binary_dilation(outside,iterations=4))>18)
    length=np.clip(end+(.32 if cropped else .052),1.29,2.26)
    if not any(s['front'] for s in sides) and not tied:
        length=max(length,1.65)
    outline=[round(float(np.interp(v,xx,line)),3) for v in np.linspace(-.234,.234,15)]
    return dict(is_long=True,variant=variant,part=round(part,4),hairline=round(peak,4),
                fringe='full' if full else ('side' if sidebang else 'open'),bang_sign=sidebang,
                sides=sides,outline=outline,length=round(float(length),3))


def curve(u,points):
    return CubicSpline(np.linspace(0.,1.,len(points)),points,bc_type='natural')(u)


class PortraitFlow:
    def __init__(self,model,r):
        self.m,self.r=model,r
        self.cut=r.cut
        self.wave=self.cut['variant']=='waves'
        self.tied=self.cut['variant']=='tied'
        self.bob=False
        self.part=self.cut['part']
        self.base=np.asarray(r.hair[1],float)*[.95,.936,.921]
        self.rng=np.random.default_rng(51)
        self.coords={}

    def side(self,s):
        return self.cut['sides'][int(s>0)]

    def fibres(self):
        from fibre_atlas import install
        install(self.m,self.coords,self.base,.86 if self.wave else .79)

    def cap(self):
        a=np.arange(64)[None,:]*(np.pi/32)-np.pi
        rim=.195+.246*smooth((abs(a)-.24)/1.0)+.441*smooth((abs(a)-1.25)/.88)
        y=.037+(rim-.037)*np.linspace(0,1,25)[:,None]**1.43
        profile=PchipInterpolator([.037,.084,.17,.25,.36,.48,.65,.89,1.12],np.array([
            [0,.036,.036],[.427,.226,-.157],[.73,.337,-.264],[.88,.376,-.333],
            [.98,.398,-.373],[1,.405,-.391],[.95,.341,-.373],[.74,.176,-.321],[.44,.010,-.25]]))
        w,front,back=np.moveaxis(profile(y),-1,0)
        x=w*(self.r.width+.041)*np.sin(a)
        z=.5*(front+back+(front-back)*np.cos(a))
        shape=np.stack([x,-y,z],-1)
        shape=np.vstack([shape,(shape[-1]*[.73,1.,.72]+[0,.026,0])[None]])
        self.m.add(shape,grid_faces(*shape.shape[:2])[:,::-1],self.base*.81)

    def bundle(self,p,out,width,depth,tone,cols=10):
        # Flatten the front of a lock and keep the underneath dark. Use the
        # same frame over its entire length, including the shoulder bend.
        tangent=unit(np.gradient(p,axis=0))
        lateral=unit(np.cross(out,tangent))
        normal=unit(np.cross(tangent,lateral))
        a=np.arange(cols)[None,:]*2*np.pi/cols
        s,d=np.cos(a),np.sin(a)
        u=np.linspace(0,1,len(p))[:,None]
        seed=self.rng.uniform(-3.,3.)
        h=-p[:,1,None]
        twist=.16*np.sin(6*u+seed)
        section=s+twist*(1-s*s)
        shape=p[:,None,:]+lateral[:,None,:]*(width[:,None]*section)[:,:,None]
        shape+=normal[:,None,:]*(depth[:,None]*d*np.maximum(.1,1-.22*s*s))[:,:,None]
        if len(p)>30 and cols>=6:
            relaxed=ndi.gaussian_filter1d(shape,1.04,axis=0,mode='nearest')
            weight=(.69*smooth(u/.12)*smooth((1-u)/.125))[:,:,None]
            shape+=weight*(relaxed-shape)
        highlight=.126*gauss((h-.30+.053*s+.024*seed)/.097)+.055*gauss((h-.99+.064*s)/.17)
        value=tone+.14*d-.077*s*s+.043*np.sin(6*u+seed)+highlight
        value-=.121*gauss(u/.064)+.040*gauss((u-1)/.11)
        value+=.087*gauss((s-.30-.18*np.sin(4*u+seed))/.31)*np.maximum(d,0)
        # The reflection rolls around the shoulder and splits as the tip
        # bends. Keep the inner face of the same lock in shadow.
        crest=np.maximum(d,0)
        line=s+.21*np.sin(5.3*u+seed)
        value+=crest*(.079*gauss((line+.38)/.19)-.05*gauss((line+.09)/.15))
        value+=.13*crest*gauss((h-1.235+.104*s+.057*seed)/.103)
        dark=self.base.mean()<90
        tint=(self.base+[15,13,11]) if dark else self.base
        color=self.base+tint*(value[:,:,None]-1)
        if not dark:
            color-=np.maximum(0.,color-219)*.72+9
        span=min(134.,np.max(width)*690)
        start=self.rng.uniform(10+span,1014-span)
        self.coords[len(self.m.parts)]=(start+span*(section+.032*np.sin(u*9+seed))).ravel()
        chest=smooth((-shape[:,:,1]-.855)/.48) if not self.bob else np.zeros_like(value)
        self.m.add(shape,grid_faces(len(p),cols),color,{'Head':1-chest,'Chest':chest})
        return normal,lateral

    def lock(self,p,n,width,depth,tone=1.,cols=12):
        normal,lat=self.bundle(p,n,width,depth,tone,cols)
        v,f,c,w=self.m.parts[-1]
        # Broad, close tones and a few narrow highlights in the source artwork.
        c=(.858*c+.142*self.base) if self.wave else (.52*c+.48*self.base)
        self.m.parts[-1]=v,f,c,w
        return normal,lat

    def temple(self,s,i):
        u=np.linspace(0,1,39)
        q=i/4
        root=self.part*s
        if root<0:
            x=[root-.013,root+.070,.037,.145,.238,.309,.374,.410,.407,.397]
            y=[.229,.241,.274,.351,.452,.558,.598,.650,.763,.864]
            z=[.319,.368,.388,.379,.332,.240,.136,.011,-.120,-.184]
            if self.wave:
                x=[root-.012,root+.088,.046,.139,.212,.302,.374,.411,.400,.390]
                y=[.212,.191,.215,.282,.408,.519,.571,.644,.729,.851]
                z=[.313,.348,.376,.383,.341,.255,.144,.013,-.121,-.19]
        else:
            x=[root-.012,root+.024,.189,.247,.284,.314,.353,.404,.410,.413]
            y=[.224,.263,.325,.407,.486,.574,.617,.659,.765,.874]
            z=[.316,.365,.362,.328,.260,.195,.124,.024,-.083,-.159]
            if self.wave:
                x=[root-.011,.145,.207,.257,.298,.324,.365,.409,.415,.399]
                y=[.212,.251,.288,.359,.447,.519,.554,.620,.693,.805]
                z=[.311,.348,.329,.271,.224,.165,.081,-.010,-.137,-.2]
        x,y,z=curve(u,x),curve(u,y),curve(u,z)
        x+=(root-np.sign(root or 1)*.098)*curve(u,[0.,0.,.61,.36,.17,0,0,0,0,0])
        if self.cut['fringe']!='full':
            # Measure where the clean forehead gives way to hair. Offset a
            # soft shell from that line to account for the lock's thickness.
            measured=np.interp(s*x,np.linspace(-.234,.234,15),self.cut['outline'])
            predicted=y+.028
            offset=np.clip(measured-predicted,-.072,.071)
            blend=.06 if self.cut['fringe']=='side' else .56
            y+=blend*ndi.gaussian_filter1d(offset,1.55)*smooth((.52-u)/.2)
        else:
            y+=.047*smooth((.6-u)/.23)
        width_fit=self.r.width-.318
        x+=width_fit*smooth((u-.25)/.297)
        y+=(self.r.ear_y-.692)*smooth((u-.441)/.239)
        if self.tied:
            x-=.033*smooth((u-.26)/.337)
        if not self.side(s)['ear']:
            z+=.121*gauss((u-.74)/.166)
        x+=q*curve(u,[0,.016,.056,.075,.054,.019,.007,.010,.015,.019])
        y-=q*curve(u,[.116,.127,.129,.141,.127,.094,.065,.035,.039,.053])
        z-=q*curve(u,[.152,.125,.112,.119,.132,.172,.159,.121,.088,.061])
        # Fan both sides out from a shared narrow parting. Each root begins
        # slightly inside the other bank to cover the cap between layers.
        at_root=1-smooth(u/.231)
        seam=self.part*s-.024+.557*u
        x+=at_root*(seam-x)
        z+=at_root*(.344+.414*u-.093*q-z)
        x-=.016*gauss(u/.118)
        x+=s*.008*gauss(u/.23)
        y+=.014*gauss((u-.134)/.19)
        z+=.022*gauss((u-.127)/.112)
        # Curve the temples over the ears instead of forming a straight rim.
        x+=(-.008+.044*q)*gauss((u-.523)/.146)
        y+=.011*gauss((u-.603)/.126)
        x+=.009*gauss((u-.431)/.21)
        z+=.013*q*gauss((u-.487)/.156)
        if s<0:
            y-=.014*np.sin(np.pi*u)*q
        # Complete the arc behind the ear before it merges into the long hair.
        turn=smooth((u-.673)/.253)
        x+=turn*((.382+.017*q)-x)
        z+=turn*((-.197-.039*q)-z)
        y+=turn*.036
        if self.tied:
            z-=turn*.072
            x-=turn*.216
            y-=turn*.174
        n=unit(np.stack([s*smooth((u-.19)/.51),.74*(1-smooth(u/.54)),1-1.51*smooth((u-.29)/.6)],1))
        p=np.stack([s*x,-y,z],1)
        taper=smooth(u/.091)**.42*smooth((1-u)/.211)**.43
        width=(.035+.018*q+.013*gauss((u-.53)/.21))*taper
        width*=1-.18*gauss((u-.678)/.111)
        depth=(.019+.015*q)*taper
        normal,lat=self.lock(p,n,width,depth,.988+.046*np.sin(1.6*i+s))
        if i==2:
            gloss=p+normal*(depth+.002*taper)[:,None]
            self.lock(gloss,n,.011*taper,.003*taper,1.123,8)
        if i==0 and self.wave:
            # Follow the fine edge to the notch at the front of the ear.
            k=np.linspace(0.,1.,23)
            bx=curve(k,[.257,.277,.303,.312,.317,.321])
            by=curve(k,[.416,.457,.517,.574,.616,.644])
            bz=curve(k,[.261,.245,.205,.153,.112,.082])
            if s<0:
                by+=.013
            by-=.012
            p=np.stack([s*bx,-by,bz],1)
            n=unit(np.stack([s*(.73+.19*k),.08-.22*k,.81-.45*k],1))
            taper=np.sin(np.pi*k)**.69
            self.lock(p,n,.016*taper,.009*taper,.922,8)
        if not i and self.side(s)['loose'] and not self.tied:
            # A single loose curve outside the ear on the exposed side.
            x=curve(u,[.285,.352,.399,.468,.506,.498,.441,.389])
            y=curve(u,[.355,.42,.498,.592,.699,.797,.866,.934])
            z=curve(u,[.201,.155,.103,.062,.019,-.041,-.138,-.236])
            p=np.stack([s*x,-y,z],1)
            taper=np.sin(np.pi*u)**.78
            self.lock(p,unit(np.stack([s*.77+0*u,.13-.15*u,1-.65*u],1)),.012*taper,.009*taper,1.046,8)

    def fall(self,s,i,count):
        b=i/(count-.5)
        arch=1.2+1.942*b
        root=self.part*(1-b**2)*s
        z0=.248-.465*b
        top=.041+1.38*(z0-.015)**2+.62*root**2
        high=.033 if self.wave and s*self.part>0 else 0
        w=self.r.width+(.094 if self.wave else .104)
        reach=w*np.sin(arch)
        back=np.cos(arch)
        y=[top,top-.011,top+.022,top+.102,.338,.465,.568,.683,.785,.894,1.022,1.16,1.301,1.496,1.685,1.904,2.175]
        x=[root-.016,root+.054,root*.82+.158*(1-b**3),root*.39+.742*reach,.94*reach,reach,reach,reach,reach]
        z=[z0,z0+.021*(1-2*b),z0+.029*(1-2*b),.358*back+.111*(1-b)**2,
           .43*back+.061*(1-b)**2,.456*back-.02,.447*back-.069,.433*back-.13,.43*back-.126]
        y[:5]=np.array(y[:5])+high*np.array([.4,1,.93,.61,.21])
        swept=not self.side(s)['front'] or self.tied
        first=0 if swept else 3
        front=i<first
        ph=2.412*i+s*.978
        if i<4:
            y[6]=min(self.r.ear_y-.111,.548 if self.wave else .58)
            y[7]=self.r.ear_y-.016
            y[8]=min(.861,self.r.ear_y+.078)
            x[6:9]=np.array(x[6:9])+(.003 if not self.wave else .012*s)*np.array([.41,1,.88])
            z[6:9]=np.array(z[6:9])-.104*(1-i/4)*np.array([.84,1.84,1.77])
        if front:
            t=i/2
            if self.wave:
                x.extend([.338+.097*t,.261+.179*t,.206+.183*t,.177+.167*t,.181+.143*t,.259+.117*t,.217+.186*t,.190+.22*t])
            elif s<0:
                x.extend([.363+.082*t,.294+.148*t,.245+.177*t,.228+.191*t,.220+.216*t,.186+.259*t,.188+.251*t,.198+.233*t])
            else:
                x.extend([.351+.079*t,.317+.106*t,.275+.139*t,.219+.172*t,.175+.195*t,.227+.216*t,.314+.182*t,.286+.171*t])
            z.extend([-.031-.091*t,.158-.096*t,.336-.096*t,.46-.093*t,.485-.054*t,.492-.039*t,.469-.048*t,.447-.039*t])
        else:
            t=1-(i-first+.5)/(count-first)
            side=.555 if not self.wave else (.564 if swept else .508)
            x.extend([.64*reach+.185*t,t*.53,t*side,t*side,t*.531,t*.476,t*.453,t*.423])
            z.extend([-.489+.322*t*t,-.499+.267*t*t,-.485+.178*t*t,-.475+.127*t*t,-.463+.089*t*t,-.448+.083*t*t,-.427+.071*t*t,-.418+.039*t*t])
        q=np.array([-.22,-.119,.007,.179]+y[4:])
        end=self.cut['length']+.042*np.sin(ph)-.067*t
        u=np.linspace(q[0],end,54)
        y,x,z=CubicSpline(q,np.stack([y,x,z],1),bc_type='natural')(u).T
        h=smooth((y-.63)/.31)
        x+=h*(.011*np.sin(4.38*y+ph)+.007*np.cos(5.36*y-.5*i))
        if self.wave and not front:
            x+=h*t*(.046*np.sin(7.53*y+.352*i-.21*s))
            z+=h*.034*np.cos(8.14*y+.38*i)
        if not front:
            x-=.037*b**7*h
        else:
            x+=.012*gauss((y-.79)/.083)
            if not self.wave and s>0:
                x-=.043*(1-t)*gauss((y-1.455)/.174)
                x+=np.interp(t,[0,.5,1],[-.011,.020,.012])*gauss((y-1.463)/.127)
            elif not self.wave and s<0:
                x-=.043*t*gauss((y-1.422)/.227)
        profile=np.array(self.side(s)['profile'])
        if len(profile)>1:
            at,inner,outer=profile.T
            if front:
                measured=np.interp(y,at,inner*(1-t)+outer*t)+.058*(1-2*t)
                strength=smooth((y-1.05)/.24)*smooth((1.94-y)/.46)
                x+=strength*.73*np.clip(measured-x,-.159,.151)
                if self.wave:
                    x+=.031*np.sin(11.27*y+.84*i-.48*s)*smooth((y-.791)/.476)
                    z+=.022*np.sin(12.94*y+.69*i)*smooth((y-1.295)/.26)
            else:
                spread=np.interp(y,at,outer)-.534
                x+=.49*t*spread*gauss((y-1.074)/.28)
                if not any(side['front'] for side in self.cut['sides']):
                    x+=t*(.094*smooth((y-.932)/.631)-.083*gauss((y-1.143)/.224))
        p=np.stack([s*x,-y,z],1)
        n=np.stack([s*np.sin(arch)+0*u,1.84*smooth((.351-u)/.482),back+0*u],1)
        turn=smooth((y-.70)/.511)[:,None]
        target=[s*(t-.46)*.64,0,1] if front else [s*.69*t,0,-1]
        n=unit(n*(1-turn)+turn*target)
        if front:
            # Bend at the ear gradually, avoiding a folded outer seam.
            smooth_p=ndi.gaussian_filter1d(p,1.27,axis=0)
            p+=(smooth_p-p)*(.72*gauss((y-.743)/.171))[:,None]
        taper=smooth((u+.22)/.124)**.41*smooth((end-u)/.261)**.41
        width=np.interp(u,[-.22,.03,.22,.51,.74,.928,1.291,1.617,2.15],[.049,.079,.094,.09,.088,.121,.106,.095,.085])
        if front:
            width*=1-.40*gauss((y-.74)/.123)
            if s>0 and not self.wave:
                width*=1-.32*gauss((y-1.497)/.126)
        depth=np.interp(u,[-.22,.026,.287,.521,.692,.957,1.32,2.15],[.026,.037,.043,.046,.039,.062,.042,.034])
        if front:
            width*=1-.21*gauss((y-1.364)/.317)
        normal,lat=self.lock(p,n,width*taper,depth*taper,.979+.068*np.sin(ph))
        if i in (0,2,5,8):
            ribbon=p+normal*((depth+.002)*taper)[:,None]+lat*(width*.28*np.sin(4*u+ph)*taper)[:,None]
            self.lock(ribbon,n,.014*taper,.005*taper,1.131,7)

    def bangs(self):
        u=np.linspace(0.,1.,25)
        u[-3:]=[.961,.992,1.]
        full=self.cut['fringe']=='full'
        sign=self.cut['bang_sign']
        count=16 if full else 4
        for i in range(count):
            b=i/(count-1)
            ph=i*2.46
            if full:
                tip=.48*(b-.5)
                tip+=.012*np.sin(ph)
                end=min(self.cut['hairline'],self.r.eye-.073)+.009*np.sin(ph)
                x=curve(u,[tip*.24,tip*.52,tip*.81-.01,tip-.007,tip])
                width=.032+.002*np.sin(ph)
                z0=.181
            else:
                tip=sign*(.168+.113*b)
                end=min(self.r.eye-.073,self.r.brow+.023+.032*b)
                start=self.part
                x=curve(u,[start,start+sign*.021,start*.62+tip*.28,tip*.548,tip])
                width=.019+.009*np.sin(ph+.73)
                z0=.237
            y=curve(u,[.077,.158,.273,.384,end])
            z=curve(u,[z0,.31,.399,.425,.392])-.124*(x/.31)**2
            n=unit(np.stack([x*1.8,.99-u,1+0*u],1))
            taper=smooth(u/.32)**.56*smooth((1-u)/(.133 if full else .389))**(.191 if full else .69)
            self.lock(np.stack([x,-y,z],1),n,width*taper,.014*taper,.99+.029*np.sin(ph),8)

    def gather(self,s,i):
        # The parting converges at the back of the neck. A compact low tail is
        # inferred from the two fine locks and the absence of hair at the chest.
        b=i/9.5
        u=np.linspace(0.,1.,41)
        a=1.049+2.093*b
        w=self.r.width+.058
        x=w*np.sin(a)
        root=s*self.part*(1-b**2)
        z=.247-.446*b
        h=.046+1.4*(z-.015)**2
        xx=curve(u,[root-.017,root+.077,root*.37+x*.62,x*.91,x,x*.993,x*.868,x*.48,x*.18,.015])
        y=curve(u,[h,h-.012,h+.053,.271,.397,.497,.584,.682,.766,.818])
        zz=curve(u,[z,z+.022*(1-2*b),z+.051*(1-2*b),.394*np.cos(a)+.039*(1-b),.399*np.cos(a),
                    .43*np.cos(a)-.031,.347*np.cos(a)-.128,.217*np.cos(a)-.248,.079*np.cos(a)-.361,-.431])
        n=unit(np.stack([s*np.sin(a)*(1-u*u),1.68*smooth((.57-u)/.52),np.cos(a)-u**2],1))
        tap=smooth(u/.104)**.41*smooth((1-u)/.203)**.46
        self.lock(np.stack([s*xx,-y,zz],1),n,.082*tap,.031*tap,.963+.037*np.cos(i),10)
        if i>3:return
        if i<2:
            x=curve(u,[s*self.part,.138,.236,.306,.348,.343,.310,.251])
            y=curve(u,[.184,.288,.413,.536,.682,.818,.928,1.012])
            zz=curve(u,[.28,.403,.329,.237,.194,.193,.196,.214])
            x+=i*.029*smooth(u/.72)
            tap=np.sin(np.pi*u)**.72
            n=unit(np.stack([s*u,.71-u,1+0*u],1))
            self.lock(np.stack([s*x,-y,zz],1),n,.019*(1-.76*i)*tap,.011*tap,1.03,8)
        angle=(i+.5)*np.pi/4
        radius=curve(u,[.023,.061,.087,.094,.069,.043,.018])
        xx=radius*s*np.sin(angle)+.026*np.sin(6*u+i*.26)
        yy=.745+(.714+.057*np.sin(i+s))*u
        zz=curve(u,[-.379,-.462,-.511,-.538,-.549,-.542,-.493])+radius*np.cos(angle)
        n=unit(np.stack([s*np.sin(angle)+0*u,.37-u*.24,np.cos(angle)+0*u],1))
        tap=smooth(u/.16)**.41*smooth((1-u)/.25)**.51
        self.lock(np.stack([xx,-yy,zz],1),n,.059*tap,.043*tap,.95+.047*np.cos(i),10)

    def build(self):
        self.cap()
        # The root of the off-centre part is covered by both front sections.
        # Set the underlying cap back inside the hair at this point.
        vx,vy,vz=self.m.parts[-1][0].T
        front=smooth((vz-.074)/.169)
        lift=np.clip(self.cut["hairline"]-.218,0,.051)
        vy-=lift*front*smooth((-vy-.121)/.067)
        vz-=.013*front
        # The underside meets the nape above the turn of the jaw.
        vy+=.185*smooth((-vy-.564)/.334)
        vz-=.097*smooth((-vy-.556)/.136)*smooth((-vz+.02)/.13)
        for s in (-1,1):
            if self.tied:
                for i in range(10):
                    self.gather(s,i)
            else:
                for i in range(11):
                    self.fall(s,i,11)
            for i in range(5):
                self.temple(s,i)
        if self.cut['fringe'] in ('full','side'):
            self.bangs()
        self.fibres()



class SilkFlow(PortraitFlow):
    """A smooth parted front carried over the ears into locks at the nape."""

    def __init__(self,m,r):
        super().__init__(m,r)
        self.base=np.array(r.hair[1],float)*[1.013,.966,.933]+[6.,1.,0.]
        self.part=float(np.clip(self.part,-.139,.139))

    def crown(self,s):
        # Rows follow the hair from the parting to the nape. Columns join
        # adjacent streamlines continuously over the dome, including the part.
        w=self.r.width-.32
        e=self.r.ear_y-.68
        root=s*self.part
        peak=np.clip(self.cut['hairline'],.178,.286)
        if self.cut['fringe']=='full':peak=.251
        # Lift on the wider bank depends on the lateral displacement of the part.
        lift=np.clip(-root*.193,-.012,.021)
        X=np.array([
            [0,0,0,0,0,0,0],
            [.046,.054,.058,.061,.062,.057,0],
            [.126,.141,.152,.155,.145,.109,0],
            [.204,.225,.251,.265,.237,.167,0],
            [.261,.283,.322,.351,.317,.208,0],
            [.298,.33,.376,.404,.353,.228,0],
            [.332,.366,.411,.423,.364,.233,0],
            [.368,.398,.429,.419,.359,.226,0],
            [.39,.415,.436,.409,.344,.209,0],
            [.393,.427,.435,.389,.314,.175,0],
            [.389,.422,.431,.374,.292,.157,0],
            [.373,.406,.42,.366,.287,.154,0]])
        U=np.array([0,.057,.14,.24,.343,.445,.528,.602,.681,.781,.895,1.])
        Q=np.array([0,.134,.298,.474,.666,.853,1.])
        Y=np.array([
            [.234,.133,.058,.026,.057,.137,.231],
            [.247,.127,.048,.009,.049,.137,.262],
            [.297,.156,.067,.021,.069,.169,.299],
            [.364,.223,.123,.083,.131,.231,.347],
            [.443,.318,.219,.176,.224,.314,.415],
            [.498,.409,.322,.293,.331,.407,.478],
            [.535,.478,.418,.405,.435,.486,.536],
            [.562,.536,.499,.488,.51,.545,.586],
            [.594,.587,.575,.569,.591,.614,.642],
            [.67,.662,.656,.653,.662,.684,.707],
            [.777,.771,.765,.761,.767,.78,.797],
            [.892,.892,.884,.877,.887,.899,.902]])
        Z=np.array([
            [.348,.321,.217,.048,-.141,-.292,-.375],
            [.377,.335,.221,.041,-.146,-.296,-.391],
            [.39,.341,.223,.037,-.157,-.307,-.411],
            [.361,.324,.212,.029,-.169,-.325,-.432],
            [.308,.285,.189,.014,-.189,-.351,-.448],
            [.242,.226,.149,-.016,-.223,-.375,-.464],
            [.164,.151,.09,-.069,-.261,-.394,-.477],
            [.079,.069,.016,-.132,-.297,-.421,-.492],
            [.001,-.009,-.066,-.193,-.331,-.443,-.505],
            [-.067,-.095,-.154,-.254,-.37,-.462,-.517],
            [-.101,-.147,-.211,-.304,-.412,-.481,-.524],
            [-.139,-.179,-.241,-.332,-.429,-.491,-.531]])
        u,q=U[:,None],Q[None,:]
        # The part curves gently back towards the centre. Both banks share
        # exactly the same boundary and the same slope behind the crown.
        X+=root*(1-smooth(u/.453))*(1-smooth((q-.19)/.741))
        X+=.008*gauss((u-.469)/.153)*gauss(q/.232)*smooth(u/.4)
        X+=w*smooth(u/.42)*(1-smooth((q-.44)/.56))
        Y+=e*smooth((u-.277)/.29)
        Y-=lift*gauss((u-.16)/.16)*smooth(u/.1)
        Y+=(peak-.234)*gauss(u/.242)*gauss(q/.199)
        # Use the measured front edge, omitting the thin root slit.
        if self.cut['fringe']=='open':
            yy=np.interp(s*X[:,0],np.linspace(-.234,.234,15),self.cut['outline'])
            dy=np.clip(yy-Y[:,0],-.047,.05)*smooth((U-.034)/.086)*smooth((.364-U)/.121)
            Y+=dy[:,None]*gauss(q/.215)
        # Mirror a narrow, pointed notch at the part into the forehead edge.
        # Project the measured hairline into the perspective camera. Allow
        # some height for the forehead lip, which rolls up into the dome.
        correction=.036*float(np.clip((.309-peak)/.087,0,1))
        Y[0,0]=peak+correction
        Y[1,0]+=.012+correction*.74
        Y[2,0]+=.018
        Y[3,0]+=.012
        if self.cut['fringe']=='full':
            Y[:4,0]+=.012
            Y[:4,1]-=.005
        # Relax the hairline where a short bank is compressed near the ears.
        if not self.wave:
            X[1:5,0]=.46*X[1:5,0]+.27*(X[2:6,0]+X[:4,0])
            Y[1:5,0]=.52*Y[1:5,0]+.24*(Y[2:6,0]+Y[:4,0])
            Z[1:5,0]=.58*Z[1:5,0]+.21*(Z[2:6,0]+Z[:4,0])
        Y[:4,1]+=[.024,.024,.02,.012]
        Z[0,0]=np.interp(peak,[.178,.22,.286],[.31,.349,.378])-.26*root*root
        Z[:3,0:2]+=.28*(peak-.222)
        Z+=.053*root*gauss((u-.301)/.159)*gauss(q/.207)*smooth(u/.136)
        # The first longitudinal section hugs the forehead, then sweeps
        # out over the temple. Make the rounded edge turn into the scalp.
        # Continue the same streamlines over the shoulder. The reverse
        # has no seam where the high crown gives way to its lower waves.
        x=np.r_[np.linspace(0,.782,31),np.linspace(.815,1.89,29)]
        a=np.linspace(0,1,67 if self.wave else 55)
        pts=np.stack([X*s,-Y,Z],axis=-1)
        p=CubicSpline(U,pts,axis=0,bc_type='natural')(x.clip(0,1))
        p=CubicSpline(Q,p,axis=1,bc_type='natural')(a)
        side=self.side(s)
        prof=np.array(side['profile'])
        v=x[:,None]
        q=a[None,:]
        decay=smooth((1-q)/.236)
        blend=smooth((v-.694)/.298)
        waves=np.clip(.037+.17*side['curve'],.041,.071)
        if not self.wave:
            waves*=.254
        phase=(10.63*v+.066)*np.ones_like(q)+decay*(s*1.392+q*5.292)
        end=self.cut['length']-.038+decay*(.047*np.cos(q*33+s*2.129)-.102*(1-q))
        end-=.107*side['front']*gauss(q/.281)*decay
        y=v-.119+smooth((v-.98)/.91)*(end-1.771)
        spread=0.
        if len(prof)>1:
            spread=np.clip(np.interp(y,prof[:,0],prof[:,2])-.526,-.113,.08)
        # Wider, asymmetrical waves start at the shoulders. At the centre
        # both banks always meet, independent of their measured amplitudes.
        r=np.cos(q*1.571)*(.492+waves*np.sin(phase)*decay)
        r+=gauss(q/.289)*decay*(.52*spread-.051*side['front'])
        z=0*v-.137-.386*np.sin(q*1.571)
        z-=.174*gauss(q/.37)*smooth((v-.977)/.426)*decay
        z+=.039*np.cos(phase+.58)*decay+.037*np.sin(y*7.5)*(1-decay)
        r+=.059*np.sin(13.08*y+9.8*q)*decay*smooth((y-1.19)/.468)
        r-=.057*(1-q)*smooth((y-1.273)/.588)
        if not self.wave:
            r-=.051*np.sin(13.08*y+9.8*q)*decay*smooth((y-1.19)/.468)
            z-=.026*np.cos(phase+.58)*decay
            r+=.042*decay*smooth((y-.993)/.515)*(1-int(side['front']))
        target=np.stack([s*r,-y,z],-1)
        p+=blend[:,:,None]*(target-p)
        n=unit(s*np.cross(np.gradient(p,0.01,axis=0),np.gradient(p,0.01,axis=1)))
        u=x[:,None]
        q=a[None,:]
        # Broad alternating groups and a few secondary fine highlights. The
        # varying phase bends each group without breaking the flow at the root.
        phase=2*np.pi*(7.2*q+.196*np.sin(8*q+.57*s)+.093*np.sin(11*u+8*q))
        sh=.55*np.sin(phase)+.255*np.sin(1.81*phase+.5)+.18*np.sin(3.1*phase)
        weight=smooth(u/.125)*smooth((1-q)/.099)
        # The builder uses the highest vertex to scale the entire head.
        # Preserve the measured envelope and add detail on the flanks.
        relief=(.0056*sh+.0015*np.sin(phase*2.3))*weight*(1+2.12*blend)
        p+=n*relief[:,:,None]
        p+=n*(.003*sh*weight*smooth((-p[:,:,1]-.054)/.134)*smooth((.63-q)/.23))[:,:,None]
        # Baking highlights along the wave gives softer moving reflections
        # than laying a second thick ribbon over the top of each lock.
        streak=.165*sh+.096*np.sin(1.46*phase-.55)
        arc=u-.238+.067*np.sin(5*q+.62*s)
        shine=.181*gauss(arc/.097)+.132*gauss(arc/.037)*(.72+.28*np.sin(phase))
        shine+=.139*gauss((u-.595+.084*q)/.081)
        value=1.002+(streak+shine)*weight-.236*gauss(u/.055)-.104*gauss(q/.03)
        # A slim shadow at the part gives way to a brighter curved root.
        value+=(.092*gauss((u-.078+.023*np.sin(15*q+s))/.032)-.153*gauss(u/.022))*smooth((.59-q)/.39)
        value+=.132*blend*np.cos(8.738*y+7.45*q)
        value-=.076*smooth((u-.728)/.278)
        value-=.064*smooth((q-.688)/.321)
        rim=p[:,0].copy()
        direction=unit(p[:,1]-p[:,0])
        normal=n[:,0]
        extra=[]
        for along,inward in [(.023,.11),(-.008,.057),(-.011,.024),(-.007,.008)]:
            v=rim+direction*along-normal*inward
            v[:,0]*=1-inward*1.11
            v[:,1]+=.105*inward*gauss(x/.25)
            extra.append(v)
        p=np.concatenate([np.stack(extra,axis=1),p],1)
        value=np.column_stack([value[:,0,None]*[.71,.73,.76,.89],value])
        color=self.base+(self.base+[21,11,8])*(value[:,:,None]-1)
        faces=grid_faces(*value.shape,loop=False)
        if s>0:faces=faces[:,::-1]
        comb=q+.011*np.sin(11*q+4*u+.5*s)+.006*np.sin(17*q-6*u)
        self.coords[len(self.m.parts)]=(48+np.column_stack([np.tile([-39,-31,-22,-18],(len(x),1)),comb*906])).ravel()
        chest=smooth((-p[:,:,1]-.855)/.48)
        self.m.add(p,faces,color,{'Head':1-chest,'Chest':chest})
        self.temple_strands(s,p[:,4:],n,x,a)

    def temple_strands(self,s,surface,n,x,a):
        # Sparse edge locks emerge from the velvet hairline and narrow to
        # individual hairs in front of the ear. Their root follows the dome.
        w=self.r.width-.32
        e=self.r.ear_y-.68
        for i in range(3):
            t=np.linspace(0,1,29)
            alpha=i/2
            X=curve(t,[.233,.268,.297,.305,.305,.308,.31,.314])+w
            Y=curve(t,[.35,.431,.481,.53,.577,.613,.655,.7])+e+.038*t
            Z=curve(t,[.287,.292,.26,.213,.174,.129,.089,.069])
            X+=alpha*(.025-.035*t)
            Y-=alpha*(.033-.020*t)
            Z+=alpha*(.034*t+.009)
            X+=.009*np.sin(5*t+i*.74)
            X+=(.012-.004*i)*smooth((t-.54)/.46)
            Y+=(.005*np.cos(3*i+s)-.012*i-.066)*smooth((t-.37)/.63)
            Z+=.009*np.sin(np.pi*t)*i+.046*t**3
            p=np.stack([s*X,-Y,Z],1)
            out=unit(np.stack([s*(.63+.39*t),.16-.21*t,.71-.37*t],1))
            tap=smooth(t/.39)**.57*smooth((1-t)/.475)**.47
            self.lock(p,out,tap*[.013,.007,.004][i],tap*[.011,.006,.003][i],.948+i*.087,8)
        # Use the actual non-uniform longitudinal knots of the crown for
        # both waves and straight cuts. Each ribbon emerges under a group
        # of locks, catches the light and disappears under the next one.
        shade=1 if self.cut['fringe']!='full' else .68
        for j,(start,stop,bank,bend,width,depth,gloss) in enumerate([
            (.034,.574,.016,.014,.017,.009,.989),
            (.011,.764,.051,.026,.025,.012,1.053),
            (.014,.556,.132,.041,.010,.005,1.185),
            (.047,.814,.178,.053,.028,.012,1.034),
            (.069,.701,.265,.056,.015,.008,1.082),
            (.084,.959,.342,.043,.023,.009,1.038),
            (.103,.638,.095,.041,.004,.003,1.215),
        ]):
            t=np.linspace(0,1,33)
            phase=j*2.37+s*.67
            xp=start+(stop-start)*t
            qp=bank+bend*np.sin(4.31*t+.63*s+.21*np.cos(phase))
            qp+=.022*np.sin(np.pi*t)*np.sin(phase+3.15*t)
            qp=np.clip(qp,.001,.489)
            uv=np.stack([np.interp(xp,x,np.arange(len(x))),qp*(len(a)-1)])
            def follow(f):
                return np.stack([ndi.map_coordinates(d,uv,order=3,mode='nearest') for d in np.moveaxis(f,-1,0)],1)
            out=unit(follow(n))
            taper=smooth(t/.265)**.54*smooth((1-t)/.363)**.61
            lift=.0025*shade*taper-.012*(1-taper)**2
            p=follow(surface)+out*lift[:,None]
            if j==0 and self.cut['fringe']=='open':
                p[:,1]-=(.018+.004*s)*gauss((t-.48)/.238)
            self.lock(p,out,width*taper,depth*taper*shade,gloss,7)

    def shoulder(self,s):
        side=self.side(s)
        profile=np.array(side['profile'])
        end=np.clip(side['end']+.014,1.405,1.94)
        if len(profile)<2:return
        levels,inner,outer=profile.T
        # A broad wave passes behind the ear then over the shoulder. The
        # outer pair spiral around the central curl at different depths.
        curl=np.clip(.72+side['curve']*2.56,.83,1.23)
        for i,(depth,radius,phase,short,shade) in enumerate([
            (.003,.064,.09,.0,1.012),(-.012,.055,2.22,.082,.962),
            (.012,.049,4.1,.032,1.08),(.048,.029,1.45,.155,1.15),
            (.009,.027,3.04,.119,1.022),(.022,.019,5.01,.063,1.19),
            (.012,.011,2.38,.023,1.137),(.028,.009,.69,.191,1.038)]):
            t=np.linspace(0,1,48)
            h=end-short
            y=curve(t,[.572,.664,.761,.851,.96,1.065,1.184,1.296,1.433,1.581,1.678,1.721])
            y+=(h-1.721)*smooth((y-.922)/.802)
            y+=(self.r.ear_y-.664)*smooth((1.02-y)/.21)
            rear=curve(t,[.333,.365,.399,.411,.37,.338,.329,.359,.405,.403,.381,.344])
            z=curve(t,[-.179,-.169,-.129,-.061,.026,.138,.283,.37,.41,.42,.407,.392])
            c=.5*(np.interp(y,levels,inner)+np.interp(y,levels,outer))
            w=.46*(np.interp(y,levels,outer)-np.interp(y,levels,inner))
            mix=smooth((y-.941)/.291)
            x=rear+mix*.762*(c-rear)
            w=np.clip(w,.099,.176)
            swell=smooth((y-.658)/.366)
            spin=phase+curl*(y-.88)*6.75+.52*smooth((t-.79)/.211)
            roll=(.063+.029*mix)*np.sin(spin)+.027*np.sin(spin*1.72+.036*i)
            x+=swell*(roll*(w/.146)+.031*np.sin((y-.945)*11.61+1.73))
            x+=np.cos(phase)*.042*(1-swell)+(self.r.width-.32)*(1-mix)
            z+=swell*(depth+.039*np.cos(spin))
            z+=.027*np.sin(phase)*(1-swell)
            # Taper the curled ends into separate tips. No straight sliced hem.
            x-=smooth((t-.859)/.142)*np.clip(x-c+.018,-.146,.146)*.91
            p=np.stack([s*x,-y,z],1)
            out=unit(np.stack([s*(1-.94*mix+.21*np.sin(spin)),.31*np.sin(np.pi*t),.14+mix],1))
            tap=smooth(t/.168)**.6*smooth((1-t)/(.228+.031*np.cos(phase)))**.59
            width=radius*tap*(.738+.28*swell)*(.96+.12*np.cos(spin-.65))
            normal,lat=self.lock(p,out,width,radius*.72*tap,shade,12 if i<5 else 8)
            if i<3:
                offset=.43*np.sin(spin+.55)
                ridge=p+normal*((radius*.718*np.sqrt(1-offset**2)+.001)*tap)[:,None]
                ridge+=lat*(offset*width)[:,None]
                self.lock(ridge,normal,.007*tap,.0038*tap,shade+.19,7)
                # A second, thinner lock follows the twist and fans out
                # along one side of the curl. Sink the tip into its parent.
                slip=.74*np.cos(spin-.73)
                loose=p+normal*((radius*.706*np.sqrt(1-slip**2)+.006)*tap)[:,None]
                loose+=lat*(slip*width+.018*np.sin(spin)*gauss((t-.82)/.113))[:,None]
                self.lock(loose,normal,.0049*tap,.0031*tap,shade+.082,6)

    def bangs(self):
        """Let the ends follow the measured breaks in the brow-height fringe."""
        full=self.cut['fringe']=='full'
        if full:
            # Sparse gaps in the drawing define a lateral combing force.
            # Densely packed ends are softly rounded, isolated ends are finer.
            field=np.linspace(-.234,.234,len(self.cut['outline']))
            edge=np.array(self.cut['outline'])
            limit=min(self.r.eye-.054,self.cut['hairline'])
            space=np.clip((limit-edge)/.082,0.,1.)
            density=1-.684*space
            cdf=np.cumsum(np.r_[0,.5*(density[:-1]+density[1:])])
            ends=np.interp(np.linspace(.006,.989,15),cdf/cdf[-1],field)
        else:
            ends=self.cut['bang_sign']*np.array([.194,.241,.278])
        for i,tip in enumerate(ends):
            ph=i*2.67
            u=np.linspace(0,1,26)
            if full:
                thinning=np.interp(tip,field,space)
                tip+=.004*np.sin(ph)
                y1=limit-.006+.006*np.sin(ph)-.017*thinning
                # Lean towards the wider bank. Thin out gradually near
                # gaps found in the source, with rounded, swept ends.
                flow=float(np.tanh(np.average(field,weights=density)*60.))
                wind=.034*flow+.034*np.tanh(11*tip)+.012*np.sin(ph)
                x=curve(u,[tip*.14,tip*.32,tip*.57,tip*.77,tip*.91,tip*.98,tip])
                x-=wind*smooth((u-.21)/.47)*smooth((1-u)/.26)
                x+=.009*np.sin(np.pi*u)*np.sin(ph+u)
                y=curve(u,[.046,.109,.188,.289,.401,.493,y1])
                z=curve(u,[.182,.294,.374,.418,.434,.425,.402])-.089*(x/.31)**2
                z+=.006*np.sin(ph)*np.sin(np.pi*u)
                radius=(.028+.003*np.cos(ph))*(1-.32*thinning)
                tap=smooth(u/.261)**.61*smooth((1-u)/(.192+.043*np.sin(ph)))**(.355+.063*np.sin(ph))
                depth=radius*.491
                # Roll the lower edge inwards before closing the section.
                # This leaves a shallow, round fringe instead of saw teeth.
                y-=.009*smooth((u-.963)/.037)
                z-=.012*smooth((u-.951)/.049)
            else:
                sign=self.cut['bang_sign']
                y1=min(self.r.eye-.042,self.r.brow-.023+.013*i)
                x=curve(u,[self.part,self.part+sign*.014,self.part+sign*(.021+i*.021),
                           self.part+sign*(.037+i*.032),self.part+sign*(.076+i*.046),tip*(.482+.075*i),tip])
                y=curve(u,[.068,.13,.22,.311,.391,y1-.053,y1])
                z=curve(u,[.204,.286,.356,.408,.421,.412,.383])-.128*(x/.31)**2
                radius=[.011,.028,.016][i]
                tap=smooth(u/.297)**.51*smooth((1-u)/.355)**.713
                depth=radius*.653
            n=unit(np.stack([x*2.15,.91-u,1+0*u],1))
            p=np.stack([x,-y,z],1)
            normal,lat=self.lock(p,n,radius*tap,depth*tap,1.018+.068*np.sin(ph),8)
            if not full or i%3==1:
                a=.49*np.cos(ph+3*u)
                ridge=p+normal*((depth*np.sqrt(1-a*a)+.002)*tap)[:,None]
                ridge+=lat*(a*radius*tap+.012*np.sin(ph+1)*smooth((u-.72)/.28))[:,None]
                self.lock(ridge,normal,.005*tap,.0035*tap,1.18,6)

    def straight(self,s):
        """Comb tapered ribbons through a measured corridor at the chest."""
        side=self.side(s)
        guides=np.asarray(side['profile'])
        if len(guides)<2:return
        levels,inner,outer=guides.T
        end=np.clip(self.cut['length'],1.435,2.121)
        curl=np.clip(6.05*side['curve'],.117,.71)
        for i,(frac,radius,gloss,offset,trim) in enumerate([
            (.203,.064,1.022,.005,.06),(.487,.074,.928,-.026,.013),
            (.776,.063,1.003,-.039,.105),(.323,.044,1.15,.038,.164),
            (.629,.036,1.066,.023,.086),(.916,.014,1.112,-.019,.089),
            (.05,.009,1.095,.005,.192)]):
            ph=2.916*i+.67*s
            t=np.linspace(0,1,42)
            y=curve(t,[.55,.687,.827,.986,1.125,1.257,1.388,1.522,1.67,1.793,1.897])
            y+=(end-trim-1.897)*smooth((y-1.021)/.878)
            y+=(self.r.ear_y-.694)*smooth((.994-y)/.226)
            z=curve(t,[-.133,-.152,-.072,.089,.233,.343,.396,.414,.405,.406,.394])
            z+=.047*(1-2*frac)*smooth((t-.127)/.337)+offset*smooth(t/.618)
            x=curve(t,[.327,.377,.393,.348,.316,.317,.308,.279,.26,.241,.222])
            wing=np.interp(y,levels,inner)*(1-frac)+np.interp(y,levels,outer)*frac
            wing+=.018*(1-2*frac)
            x+=(self.r.width-.32)*smooth((1.039-y)/.346)
            blend=smooth((y-.834)/.443)
            x+=(frac-.49)*(.073+.013*np.sin(t*6.84))*(1-blend)
            x+=blend*(wing-x)
            x+=.013*np.sin(6.461*y+ph)+curl*.049*blend*np.sin(8.366*y+1.34*frac+s*.648)
            x-=smooth((t-.751)/.249)*(.083+.061*np.sin(ph))
            x+=.036*np.sin(ph+.47)*smooth((t-.53)/.34)
            x=ndi.gaussian_filter1d(x,1.759,mode='nearest')
            p=np.stack([s*x,-y,z],1)
            out=unit(np.stack([s*(1-blend+.46*(frac-.5)),.19*np.sin(np.pi*t),.08+blend],1))
            tap=smooth(t/.19)**.52*smooth((1-t)/(.248+.011*np.sin(ph)))**.606
            width=radius*tap*(.728+.296*blend)
            normal,lat=self.lock(p,out,width,radius*.712*tap,gloss,10 if i<5 else 7)
            if i<2:
                ridge=p+normal*((radius*.708+.001)*tap)[:,None]+lat*(.231*width*np.sin(8*t+ph))[:,None]
                self.lock(ridge,normal,.007*tap,.003*tap,gloss+.233,7)

    def curtain(self,s):
        side=self.side(s)
        profile=np.array(side['profile'])
        vol=np.clip(side['curve']*4,.256,.72)
        for i in range(9):
            b=(i+.31)/9
            a=1.779+1.388*b
            k=np.sin(a)
            ph=i*1.913+s*.726
            top=.467+.033*np.cos(ph)
            end=self.cut['length']+.060*np.cos(ph)-.117*k-.08*k*side['front']
            y=np.linspace(top,end,42 if self.wave else 34)
            blend=smooth((y-.826)/.361)
            roots=smooth((y-top)/(.817-top))
            # Each root begins beneath the continuous cap. At the nape these
            # curves rise to the surface along its local tangent, avoiding a
            # sharp horizontal edge, especially on the reverse angle.
            X=(.29+.057*roots+self.r.width-.32)*k+blend*.046*k
            Z=(.32+.025*roots)*np.cos(a)-.012-.024*roots
            Z+=blend*(.096*k**3-.156*smooth((y-.894)/.379)*k**3-.026)
            wave=.059*(.71+vol)*np.sin(10.13*y+1.39*s+.377*i)
            X+=k*blend*wave*(1 if self.wave else .212)
            X+=blend*.011*np.cos(9*y+ph)
            if len(profile)>1:
                guide=np.interp(y,profile[:,0],profile[:,2])
                X+=k**4*blend*np.clip(guide-.523,-.094,.06)*.52
            X-=.046*side['front']*k**4*blend
            Z+=blend*(.033*np.cos(9*y+1.14*s+.38*i)+.015*np.cos(7*y+ph))*(1 if self.wave else .418)
            X+=blend*((.039 if self.wave else .011)*np.sin(13.13*y+.641*i))*smooth((y-1.149)/.336)
            p=np.stack([s*X,-y,Z],1)
            n=unit(np.stack([s*k*(1-.47*blend),.066*np.sin(y*7),np.cos(a)-.55*blend],1))
            tap=smooth((y-top)/.195)**.46*smooth((end-y)/.362)**.613
            width=(.073+.025*k)*tap
            depth=(.049+.009*k)*tap
            self.lock(p,n,width,depth,.982+.09*np.sin(ph),11 if self.wave else 10)
        if self.side(s)['loose']:
            t=np.linspace(0,1,34)
            X=curve(t,[.29,.365,.431,.495,.482,.416,.381])+self.r.width-.32
            Y=curve(t,[.369,.435,.505,.64,.758,.868,.901])
            Z=curve(t,[.226,.202,.122,.024,-.056,-.153,-.223])
            p=np.stack([s*X,-Y,Z],1)
            out=unit(np.stack([s*(.47+t*.5),.015-.1*t,1-.649*t],1))
            tap=np.sin(np.pi*t)**.86
            self.lock(p,out,tap*.014,tap*.011,1.006,8)

    def build(self):
        for s in [-1,1]:
            self.crown(s)
            self.curtain(s)
            if self.side(s)['front']:
                if self.wave:
                    self.shoulder(s)
                else:
                    self.straight(s)
        if self.cut['fringe'] in ('full','side'):
            self.bangs()
        self.fibres()


def auto_long(model,r):
    global unit,grid_faces,smooth,gauss
    from mesh import unit,grid_faces
    from portrait import smooth,gauss
    recipe=PortraitFlow if r.cut['variant']=='tied' else SilkFlow
    recipe(model,r).build()
