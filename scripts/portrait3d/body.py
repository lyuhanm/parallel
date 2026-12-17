"""Procedural crew-neck outfit, shoes and hands. Dimensions are in rest-pose metres."""
import numpy as np


def _ease(x):
    t = np.clip(x, 0., 1.)
    return t*t*(3-2*t)


def _pow(x, p):
    return np.sign(x)*abs(x)**p


def _palette(front, marks):
    """Sample panels well inside the garment, avoiding seams and cast shadows."""
    def sample(a, b, k, size):
        x, y = np.rint((1-k)*np.asarray(marks[a]) + k*np.asarray(marks[b])).astype(int)
        return np.median(front[max(0,y-size):y+size+1, max(0,x-size):x+size+1,:3], (0, 1))
    shirt = sample('neck_base','sweater_hem_center',.47,17)
    pants = np.mean([sample('hip_'+s,'knee_'+s,.55,14) for s in 'LR'], 0)
    shoe = np.mean([sample('ankle_'+s,'toe_'+s,.46,8) for s in 'LR'], 0)
    return shirt, pants, .65*shoe + .35*np.array([249,245,236])


def _strip(r, n):
    # Index a stack of closed sections, regardless of axis or handedness.
    i = np.arange((r-1)*n).reshape(-1,n)
    j = np.roll(i,-1,1)
    return np.stack([i,j,i+n, j,j+n,i+n],-1).reshape(-1,3)


def _rings(p, colors, caps=True):
    r, n = p.shape[:2]
    c = np.broadcast_to(colors, p.shape).reshape(-1,3)
    p = p.reshape(-1,3)
    f = _strip(r,n)
    if caps:
        i = np.arange(n)
        j = (i+1)%n
        l = (r-1)*n
        f = np.vstack([f, np.stack([j,i,i*0+r*n],1), np.stack([i+l,j+l,i*0+r*n+1],1)])
        p = np.vstack([p,p[:n].mean(0),p[-n:].mean(0)])
        c = np.vstack([c,c[:n].mean(0),c[-n:].mean(0)])
    return p,f,c


def _unit(a):
    return np.asarray(a) / np.linalg.norm(a)


def _tube(path, radii, axis, base, n=12):
    """Swept round profile with hemispherical ends defined by its radius samples."""
    t = np.arange(n)*2*np.pi/n
    tangent = np.gradient(np.array(path),axis=0)
    u = np.cross(tangent,axis)
    u /= np.linalg.norm(u,axis=1)[:,None]
    v = np.cross(tangent,u)
    v /= np.linalg.norm(v,axis=1)[:,None]
    p = np.asarray(path)[:,None,:] + np.asarray(radii)[:,None,None]*(
        u[:,None,:]*np.sin(t)[:,None]+v[:,None,:]*np.cos(t)[:,None])
    return _rings(p,base)


