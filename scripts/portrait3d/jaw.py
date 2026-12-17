from vision import front,skinmap
import numpy as np
from scipy import ndimage as ndi
def contour(pic,t):
    p,x,y=front(pic,t)
    h=t['chin']-t['top']; eye=(t['eye']-t['top'])/h
    y=y*(t['gap']/80/h)+eye
    x=x*(t['gap']/80/h)
    # Scan a median of both cheeks at multiple levels, with a monotone envelope.
    valid=skinmap(p)&(p[:,:,1]>t['skin'][1]-19)
    values=[]
    for level in [.705,.76,.805,.855,.895,.935,.961,.98]:
        widths=[]
        for row in np.where(abs(y[:,0]-level)<.009)[0]:
            q=x[row][valid[row]&(abs(x[row])<.39)]
            if len(q)>3:widths.append(np.ptp(q)*.5)
        values.append(float(np.median(widths)) if widths else 0.)
    return values
