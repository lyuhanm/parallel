"""Fit a cream-coloured illustrated cat to the existing head and speech rig.

The anatomical prior supplies the unseen profile, ear depth and tuft flow.
The paired ears, pupils, nose and palette are measured from the input image.
All geometry is in crown-to-chin coordinates and shares the Head bone.
"""
from types import SimpleNamespace
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def _read(rgb):
    a = np.asarray(rgb)[..., :3]
    if a.max() <= 1:
        a = a*255.
    im = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
    return np.asarray(im.resize((512,512), Image.Resampling.LANCZOS), float)


def _regions(mask, min_area):
    labels, _ = ndi.label(mask)
    regions = []
    for i, bbox in enumerate(ndi.find_objects(labels), 1):
        a, b = bbox
        y, x = np.where(labels[bbox] == i)
        if len(y) >= min_area:
            ix = (y+a.start, x+b.start)
            regions.append(SimpleNamespace(ix=ix, n=len(y), x=np.median(ix[1]),
                y=np.median(ix[0]), w=np.ptp(x)+1, h=np.ptp(y)+1))
    return sorted(regions,key=lambda p:-p.n)


def _features(a):
    R, G, B = a.transpose(2,0,1)
    y, x = np.indices(R.shape)
    fur = (G>208)&(R>214)&(B>196)&(R-G<18)&(R-B<37)&(R>G-10)
    white = float(fur[160:315,140:372].mean())
    if white < .47:
        return None
    rose = (R>185)&(R-G>13)&(R-B>12)&(G>148)&(R-G<68)&(B<228)
    ears = _regions(rose & (y<210)&(y>45)&(abs(x-256)<190), 165)
    # The two ear interiors form isolated patches above a much closer eye pair.
    ears = [p for p in ears if .35<p.w/p.h<2.2 and 18<p.h<119]
    if len(ears)<2:
        return None
    left,right = sorted(ears[:2], key=lambda p:p.x)
    if not 82 < right.x-left.x < 277 or not left.x<256<right.x:
        return None
    pupils = _regions((a.max(-1)<110)&(abs(x-256)<180)&(y>128)&(y<345), 115)
    pupils = [p for p in pupils if .48<p.w/p.h<1.89 and 11<p.h<61]
    if len(pupils)<2:
        return None
    L,H = sorted(pupils[:2], key=lambda p:p.x)
    d = np.hypot(H.x-L.x,H.y-L.y)
    cx,cy = (L.x+H.x)/2, (L.y+H.y)/2
    if not (1.27*d < right.x-left.x < 2.8*d and abs(H.y-L.y)<.52*d
            and max(left.y,right.y)<cy-.4*d):
        return None
    # De-roll the sample before measuring vertical distances.
    ex,ey = (H.x-L.x)/d, (H.y-L.y)/d
    u,v = ((x-cx)*ex+(y-cy)*ey)/d, ((y-cy)*ex-(x-cx)*ey)/d
    noses = _regions(rose&(R-G>27)&(abs(u)<.47)&(v>.09)&(v<.62), 24)
    if not noses:
        return None
    return (left,right),(L,H),noses[0],white,fur,u,v,d


def is_feline(rgb):
    return _features(_read(rgb)) is not None


def _hex(c):
    return '#'+bytes(np.clip(np.rint(c),0,255).astype('uint8')).hex()