def build_body(add, front, marks, skin, chin_y, head_h, palette=None):
    # Keep footwear on the ground for both the natural and large-head options.
    h = chin_y / 1.24
    scale = np.array([np.sqrt(h),h,np.sqrt(h)])
    neck_r = np.clip(.161*head_h/scale[0], .046, .065)
    shirt,pants,shoe = _palette(front,marks) if palette is None else palette
    skin = np.asarray(skin,dtype=float)
    joints = {
        'Hips':[0,.724,0], 'Spine':[0,.858,-.003], 'Chest':[0,1.038,-.008],
        'Neck':[0,1.192,-.015], 'Head':[0,1.24+.076*head_h/h,-.010],
    }

    def mesh(parts, bones):
        v, f, c = parts
        a,b,d = v[f.T]
        if np.einsum('ij,ij',np.cross(a,b),d)<0:
            f = f[:,[0,2,1]]
        weights = bones(v) if callable(bones) else bones
        add(v*scale, f, np.clip(c,0,255), weights)

    def trunk(v):
        y = v[:,1]
        hip = 1-_ease((y-.784)/.16)
        chest = _ease((y-.946)/.14)
        neck = _ease((y-1.190)/.061)
        head = _ease((y-1.227)/.075)
        return {'Hips':hip,'Spine':1-hip-chest,'Chest':chest-neck,'Neck':neck-head,'Head':head}

    # A single surface from the lower welt to the clavicles and up into the head.
    # The two sides of each rolled edge share vertices with their adjacent panel.
    n = 64
    t = np.arange(n)*2*np.pi/n
    u,w = np.sin(t), np.cos(t)
    neck = neck_r
    collar = neck+.014
    rows = []
    def panel(y, rx, rz, shade=1., drop=0., color=shirt, mid=-.006, square=.88, rib=0.):
        # A low scoop in front and a higher neckline over the back.
        fall = drop*(.37*w + .63*w*w)
        ribbing = rib*np.cos(t*n/2)
        x = (rx+.00045*ribbing)*_pow(u,square)
        z = mid+(rz+.00045*ribbing)*_pow(w,square)
        y = y - fall
        height = _ease((1.185-y)/.13)*_ease((y-.78)/.1)
        ao = 1-.064*abs(u)**6*height - .022*np.maximum(-w,0)**2
        rows.append((np.stack([x,y,z],1),color*(shade*ao*(1+.015*ribbing))[:,None]))

    panel(.747,.145,.094,.76)
    panel(.738,.149,.099,.81)
    panel(.736,.154,.104,.87)
    panel(.739,.157,.107,.94,rib=.5)
    panel(.744,.158,.108,.97,rib=1)
    panel(.765,.158,.108,.98,rib=1)
    panel(.770,.157,.107,.94,rib=.5)
    panel(.772,.156,.106,.87)
    panel(.774,.157,.107,.88)
    panel(.777,.161,.110,.95)
    panel(.787,.164,.112,.995)
    panel(.803,.164,.113)
    panel(.832,.161,.112)
    panel(.872,.158,.109)
    panel(.920,.156,.106)
    panel(.970,.156,.105)
    panel(1.016,.158,.107)
    panel(1.065,.170,.109)
    panel(1.102,.174,.107,drop=.003)
    panel(1.129,.171,.104,drop=.008)
    panel(1.148,.161,.102,drop=.016)
    panel(1.161,.145,.100,drop=.022)
    panel(1.173,.123,.098,drop=.026)
    panel(1.183,.100,.095,.99,.032,square=.96)
    panel(1.188,collar+.023,.093,.92,.035,square=1)
    panel(1.190,collar+.021,.092,.86,.036,square=1)
    panel(1.193,collar+.020,.091,.96,.036,square=1)
    panel(1.198,collar+.016,.087,.995,.036,square=1,rib=.85)
    panel(1.206,collar+.004,.076,.99,.036,square=1,rib=.85)
    panel(1.207,collar+.001,.074,.98,.036,square=1)
    panel(1.206,collar-.001,.072,.89,.036,square=1)
    panel(1.202,collar-.002,.071,.76,.036,square=1)
    def flesh(y,r,rz,shade,drop=0,mid=-.015):
        panel(y,r,rz,1,drop,skin*np.array([.56+.44*shade,shade,.93*shade+.07]),mid,1)
    flesh(1.201,collar-.003,.070,.89,.036,-.006)
    flesh(1.204,collar-.005,.067,.96,.034,-.007)
    flesh(1.211,neck+.003,neck+.006,.98,.024,-.012)
    flesh(1.222,neck,neck+.001,.97,.011,-.015)
    flesh(1.235,neck-.001,neck,.94,.004,-.015)
    flesh(1.245,neck-.001,neck,.90,0,-.014)
    flesh(1.262,neck,neck,.85,0,-.012)
    flesh(1.24+.27*head_h/h,neck+.008,neck+.010,.84,0,.004)
    p,c = (np.stack(q) for q in zip(*rows))
    mesh(_rings(p,c),trunk)

    def sleeve(side,sign):
        shoulder = np.array([.136*sign,1.096,-.006])
        elbow = shoulder + np.array([.079*sign,-.183,0])
        wrist = elbow + np.array([.053*sign,-.185,.017])
        joints[side+'UpperArm'] = shoulder
        joints[side+'LowerArm'] = elbow
        joints[side+'Hand'] = wrist
        a = _unit(elbow-shoulder)
        b = _unit(wrist-elbow)
        L = np.linalg.norm(elbow-shoulder)
        M = np.linalg.norm(wrist-elbow)
        def arm_weight(v):
            d = (v-shoulder)@a
            low = _ease((d-L+.070)/.140)
            root = (1-_ease((d+.055)/.110))*.45
            return {'Chest':root,side+'UpperArm':1-low-root,side+'LowerArm':low}
        t = np.arange(32)*2*np.pi/32
        u,w = np.sin(t),np.cos(t)
        rows = []
        def band(d,r,deep,shade=1.,rib=0.):
            mix = _ease((d-L+.063)/.126)
            normal = _unit(a*(1-mix)+b*mix)
            cross = sign*_unit(np.cross([0,0,1],normal))
            out = sign*np.cross(normal,cross)
            ctr = (1-mix)*(shoulder+a*d) + mix*(elbow+b*(d-L))
            ribbing = rib*np.cos(t*16)
            x = (r+.0005*ribbing)*u
            z = (deep+.0005*ribbing)*w
            pts = ctr + x[:,None]*cross + z[:,None]*out
            inner = np.maximum(-u,0)**2
            value = shade*(1-.095*inner +.017*ribbing)
            rows.append((pts,shirt*value[:,None]))
        band(-.062,.014,.018,.90)
        band(-.056,.031,.036,.94)
        band(-.046,.037,.048,.98)
        band(-.033,.048,.056)
        band(-.017,.057,.061)
        band(.004,.062,.064)
        band(.032,.062,.065)
        band(.071,.060,.063)
        band(.115,.058,.061)
        band(.150,.056,.059)
        band(L-.036,.055,.058)
        band(L-.016,.055,.057)
        band(L,.055,.057,.99)
        band(L+.020,.054,.057,.99)
        band(L+.044,.054,.057)
        band(L+.071,.053,.056)
        d = L+M
        band(d-.085,.051,.054)
        band(d-.067,.049,.053)
        band(d-.055,.048,.052,.98)
        band(d-.046,.045,.049,.95)
        band(d-.040,.041,.044,.88)
        band(d-.038,.038,.042,.82)
        band(d-.036,.039,.043,.91)
        band(d-.033,.039,.043,.97,1)
        band(d-.008,.037,.041,.97,1)
        band(d-.004,.036,.040,.94)
        band(d-.002,.034,.038,.84)
        band(d-.002,.029,.032,.77)
        band(d-.007,.026,.029,.74)
        p,c = (np.stack(q) for q in zip(*rows))
        mesh(_rings(p,c),arm_weight)

        # Thumb on the inner, forward-facing edge; four curled fingers in a fan.
        down = _unit([sign*.11,-1,.1])
        outer = sign*_unit(np.cross([-sign*.47,0,.88],down))
        forward = sign*np.cross(down,outer)
        def at(d,x=0,z=0):
            return wrist+d*down+x*outer+z*forward
        t = np.arange(20)*2*np.pi/20
        rows = []
        for d,rx,rz,x,light in [
            (-.023,.023,.025,0,.85),(-.005,.027,.030,0,.89),
            (.005,.028,.031,0,.97),(.022,.028,.035,.002,1),
            (.043,.025,.038,.004,1),(.056,.022,.036,.004,1),
            (.066,.018,.034,.003,.98),(.074,.012,.029,.002,.96),
            (.078,.006,.019,.001,.95)]:
            pts = at(d,x)+np.sin(t)[:,None]*outer*rx+np.cos(t)[:,None]*forward*rz
            rows.append((pts, np.tile(skin*light,(len(t),1))))
        p,c = (np.stack(q) for q in zip(*rows))
        mesh(_rings(p,c),side+'Hand')
        for j, (z,end,r) in enumerate([(-.025,.108,.0097),(-.009,.126,.0106),(.008,.131,.011),(.025,.123,.0104)]):
            path,radii = [],[]
            for k,x,rad in [(0,0,.7),(.17,.005,1.07),(.36,.007,1),(.55,.005,.955),
                            (.74,0,.92),(.88,-.006,.85),(.94,-.009,.71),(.982,-.012,.45),(1,-.013,.2)]:
                path.append(at(.052+(end-.052)*k,x,z*(.95+.15*k)))
                radii.append(rad*r)
            mesh(_tube(path,radii,forward,skin*(.959+j*.012)),side+'Hand')
        thumb = [(.013,0,.016,.014),(.026,-.007,.028,.018),(.04,-.016,.036,.016),
                 (.055,-.025,.042,.014),(.070,-.033,.043,.012),(.083,-.037,.042,.011),
                 (.089,-.038,.041,.009),(.093,-.038,.040,.006),(.095,-.038,.039,.002)]
        mesh(_tube([at(*p[:3]) for p in thumb],[p[3] for p in thumb],forward,skin),side+'Hand')

    for side,sign in [('Left',1),('Right',-1)]:
        sleeve(side,sign)

    _trousers(mesh,pants,joints)
    for side,sign in [('Left',1),('Right',-1)]:
        _sneaker(mesh,side,sign,joints[side+'Foot'],shoe)
    return {k:(np.asarray(p)*scale).tolist() for k,p in joints.items()}


