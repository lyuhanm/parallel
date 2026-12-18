"""Build the selected strands model from one illustration. All files are ephemeral in the Web Worker."""
import json
from copy import copy
from pathlib import Path
from body import build_body
from frames import glasses
from mesh import Figure
from quality import clear_eyes, clear_sweater
from landmarks import landmarks
from validate import validate

import numpy as np
from types import SimpleNamespace
from PIL import Image
import vision,ink,jaw
import feline
import auto_long
import auto_short
import portrait

def hexcolor(rgb):
    return '#'+bytes(np.clip(np.rint(rgb),0,255).astype('uint8')).hex()

def wardrobe(pic,t):
    y,x=np.indices(pic.shape[:2])
    u=(x-t['cx'])/t['gap']
    v=(y-t['chin'])/t['gap']
    # Sample the centre of the torso, inside the circular crop.
    patch=(abs(u)<.53)&(v>1.04)&(v<1.5)&(pic[:,:,1]>88)&(pic[:,:,1]<241)&(np.ptp(pic,axis=2)<95)
    cloth=np.median(pic[patch],axis=0) if patch.sum()>52 else [159,166,138]
    # A large light patch below the chin suggests a collared shirt.
    # A narrow light neckline inside paired dark folds suggests a hood.
    white=(v>.35)&(v<1.30)&(abs(u)<.44)&(pic[:,:,0]>209)&(np.ptp(pic,axis=2)<38)
    folds=(pic[:,:,1]>95)&(pic[:,:,1]<140)&(np.ptp(pic,axis=2)<72)&(abs(u)>.46)&(abs(u)<1.18)&(v>.1)&(v<.60)
    ratio=white.sum()/t['gap']**2
    top='shirt' if ratio>.29 and np.min(cloth)>192 else 'hoodie' if .035<ratio<.23 and folds.sum()>.063*t['gap']**2 else 'sweater'
    return dict(top=top,color=hexcolor(cloth),bottom='trousers',bottomColor='#4b5361',shoes='#f4efdf',shoeStyle='sneakers',proportion='balanced')

def infer(pic):
    """Fit an unlabelled RGB portrait. No id, reference table or previous model is visible here."""
    if feline.is_feline(pic):
        return feline.cat_reference(pic)
    t=vision.locate(pic)
    d=vision.detail(pic,t)
    cut=auto_long.analyze_long(pic,t)
    long=cut['is_long']
    if not long:cut=auto_short.analyze_short(pic,t)
    r=SimpleNamespace(cut=cut,feline=False,repairs=[],front=None,wardrobe=wardrobe(pic,t))
    r.measured=dict(type='person',geom=t,detail=d,cut=cut)
    r.style=('low_pony' if cut['variant']=='tied' else cut['variant']) if long else 'short'
    r.analysis=dict(style=r.style,confidence=1.,volume=.5)
    r.length=cut.get('length',.74)
    r.line=cut.get('hairline',.28)
    r.part=cut.get('part',0.)
    r.ink=ink.trace(pic,t,d)
    r.contour=jaw.contour(pic,t)
    r.measured['marks']=ink.observations(r.ink)
    r.measured['contour']=r.contour
    # Strength follows the marks on the portrait, never a name or an account.
    r.warmth=np.clip((d['lip'][0]-d['lip'][1]-47)/32,0.,1.)
    r.soft=float(.53*long+.31*r.warmth+.16*np.clip((d['iris'][2]-23)/11,0.,1.))
    r.skin=np.minimum(np.array(t['skin'])+[5.,1.,3.],[254.,225.,201.])
    base=np.array(t['hair'])
    r.hair=np.array([.88*base,base,base*1.11+[5,5,4]])
    r.outfit_palette=tuple(np.array(list(bytes.fromhex(r.wardrobe[k][1:])),float) for k in ('color','bottomColor','shoes'))
    H=t['chin']-t['top']
    r.gap=t['gap']/H
    r.eye=(t['eye']-t['top'])/H
    r.width=t['width']/H
    r.depth=.370+(r.width-.322)*.15
    r.hair_w=r.width+(.135 if long else .086)
    ratio=np.clip(.846+1.86*(t['jaw']/H-.244),.775,.92)
    r.jaw=r.width*ratio
    r.shape='round' if ratio>.85 else 'oval'
    r.chin_z=-.011+(.85-ratio)*.05
    # Move from the bottom centre of the smile to the lip seam. The
    # painted stroke adds round caps at both ends of the measured line.
    stroke=np.clip(t['stroke'],3.,8.)
    r.mouth=(t['mouth']-t['top']-.30*stroke)/H
    r.mouth_width=np.clip((t['mw']-.91*stroke)/H,.095,.235)
    r.arc=np.clip(t['smile']/H,.007,.036)
    if 'lips' in r.ink:
        lip=r.ink['lips']
        r.mouth_width=np.clip((lip.width-3)*r.gap/80,.10,.214)
        r.mouth=np.clip(r.eye+lip.cy*r.gap/80,r.mouth-.012,r.mouth+.007)
    r.lip=np.clip(np.array(d['lip'])-[4,4,4],[126,76,58],[202,148,115])
    k=r.gap/80.
    nh,nw,nd,nb=d['nose']
    r.tip_y=r.nose=r.eye+np.clip((nb-1)*k,.098,min(.17,r.mouth-r.eye-.042))
    r.nose_height=np.clip((nh-3)*k,.041,.095)
    r.nose_width=np.clip((nw-2)*k,.029,.046)
    r.nose_len=.024+.137*r.nose_height-.0035*r.soft
    r.flip=1 if nd<0 else -1
    if abs(nd)<2.5:
        r.flip=1 if t['mx']<=t['cx'] else -1
    r.ear_h=np.clip(.65*r.gap+(.016 if not long else -.014),.165,.218)
    r.ear_w=r.width+(.077 if long else .077)
    r.ear_y=r.eye+.053
    r.ear_z=.009
    r.tilt=0.
    r.stud=d['stud']
    r.drops=d['drops']
    r.dot=None if d['mole'] is None else np.array(d['mole'])*k
    r.tint=d['glasses']=='tinted'
    r.glasses='square' if r.tint else (None if d['glasses']=='none' else d['glasses'])
    r.frame_color=np.array(d['frame'])
    by,bw,thick,arch,bo,*bcol=d['brow']
    r.browcol=np.clip(bcol,[42,34,29],[154,124,99])
    r.off=np.clip(bo*k,.0,.041)
    r.brow=r.eye+np.clip(by,-39,-30 if r.glasses else -24)*k
    rx,ry,lash,glint,*ec=d['iris']
    r.iris=np.array(ec) if not r.tint else np.array([40,34,29])
    r.glint=np.clip(glint,-rx*.42,rx*.42)*k
    r.eye_scale=max(rx/.066,ry/.079)*k
    cx,cy,w,h,*shadow=d['cheek']
    r.shadow=np.array(shadow)
    r.blush=np.clip(np.array([w,h])*k*.56,[.031,.026],[.051,.046])
    r.pose=np.array([rx,ry,min(36,lash),min(54,bw),thick*1.22,arch*1.18,cx,cy])*k
    r.m=dict(eye_L=t['eyes'][0],eye_R=t['eyes'][1],head_top=[t['cx'],t['top']],chin=[t['mx'],t['chin']],mouth_center=[t['mx'],t['mouth']],necklace=d['pendant'])
    return r