def cat_reference(rgb):
    a = _read(rgb)
    found = _features(a)
    if found is None:
        raise ValueError('No paired cat ears, eyes and nose in a light coat')
    ears, eyes, nose, white, fur, u,v,d = found
    r = SimpleNamespace(feline=True, style='bald', repairs=[], glasses=None, front=a)
    # The dark center of each pupil gives a more robust scale than a lash tip.
    height = np.median([-np.percentile(v[e.ix],1) for e in ears]) * d
    h = np.clip(height/.516, 2.48*d, 3.02*d)
    r.h = float(h)
    r.eye = float(np.clip((height+.038*h)/h,.522,.573))
    r.gap = float(d/h)
    r.brow = r.eye-.41*r.gap
    r.nose = float(r.eye+np.clip(np.median(v[nose.ix])*r.gap,.094,.133))
    r.rx = float(np.clip(np.mean([np.ptp(e.ix[1][abs(e.ix[0]-e.y)<3]) for e in eyes])/(2*h), .142*r.gap,.173*r.gap))
    r.ry = float(np.clip(np.mean([e.h for e in eyes])/(2*h),.132*r.gap,.166*r.gap))
    r.nose_w = float(np.clip(nose.w/h,.066,.098))
    r.nose_h = float(np.clip(nose.h/h,.043,.065))
    r.mouth = r.nose+.086
    r.mouth_width = float(np.clip(1.53*r.nose_w,.127,.165))
    mask = (abs(u)<1.8)&(v>-.3)&(v<.47)&fur
    width = .5*np.ptp(np.percentile(u[mask], [1,99]))*r.gap
    r.width, r.depth = float(np.clip(.9*width,.445,.512)), .423
    r.ear_span = float(np.clip((ears[1].x-ears[0].x)/h,.657,.813))
    r.skin = np.median(a[mask],0)
    r.pink = np.median(np.vstack([a[e.ix] for e in ears]),0)
    r.rose = np.median(a[nose.ix],0)
    r.iris = np.median(np.vstack([a[e.ix] for e in eyes]),0)
    brow = (abs(u)<1.1)&(v<-.51)&(v>-1.43)&(a[...,1]>186)&(a[...,1]<226)&(abs(a[...,0]-a[...,1])<14)
    r.patch = np.median(a[brow],0) if brow.any() else r.skin
    r.part = float(np.clip(np.median(u[brow])*r.gap,-.18,.18)) if brow.any() else 0.
    r.hair = np.stack([r.patch,(r.patch+r.skin)/2,r.skin])
    shirt = np.median(a[395:424,196:316], (0,1))
    r.outfit_palette = shirt, shirt*.47+[0,5,21], r.skin*.954
    r.wardrobe = dict(top='sweater',bottom='trousers',shoeStyle='sneakers',proportion='balanced',
        **{k:_hex(c) for k,c in zip(('color','bottomColor','shoes'),r.outfit_palette)})
    # Select a neutral pipeline haircut. All visible fur is constructed below.
    r.line, r.length, r.hair_w = .28, .91, r.width+.05
    r.analysis = dict(style=r.style,confidence=1.,volume=.5)
    def xy(p):
        return [float(p.x),float(p.y)]
    r.m = dict(eye_L=xy(eyes[0]),eye_R=xy(eyes[1]),nose_tip=xy(nose),
        head_top=[float(np.mean([e.x for e in ears])),float(np.mean([e.y for e in eyes])-h*r.eye)],
        chin=[float(nose.x),float(nose.y+h*(1-r.nose))],
        mouth_center=[float(nose.x),float(nose.y+h*(r.mouth-r.nose))])
    r.measured = dict(type='feline',imageSize=[512,512],ears=list(map(xy,ears)),
        eyes=list(map(xy,eyes)),nose=xy(nose),whiteRatio=round(white,4), eyeDistance=float(d),
        fur=_hex(r.skin),forelock=_hex(r.patch),iris=_hex(r.iris),innerEar=_hex(r.pink),
        noseColor=_hex(r.rose),shirt=_hex(shirt))
    return r


def smooth(x):
    v = np.clip(x,0,1)
    return v*v*(3-2*v)


def bell(x):
    return np.exp(-x*x)