def _trousers(mesh,base,joints):
    """Outer half of the hip plus curved inseam forms the top ring of each leg."""
    Hip,Knee,Ankle = .718,.415,.107
    hx,kx,ax = .078,.095,.116
    outer,inner = 22,12
    n = outer+inner
    a = np.linspace(0,np.pi,outer+1)
    b = np.linspace(0,np.pi,inner+1)[1:-1]
    def waist(y,rx,rz,z):
        return np.stack([rx*_pow(np.sin(a),.88),np.full_like(a,y),z+rz*_pow(np.cos(a),.88)],1)
    top = [waist(*p) for p in [
        (.791,.140,.091,-.004),(.766,.148,.096,-.004),
        (.747,.150,.097,-.004),(.729,.151,.098,-.005),
        (.710,.152,.098,-.006),(.692,.152,.094,-.006)]]
    pt = np.vstack(top)
    seam = np.stack([0*b,.692-.022*np.sin(b),-.006-.094*_pow(np.cos(b),1.4)],1)
    edge = np.vstack([top[-1],seam])
    i = (np.arange(len(top)-1)[:,None]*(outer+1)+np.arange(outer)).ravel()
    j = i+outer+1
    ft = np.stack([i,i+1,j,i+1,j+1,j],1).reshape(-1,3)
    # Cap the waistband with a fan pointing toward the head after winding correction.
    i = np.arange(outer)
    ft = np.vstack([ft,np.stack([i+1,i,i*0+len(pt)],1)])
    pt = np.vstack([pt,[0,.791,-.004]])
    ct = base*(.85+.15*_ease((.745-pt[:,1])/.037))[:,None]

    t = np.r_[np.linspace(-.67,np.pi+.67,outer+1),
              np.linspace(np.pi+.67,2*np.pi-.67,inner+1)[1:-1]]
    s,c = _pow(np.sin(t),.9),_pow(np.cos(t),.9)
    rows = [(edge,np.tile(base,(n,1)))]
    def leg(y,x,rx,rz,z,shade=1,blend=1,fold=0):
        p = np.stack([x+rx*s, y+fold*(s+.3*c), z+rz*c],1)
        if blend<1:
            start = edge.copy()
            start[:,1] = y+(edge[:,1]-.692)*(1-blend)
            p = start*(1-blend)+p*blend
        ao = shade*(1-.084*np.maximum(-s,0)**4*_ease((y-.40)/.25))
        rows.append((p,base*ao[:,None]))
    leg(.678,.078,.075,.093,-.005,blend=.26)
    leg(.659,.079,.075,.091,-.004,blend=.66)
    leg(.639,.079,.075,.089,-.003)
    leg(.605,.080,.074,.087,-.002)
    leg(.566,.083,.073,.084,-.001)
    leg(.516,.087,.071,.080,.001)
    leg(.468,.091,.069,.076,.004)
    leg(.442,.093,.068,.074,.006)
    leg(.426,.094,.067,.073,.006)
    leg(.411,.095,.067,.072,.006)
    leg(.394,.096,.066,.072,.004)
    leg(.373,.097,.065,.071,.002)
    leg(.345,.099,.065,.071,0)
    leg(.305,.102,.064,.070,-.002)
    leg(.250,.106,.062,.068,-.002)
    leg(.197,.110,.060,.065,-.002)
    leg(.163,.112,.060,.064,-.001)
    leg(.147,.113,.062,.065,0,fold=.005)
    leg(.137,.114,.062,.065,0,.99,fold=.005)
    leg(.129,.115,.060,.063,0,.94,fold=.004)
    leg(.125,.115,.057,.061,0,.91,fold=.004)
    leg(.121,.115,.057,.061,0,.95,fold=.002)
    leg(.110,.116,.057,.061,0,.97)
    leg(.107,.116,.056,.060,0,.91)
    leg(.106,.116,.054,.058,0,.84)
    leg(.109,.116,.050,.054,0,.79)
    p,col = (np.stack(q) for q in zip(*rows))
    pl,fl,cl = _rings(p,col,False)
    i = np.arange(n)+(len(rows)-1)*n
    fl = np.vstack([fl,np.stack([i,np.roll(i,-1),i*0+len(pl)],1)])
    pl = np.vstack([pl,pl[-n:].mean(0)])
    cl = np.vstack([cl,cl[-n:].mean(0)])
    half = np.vstack([pt,pl])
    faces = np.vstack([ft,fl+len(pt)])
    colors = np.vstack([ct,cl])
    v = np.vstack([half,half*[-1,1,1]])
    f = np.vstack([faces,faces[:,[0,2,1]]+len(half)])
    # Weld both sides at the centre seam and the top ring at the hips.
    v,index,inv = np.unique(v.round(7),axis=0,return_index=True,return_inverse=True)
    f = inv.ravel()[f]
    c = np.vstack([colors,colors])[index]
    high = _ease((v[:,1]-.623)/.132)
    low = 1-_ease((v[:,1]-.341)/.146)
    side_mix = _ease((v[:,0]+.028)/.056)
    weights = {'Hips':high}
    for side,sign,mix in [('Left',1,side_mix),('Right',-1,1-side_mix)]:
        joints[side+'UpperLeg'] = [sign*hx,Hip,0]
        joints[side+'LowerLeg'] = [sign*kx,Knee,.006]
        joints[side+'Foot'] = [sign*ax,Ankle,0]
        weights[side+'UpperLeg'] = mix*(1-high-low)
        weights[side+'LowerLeg'] = mix*low
    mesh((v,f,c),weights)


