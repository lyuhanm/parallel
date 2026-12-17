"""Fixed topology head. Distances are fractions of crown-to-chin height."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy import ndimage as ndi
from mesh import grid_faces
from quality import features




def smooth(x):
    x = np.clip(x, 0, 1)
    return x*x*(3-2*x)


def gauss(x):
    return np.exp(-x*x)


def head(figure, r):
    # Place more angular samples around the nose and more rings near the chin.
    theta = np.pi*np.linspace(-1,1,149)
    theta -= .53*np.sin(theta)
    t = np.linspace(0,1,102)
    raised_knot = getattr(r, 'raised_knot', r.style == 'bun')
    crown = .245 if raised_knot else .079
    t = crown+(1-crown)*(1-np.cos(np.pi*t))*.5
    a, y = np.meshgrid(theta, t)
    q, p = np.sin(a), np.cos(a)
    w = r.width
    z = r.depth
    jaw = np.clip(.87*r.jaw+.13*.811*w, .70*w, .93*w)
    # Each row describes width, front contour, widest point depth and cranial back.
    profile = np.array([
        [.079,.001,.029,.027,.026],
        [.110,.39*w,.175,.025,-.116],
        [.185,.72*w,.313,.025,-.233],
        [.275,.91*w,z-.020,.025,-.304],
        [.392,1.01*w,z+.009,.022,-.340],
        [.505,1.028*w,z+.009,.019,-.333],
        [.595,1.015*w,z,.018,-.300],
        [.660,1.006*w,z+.002,.024,-.252],
        [.715,.976*w,z+.004,.044,-.192],
        [.772,.923*w,z+.006,.077,-.120],
        [.825,jaw,z+.005,.122,-.055],
        [.870,.877*jaw,z-.006,.176,.002],
        [.915,.703*jaw,z-.013,.224,.061],
        [.958,.490*jaw,z-.017,.268,.135],
        [.984,.305*jaw,z-.029,.298,.207],
        [.996,.158*jaw,z-.052,.315,.266],
        [1,.002,z-.094,z-.095,z-.096]])
    if raised_knot:
        # A raised knot occupies the space above the cranium.
        profile[:6,0] = [.245,.267,.323,.385,.467,.544]
        profile[:8,4] *= min(1,w/.29)
        profile[:6,2] = np.minimum(profile[:6,2],z+.009)
    if not raised_knot:
        profile[:,3:5] += (z-.416)*smooth((profile[:,0:1]-.76)/.227)
        # Preserve a soft taper while fitting the chin from the side drawing.
        profile[:,2] += (r.chin_z-.003)*smooth((profile[:,0]-.837)/.12)
        # Smooth the jaw into the neck for every hairstyle. Roundness follows
        # jaw width while the point of the chin follows the length parameter.
        profile[:,1] *= 1+(.024 if r.shape=='round' else -.008)*gauss((profile[:,0]-.915)/.070)
        profile[:,2] += .003*gauss((profile[:,0]-.945)/.030)
        profile[:,1] *= 1+.021*gauss((profile[:,0]-.895)/.085)
    width, front, mid, back = np.moveaxis(PchipInterpolator(profile[:,0],profile[:,1:])(y), -1, 0)
    k = smooth((y-.471)/.19)*smooth((.997-y)/.070)
    for field in [width,front,mid,back]:
        field += k*(ndi.gaussian_filter1d(field,2.58,axis=0)-field)
    # One more pass along the mantle removes a corner below the ear on broad faces.
    width += .86*gauss((y-.844)/.094)*(ndi.gaussian_filter1d(width,3.65,axis=0)-width)
    width *= 1+np.clip((r.jaw/r.width-.87)*1.3,-.06,.047)*gauss((y-.945)/.060)
    # Sample multiple sections of the observed cheek and jaw, rejecting
    # outliers where the neck, hair, or one of the ears masks the contour.
    levels=np.array([.705,.76,.805,.855,.895,.935,.961,.98])
    reference=np.interp(levels,y[:,0],width[:,0])
    delta=np.clip(np.asarray(r.contour)-reference,-.034,.020)
    delta[[0,1,6,7]]*=np.array([.08,.23,.22,0])
    delta-=np.array([.002,.004,.004,.005,.005,.003,.001,0])*r.soft
    wshape=ndi.gaussian_filter1d(np.interp(y[:,0],levels,delta),2.25)
    width+=.77*wshape[:,None]*smooth((y-.596)/.153)*smooth((.992-y)/.032)
    x = width*q
    depth = mid+p*np.where(p>=0, (front-mid)*(1+.125*q*q*p), mid-back)
    # A low bridge with wider wings, and a round tip instead of a sharp spike.
    tip = r.tip_y
    amp = r.nose_len
    bridge = amp*.47*gauss((y-tip+.036)/.082)*gauss(x/.043)
    nose = amp*.58*gauss((y-tip)/.030)*gauss(x/.042)
    wing = amp*.19*gauss((y-tip-.012)/.020)*gauss((abs(x)-.033)/.017)
    philtrum = -.0021*gauss(x/.009)*gauss((y-tip-.053)/.026)
    lips = y-r.mouth
    lip = .0058*gauss(x/.061)*(gauss((lips+.007)/.014)
            +1.12*gauss((lips-.016)/.014)-.6*gauss((lips-.044)/.022))
    cheek = (.011 if r.shape=='round' else .008)*gauss((abs(x)-r.gap*.59)/.095)*gauss((y-tip+.007)/.079)
    eye = -.011*gauss((abs(x)-.5*r.gap)/.084)*gauss((y-r.eye)/.056)
    cushion = .010*gauss((abs(x)-.5*r.gap)/.065)*gauss((y-r.eye-.006)/.031)
    muzzle = .012*gauss(x/.091)*gauss((y-r.mouth+.009)/.054)
    depth += smooth(p*4)*(bridge+nose+wing+lip+cheek+eye+muzzle+cushion+philtrum)
    # Relax only the jaw to ensure a smooth tangent where the chin turns under.
    depth += smooth((y-.86)/.08)*(ndi.gaussian_filter1d(depth, 1.35, axis=0, mode='nearest')-depth)
    # Round the bridge in profile and allow the mouth to project slightly.
    depth+=smooth(p*4)*(.0032*gauss((y-r.eye+.073)/.037)*gauss((abs(x)-.14)/.107)
                       +.0048*gauss(x/.082)*gauss((y-r.mouth+.018)/.05))
    vertices = np.stack([x,-y,depth], -1)
    # Coincident UV seam and pole vertices keep the skull closed.
    for i in (0,-1):
        vertices[i] = vertices[i].mean(0)
    faces = grid_faces(*x.shape, loop=False)[:,::-1]

    def texture(colors, width_px, height_px, rows):
        # Interpolate surface positions as well as diffuse shading into the UV chart.
        rr, cc = np.ogrid[:rows, :width_px]
        angle_uv = np.interp(theta, [-np.pi,-1.2,-.8,0,.8,1.2,np.pi], [0,.07,.18,.5,.82,.93,1])
        if r.style=='tousled':
            # A beard continues past the cheeks. Give the jaw and sideburns
            # enough pixels for a clean edge at a three-quarter angle.
            angle_uv = np.interp(theta, [-np.pi,-2.2,-1.61,-1.2,-.8,0,.8,1.2,1.61,2.2,np.pi],
                                  [0,.025,.12,.185,.245,.5,.755,.815,.88,.975,1])
        height_uv = np.interp(t, [t.min(),.32,.91,1], [0,.05,.9,1])
        r0 = np.interp(rr, 4+(rows-9)*height_uv, np.arange(len(t)))
        c0 = np.interp(cc, 4+(width_px-9)*angle_uv, np.arange(len(theta)))
        def hi(arr):
            return ndi.map_coordinates(arr.astype('f4'), np.broadcast_arrays(r0,c0), order=3, mode='nearest')
        X, Y, F = map(hi,(x,y,p))
        channels = colors.T.reshape(3,*x.shape)
        channels = ndi.gaussian_filter(channels,(0,1.09,1.03))
        rgb = np.stack([hi(chan) for chan in channels],-1)
        soften=.44*smooth((F-.06)/.65)*gauss((Y-r.eye-.05)/.303)
        rgb+=(r.skin-rgb)*soften[:,:,None]
        reflected=gauss((Y-r.eye-.134)/.113)*gauss((abs(X)-.217)/.073)*smooth(F*3)
        rgb+=reflected[:,:,None]*[2,-6,-5]
        # Only the front hemisphere receives ink. The back of the skull stays clean.
        col = np.flatnonzero(F[0] > .04)
        sub = np.s_[:,col[0]:col[-1]+1]
        xx,yy=X[sub],Y[sub]
        del r0,c0,F,reflected,soften
        paint=[rgb[sub].copy(),np.empty_like(rgb[sub])]
        for i in range(0,rows,64):
            stripe=slice(i,i+64)
            paint[0][stripe],paint[1][stripe]=paint_face(r,xx[stripe],yy[stripe],paint[0][stripe])
        if not features(*paint,xx,yy,r):
            raise ValueError('Invalid portrait texture')
        charts = [rgb,rgb.copy()]
        for img, detail in zip(charts,paint):
            img[sub] = detail
        uv = np.stack(np.meshgrid((4.5+(width_px-9)*angle_uv)/width_px,
                                  (4.5+(rows-9)*height_uv)/height_px),-1)
        return uv.reshape(-1,2), charts
    figure.add(vertices, faces, r.skin, face=texture)
    for sign in [-1,1]:
        ear(figure, r, sign)



def ear(figure, r, sign):
    # Curled outer rim and concave concha, angled between the side and front views.
    phi, rad = np.meshgrid(np.arange(36)*np.pi/18, np.linspace(0,np.pi,25))
    u = np.sin(rad)*np.cos(phi)
    v = np.sin(rad)*np.sin(phi)
    k = np.cos(rad)
    hole = gauss((u-.035)/.52)*gauss((v-.090)/.66)*smooth(k*3)
    bump = .049*k-.038*hole+.011*gauss((u+.52)/.18)*gauss(v/.27)*smooth(k*3)
    width = r.ear_h*.461
    dx = (u+.14*v)*width*(1+.09*v)
    x = sign*(r.ear_w-.079+.73*dx+.704*bump)
    y = -r.ear_y+.002+v*r.ear_h*.512
    z = r.ear_z+.031-.735*dx+.68*bump
    vertices = np.stack([x,y,z], -1)
    faces = grid_faces(*x.shape)
    if sign>0:
        faces = faces[:,::-1]
    # Helix, antihelix and lobe use the same warm diffuse colours as the cheek.
    ring = gauss((np.hypot(u*.94,v)-.77)/.11)*smooth(k*4)
    color = r.skin-[0,6,6]+hole[:,:,None]*[-7,-30,-24]+ring[:,:,None]*[8,8,4]
    figure.add(vertices, faces, color)
    if r.stud==sign or r.drops:
        a,b=np.meshgrid(np.arange(14)*np.pi/7,np.linspace(0,np.pi,10))
        sphere=np.stack([np.cos(a)*np.sin(b),np.sin(a)*np.sin(b),np.cos(b)],-1)
        target=[sign*(r.width+.012),-r.ear_y-r.ear_h*.29,.09]
        pts=vertices.reshape(-1,3)
        loc=pts[np.argmin(np.linalg.norm(pts-target,axis=1))]+[sign*.004,0,.007]
        def bead(x,y,z,rad,c):
            figure.add(loc+[x,y,z]+rad*sphere,grid_faces(*a.shape),c)
        if r.stud==sign:bead(0,0,0,.013,[87,60,46])
        if r.drops:
            bead(0,-.024,.011,[.006,.032,.006],[198,166,104])
            for j in range(3):
                for k in range(5):
                    u=k*np.pi*.4+.6*j;rad=.007+j*.011
                    bead(rad*np.cos(u),-.070-.045*j,.011+rad*np.sin(u),[.019,.038,.017],[248-4*j,236-4*j,215-4*j])


from expression_art import paint_face