def cat_head(model,r):
    from mesh import grid_faces
    from quality import features
    # Keep the first 102 x 149 vertices in speech-face.js order. The cranium
    # starts below the ear tips. The widest rings are below the eye line.
    theta = np.linspace(-np.pi,np.pi,149)
    theta -= .57*np.sin(theta)
    t = .154+.846*(1-np.cos(np.pi*np.linspace(0,1,102)))/2
    a,y = np.meshgrid(theta,t)
    c,s = np.cos(a),np.sin(a)
    rim = np.sqrt(np.maximum(0,1-((y-.577)/.423)**2))
    width = r.width*rim*(1+.065*bell((y-.725)/.142)-.061*bell((y-.345)/.132))
    x = width*s
    z = .023+.089*smooth((y-.782)/.223)+r.depth*rim*c*(1.+.21*s*s*smooth(3*c))
    # Short, softly divided muzzle. Keep the lip-bearing patch convex and smooth.
    z += smooth(3*c)*(.072*bell(x/.169)*bell((y-r.nose-.042)/.155)
            +.026*bell(x/.062)*bell((y-r.nose)/.041)
            +.020*bell((abs(x)-.065)/.077)*bell((y-r.mouth+.032)/.060)
            -.012*bell((abs(x)-r.gap*.5)/.107)*bell((y-r.eye)/.067))
    # Soft fur ridges over the lateral and occipital regions.
    series = a*14+1.73*np.sin(a*3.0-4*y)+.45*np.sin(9*a-11*y)
    wave = (.5+.5*np.cos(series))**1.4
    bulk = (.031+.031*wave+.007*np.cos(6*a+1.7*np.sin(11*y)))*rim**1.5*smooth((.65-c)/.52)
    x += bulk*s
    z += bulk*c
    v = np.stack([x,-y,z],-1)
    for i in (0,-1):
        v[i]=v[i].mean(0)
    def atlas(sc,W,H,rows):
        # Match the eye shader's fixed chart, centering each pupil at ±.2 UV.
        eye_angle = np.arcsin(.5*r.gap/np.interp(r.eye,t,width[:,0]))
        angle_uv = np.interp(theta,[-np.pi,-1.32,-.77,-eye_angle,0,eye_angle,.77,1.32,np.pi],
                [0,.067,.156,.298,.5,.702,.844,.933,1])
        height_uv = np.interp(t,[t.min(),.32,.91,1],[0,.05,.90,1])
        rows0,cols0 = np.ogrid[:rows,:W]
        i = np.interp(rows0,4+(rows-9)*height_uv,np.arange(len(t)))
        j = np.interp(cols0,4+(W-9)*angle_uv,np.arange(len(theta)))
        def hi(values):
            return ndi.map_coordinates(values.astype('f4'), np.broadcast_arrays(i,j), order=1, mode='nearest')
        X,Y,F=map(hi,(x,y,c))
        rgb = np.stack([hi(tone) for tone in sc.T.reshape(3,*x.shape)],-1)
        front = smooth((F-.12)*2.3)
        rgb += (.59*front)[...,None]*(r.skin-rgb)
        # A continuous saddle around the back and one side of the crown.
        patch = smooth((.407-Y+.068*np.sin(hi(a)*4)+.03*np.cos(hi(a)*7))/.045)
        patch *= (1-.76*front)*smooth((.46-abs(X-r.part))/.19)
        fore = smooth((.41-Y-.25*X*np.sign(-r.part)+.022*np.cos(hi(a)*11))/.085)
        patch += .59*fore*front*smooth((.22-abs(X-r.part))/.08)
        rgb += patch[...,None]*(r.patch-r.skin)*.77
        area = np.s_[:,int(W*.116):int(W*.884)]
        xx,yy=X[area],Y[area]
        del i,j,front,F,patch,fore
        paint=[rgb[area].copy(),np.empty_like(rgb[area])]
        for offset in range(0,rows,64):
            stripe=slice(offset,offset+64)
            paint[0][stripe],paint[1][stripe]=_paint(r,xx[stripe],yy[stripe],paint[0][stripe])
        if not features(*paint,xx,yy,r):
            raise ValueError('Cat portrait texture does not fit the expression chart')
        maps = [rgb,rgb.copy()]
        for img,detail in zip(maps,paint):
            img[area]=detail
        uv = np.stack(np.meshgrid((4.5+(W-9)*angle_uv)/W,(4.5+(rows-9)*height_uv)/H),-1)
        return uv.reshape(-1,2),maps
    model.add(v, grid_faces(*x.shape,loop=False)[:,::-1],r.skin,face=atlas)
    _ruff(model,r)