def build(ref, path):
    model = Figure()
    ref.raised_knot = False
    (feline.cat_head if ref.feline else portrait.head)(model, ref)
    glasses(model, ref)
    model.hair_start = len(model.parts)
    cut = copy(ref)
    # Preserve the reference parting on the face, soften it on the hair cap.
    cut.part = .32*ref.part + .68*(0 if abs(ref.part)<.045 else np.sign(ref.part)*.123)
    if ref.feline:
        feline.cat_hair(model, cut)
    elif ref.cut.get('is_long'):
        auto_long.auto_long(model, cut)
    else:
        auto_short.auto_short(model, cut)
    model.hair_end = len(model.parts)
    clear_eyes(model, ref)
    height = .32
    top = max(v[:,1].max() for v, *_ in model.parts)
    for v, *_ in model.parts:
        v[:,1] = (v[:,1]-top)/(1+top)
        v[:,2] -= .047
        v *= height
        v[:,1] += 1.6
    if ref.m.get('necklace'):
        from charm import necklace
        necklace(model)
    joints = build_body(model.add, ref.front, ref.m, ref.skin, 1.6-height, height, palette=ref.outfit_palette)
    joints['Head'] = [0, 1.6-height*1.023, -.01]
    clear_sweater(model, ref)
    model.export(joints, path)
    validate(path)
    if getattr(ref, 'tint', False):
        from smoke_lens import lenses
        lenses(path, ref)
    if path.stat().st_size >= 3_000_000:
        raise ValueError('Portrait exceeds the model size limit')


def pixel_traits(ref, face):
    """Quantize the same fitted geometry for the map's 44-pixel drawing."""
    if ref.feline:
        return dict(style='cat', hair=hexcolor(ref.patch), skin=hexcolor(ref.skin),
                    eyes=hexcolor(ref.iris), frames='none')
    def level(value, lo, hi):
        return -1 if value < lo else 1 if value > hi else 0
    cut = ref.cut['variant']
    frames = 'tinted' if ref.tint else (ref.glasses or 'none')
    jaw = ref.jaw / ref.width
    return dict(style='low_pony' if cut == 'tied' else cut,
                part=level(ref.part, -.045, .045), frames=frames,
                fringe=ref.cut.get('fringe', 'open'),
                frontLocks=[bool(side['front']) for side in ref.cut.get('sides', [])],
                narrowPart=bool(cut == 'parted' and ref.cut.get('span', .2) < .08),
                earrings=bool(ref.drops), necklace=bool(ref.m.get('necklace')),
                skin=hexcolor(ref.skin), hair=hexcolor(ref.hair[1]), eyes=hexcolor(ref.iris),
                face=-1 if jaw < .829 else 2 if jaw > .859 else 0,
                eyeSize=level(ref.pose[1], .041, .048),
                spacing=level(ref.gap / ref.width, .856, .963),
                nose=int(ref.nose_height > .077),
                mouth=level(ref.mouth_width, .151, .18), beard=face['beard'])


def generate(source, destination):
    with Image.open(source,formats=('WEBP','JPEG','PNG')) as original:
        if original.width!=original.height or not 256<=original.width<=4096 or getattr(original,'is_animated',False):
            raise ValueError('Expected a square still image')
        image = original.convert('RGB')
        if image.size!=(512,512):
            image = image.resize((512,512),Image.Resampling.LANCZOS)
        pic = np.array(image, float)
    ref = infer(pic)
    if not ref.feline and not (.44<ref.eye<.74 and .19<ref.gap<.43 and
            ref.eye+.10<ref.mouth<.94 and np.isfinite(ref.skin).all() and np.isfinite(ref.pose).all()):
        raise ValueError('Uncertain face landmarks')
    path = Path(destination)/'avatar.glb'
    build(ref, path)
    face = landmarks(path.parent, ref)
    return json.dumps(dict(face=face,skin=hexcolor(ref.skin),pixel=pixel_traits(ref, face),
                           wardrobe=ref.wardrobe,style=ref.style),allow_nan=False)