def _sneaker(mesh,side,sign,ankle,upper):
    # Each ring is specified by height, width and the forward/back limits.
    theta = np.arange(36)*2*np.pi/36
    s,c = _pow(np.sin(theta),.81),_pow(np.cos(theta),.81)
    angle = sign*.185
    right = np.array([np.cos(angle),0,-np.sin(angle)])
    front = np.array([np.sin(angle),0,np.cos(angle)])
    sole = upper*np.array([.885,.875,.854])
    origin = np.array([ankle[0],0,0])
    def pt(x,y,z):
        return origin+np.asarray(x)[...,None]*right+np.asarray(y)[...,None]*[0,1,0]+np.asarray(z)[...,None]*front
    sections = [
        (.000,.052,.148,-.056,.89,sole),
        (.001,.056,.152,-.060,.92,sole),
        (.004,.059,.156,-.063,.97,sole),
        (.008,.060,.157,-.064,1,sole),
        (.020,.060,.157,-.064,1,sole),
        (.023,.059,.156,-.063,.99,sole),
        (.024,.057,.154,-.061,.96,sole),
        (.025,.056,.153,-.060,.90,sole),
        (.026,.056,.153,-.060,.94,upper),
        (.030,.057,.154,-.061,.99,upper),
        (.041,.057,.153,-.061,1,upper),
        (.051,.056,.149,-.060,1,upper),
        (.060,.055,.140,-.060,1,upper),
        (.067,.054,.126,-.059,1,upper),
        (.071,.054,.107,-.059,1,upper),
        (.076,.053,.090,-.058,1,upper),
        (.085,.052,.074,-.057,.99,upper),
        (.096,.051,.060,-.055,.96,upper),
        (.105,.050,.053,-.054,.89,upper),
        (.115,.049,.050,-.052,.84,upper),
        (.130,.046,.046,-.048,.81,upper)]
    rows = []
    for y,r,toe,heel,shade,base in sections:
        z = .5*(toe+heel)+.5*(toe-heel)*c
        p = pt(r*s*(1+.07*c),y,z)
        rows.append((p,np.tile(base*shade,(len(p),1))))
    p,col = (np.stack(q) for q in zip(*rows))
    mesh(_rings(p,col),side+'Foot')
    for y,r,toe,heel,_,_ in sections[14:18]:
        x = np.linspace(-.029,.029,11)
        w = np.clip(abs(x/r/1.06),0,1)
        z = .5*(toe+heel)+.5*(toe-heel)*(1-w**(2/.81))**(.81/2)
        pts = pt(x,y+.001,z+.001)
        mesh(_tube(pts,[.002]+[.0036]*9+[.002],[0,0,1],upper*.907,8),side+'Foot')