def _paint(r,x,y,base):
    def paint(img,mask,color):
        img += mask[...,None]*(np.asarray(color)-img)
    def edge(d):
        return smooth(.5-d/.0033)
    # Rose patches, triangular nose with rounded corners, bifurcated cat smile.
    blush = np.hypot((abs(x)-.664*r.gap)/.055,(y-r.eye-.126)/.048)
    paint(base,.42*smooth((1.19-blush)/.55),.48*r.rose+.52*r.skin)
    dx,dy = abs(x),y-r.nose
    ink = .49*r.iris+.51*r.skin
    half = .5*r.mouth_width
    t = np.clip(dx/half,0,1)
    seam = r.mouth-.023*(1-t)**2-.002*t**4
    paint(base,edge(np.hypot(y-seam,dx-t*half)-.0068),ink)
    paint(base,edge(np.hypot(dx,y-np.clip(y,r.nose,r.mouth-.020))-.0059),ink)
    # Smooth intersection of three slanted half planes.
    nx,ny = dx/r.nose_w,dy/r.nose_h
    nose = np.logaddexp((-ny-.39+.33*nx*nx)*11,(nx*1.89+ny-.64)*9)/11
    paint(base,edge(nose*r.nose_h),r.rose*[.992,.944,.958])
    paint(base,.39*edge(np.hypot(dx+.008,dy+.010)-.013),r.skin)
    closed = base.copy()
    u,v = abs(x)-r.gap/2,y-r.eye
    t = np.clip(u/(1.20*r.rx),-1,1)
    paint(closed,edge(np.hypot(u-t*r.rx*1.2,v-.017+.023*t*t)-.0072),r.iris)
    eye = np.hypot(u/r.rx,v/r.ry)
    tone = r.iris*(.87+.24*smooth(.47+v/r.ry))[...,None]
    paint(base,edge((eye-1)*r.rx),tone)
    t = np.clip((u-.17*r.rx)/(1.26*r.rx),-1,1)
    lid = -r.ry*.983+.031*t*t+.007*t
    paint(base,edge(np.hypot(v-lid,u-(.17+1.26*t)*r.rx)-.0065+.002*t*t),r.iris*.95)
    paint(base,edge(np.hypot(u*np.sign(x)+r.rx*.32,v+.285*r.ry)-.235*r.rx),[255,254,244])
    return base,closed


def _strand(model,points,width,depth,tint,normal=(0,0,1),whisker=False,weights='Head'):
    """A tapered swept elliptical mesh following a quadratic Bézier."""
    from mesh import grid_faces,unit
    t = np.linspace(0,1,16)[:,None]
    a,b,c = np.array(points)
    curve = (1-t)**2*a+2*(1-t)*t*b+t*t*c
    tangent = unit(np.gradient(curve,axis=0))
    side = unit(np.cross(normal,tangent))
    up = unit(np.cross(tangent,side))
    phi = np.arange(12)[None,:,None]*np.pi/6
    span = ((1-t)**.47 if whisker else (np.sin(np.pi*t)**.63)*(1.47-1.11*t))[:,None]
    offset = width*np.sin(phi)*side[:,None]+depth*np.cos(phi)*up[:,None]
    vertices = curve[:,None]+span*offset
    faces = grid_faces(*vertices.shape[:2])[:,::-1]
    model.add(vertices,faces,tint,weights)


def _ruff(model,r):
    # A soft neck ruff, anchored to the neck and head so it follows the collar.
    from mesh import grid_faces
    a,t = np.meshgrid(np.arange(100)*np.pi/50,np.linspace(0,1,32))
    front=np.cos(a)
    ring = np.sin(t*np.pi)
    locks = (np.sin(13*a+2.6*t+np.sin(a*7))*.5+.5)**3
    radius=.191+.054*ring+.027*(locks+.25*np.cos(5*a))*ring-.076*t**19
    y=.873+t*(.364+.084*front)+.025*locks*t**1.9
    pts=np.stack([radius*np.sin(a),-y,radius*front],-1)
    weights={'Head':.14,'Neck':.86}
    model.add(pts,grid_faces(*a.shape)[:,::-1],r.skin*1.047,weights)
    for angle in (1.17,1.71,2.05,4.27,4.73,5.24):
        x,z=np.sin(angle),np.cos(angle)
        drop=1.145+.032*z+.026*np.cos(5*angle)
        pt=lambda radius,y,offset:[radius*x+offset*z,-y,radius*z-offset*x]
        _strand(model,[pt(.163,.86,-.035),pt(.25,1.009,.033),pt(.281,drop,-.046)],
               .077,.031,r.skin*1.073,[x,0,z],weights=weights)


