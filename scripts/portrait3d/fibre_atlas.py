"""Directional accents in the free bottom rows of the existing GLB atlas.

One texture coordinate follows the width of a lock, the other keeps the
lighting from the mesh. Both blink materials read the same strand pattern.
"""
import numpy as np
from scipy.ndimage import gaussian_filter1d


def ramp(base, contrast, cap):
    rng = np.random.default_rng(827)
    base = np.asarray(base, float)
    lo,hi = np.maximum(.28*base,1), 1.32*base+[43,40,36]
    x = np.arange(1024)
    # Uneven clumps, each with a fine dark separation and a warm rim.
    # Keep the centres soft. A second, finer pattern is visible only close up.
    def field(scale):
        a = gaussian_filter1d(rng.normal(size=len(x)),scale,mode='wrap')
        return (a-a.mean())/a.std()
    layer = 3.35*field(4.8) + 2.85*field(1.36) + 2.12*field(.57)
    for q in np.cumsum(rng.uniform(6,24,100)):
        if q > 1018:break
        w = rng.uniform(.85,2.45)
        layer -= rng.uniform(5,12)*np.exp(-((x-q)/w)**2)
        layer += rng.uniform(4,11)*np.exp(-((x-q-1.35*w)/(.73*w))**2)
    layer -= np.mean(layer)
    # Shadows at intersections stay quiet. Stronger reflections sit on the
    # round outer surfaces, and blend into the lighter part of the ramp.
    t = np.linspace(0,1,96)[:,None,None]
    basecolor = lo+t*(hi-lo)
    strength = contrast*(.37+.71*np.sin(np.pi*t)**.88)
    grain = strength*layer[None,:,None]*[1.,.918,.81]
    if cap:
        # The first 180 columns are reserved for cropped sides. Generate
        # short grain there, avoiding comb lines running down to the ears.
        grain[:,:180]*=.24
        dust = rng.normal(size=(len(t),180))
        grain[:,:180] += (3.1*gaussian_filter1d(dust,.73,axis=0))[:,:,None]*[1.,.92,.82]
    return basecolor+grain, lo, hi


def install(model, coords, base, contrast=1., cap=False):
    import mesh
    export_plain = model.export
    def export(*args,**kwargs):
        swatch = mesh.swatch
        if len(model.parts)>160:
            raise ValueError('Hair ramp overlaps palette')
        atlas, lo, hi = ramp(base,contrast,cap)
        first = min(coords)
        def paint(image,c,idx):
            if idx not in coords:
                return swatch(image,c,idx)
            if idx==first:
                image[-len(atlas):]=atlas
            light = (c-lo)@(hi-lo)/np.sum((hi-lo)**2)
            u = coords[idx]
            if not (np.isfinite(u).all() and 2<u.min()<=u.max()<1022):
                raise ValueError('Hair coordinate outside atlas')
            return np.column_stack([u,928.5+95*np.clip(light,.035,.958)])/1024
        # Builders run in isolated processes. Restore the ordinary swatches
        # even if validation fails or the next portrait uses a different cut.
        mesh.swatch=paint
        try:return export_plain(*args,**kwargs)
        finally:mesh.swatch=swatch
    model.export = export