def _flank(model,r,sign):
    # Stagger tufts around the actual curved skull, keeping roots buried.
    # Uneven lengths and different growth angles break up the outline.
    def knot(a,y,lift):
        c,s = np.cos(a),np.sin(a)
        rim = np.sqrt(max(0,1-((y-.577)/.423)**2))
        width = r.width*rim*(1+.065*bell((y-.725)/.142)-.061*bell((y-.345)/.132))
        z = .023+.089*smooth((y-.782)/.223)+r.depth*rim*c*(1.+.21*s*s*smooth(3*c))
        return [sign*(width+lift)*s,-y,z+lift*c]
    # Along the temples and the cheeks, flow mostly backwards before curving out.
    for j,(a,y,delta,amount) in enumerate([
         (1.12,.435,.32,.079),(1.28,.535,.27,.082),
         (1.32,.788,.356,.125),(1.62,.862,.321,.163),(1.43,.928,.281,.169),
         (1.73,.425,.29,.074),(1.91,.622,.299,.069),(1.86,.767,.329,.081),
         (2.13,.823,.362,.061),(2.14,.529,.349,.055)]):
        y+=.011*np.sin(j*11.17+sign)
        sweep=.177+.051*np.cos(j*7)
        form=[knot(a-sweep,y-delta,-.076),knot(a-.57*sweep,y-.54*delta,.054),
              knot(a,y,amount)]
        normal=[sign*np.sin(a),0,np.cos(a)]
        shade = (.48 if sign*r.part>0 else .05)*smooth((.753-y)/.36)
        _strand(model,form,.121,.058,(r.skin*(1-shade)+r.patch*shade)*1.014,normal)


def cat_hair(model,r):
    from mesh import grid_faces
    for sign in (-1,1):
        phi,t = np.meshgrid(np.arange(48)*np.pi/24,np.linspace(0,1,39))
        q,p = np.sin(phi),np.cos(phi)
        width = .203*(t**.57)*(1-t**5)**.48
        center = r.ear_span/2+.066-.122*t+.031*bell((t-.18)/.35)
        cavity = smooth(4*p)*smooth((t-.085)/.077)*smooth((.86-t)/.29)*smooth((.862-abs(q))/.22)
        x = center+width*q
        y = -.464*t
        z = .014+.084*t-.29*width*q+width*(.743*p-.35*cavity)
        color = r.skin+(r.pink-r.skin+[0,-5,-3])*cavity[...,None]
        faces = grid_faces(*x.shape)
        if sign>0:
            faces = faces[:,::-1]
        model.add(np.stack([sign*x,y,z],-1),faces,color)
        def tuft(a,b,c,w,h,col,normal=(0,0,1)):
            _strand(model,np.array([a,b,c])*[sign,-1,1],w,h,col,normal)
        # Tufts projecting just inside the auricle.
        tuft([.31,.32,.162],[.347,.222,.202],[.424,.180,.132],.041,.025,r.skin)
        tuft([.29,.38,.157],[.362,.241,.211],[.456,.237,.138],.041,.023,r.skin)
        _flank(model,r,sign)
        # Two swept whiskers on each cheek. Roots start inside the facial surface.
        for k in range(2):
            _strand(model,np.array([[.210,-.654-.040*k,.335],
                  [.398,-.663-.041*k,.428],[.631,-.687-.098*k,.322]])*[sign,1,1],
                  .0058,.0054,r.patch*.91,whisker=True)
    # Asymmetric forelock on the measured side of the part.
    flip = -np.sign(r.part) if r.part else 1
    def lock(a,b,c,w,h,amount):
        _strand(model,np.array([a,b,c])*[flip,-1,1],w,h,r.skin*(1-amount)+r.patch*amount*.920)
    lock([-.16,.24,.122],[-.022,.09,.154],[.169,.198,.217],.109,.061,.63)
    lock([.05,.21,.089],[-.004,.054,.189],[-.149,.102,.152],.068,.042,.97)
    lock([.021,.239,.103],[-.137,.065,.192],[-.259,.136,.171],.074,.047,.9)
    lock([.13,.23,.154],[-.093,.158,.317],[-.316,.395,.328],.111,.055,.56)
    lock([.047,.181,.160],[-.074,.238,.374],[-.072,.439,.452],.092,.047,.49)
    lock([.035,.175,.149],[-.113,.192,.377],[-.244,.355,.376],.073,.039,.96)
    lock([-.073,.151,.177],[.067,.190,.369],[.061,.36,.418],.083,.039,.78)
    lock([-.018,.188,.137],[.139,.117,.282],[.267,.313,.345],.074,.042,.14)
