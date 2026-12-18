/* Exactly matches the sculpted face deformation, so lips cannot sink into a wider chin. */
(function(root){
 const clamp=(v,lo,hi,f)=>Math.min(hi,Math.max(lo,Number.isFinite(Number(v))?Number(v):f));
 const gaussian=(x,y,cx,cy,sx,sy)=>Math.exp(-(((x-cx)/sx)**2+((y-cy)/sy)**2));
 function relief(x,y){return .012*Math.exp(-(((y+.04)/.12)**2))+.012*(gaussian(x,y,-.136,-.080,.078,.087)+gaussian(x,y,.136,-.080,.078,.087))-.005*(gaussian(x,y,-.106,.024,.068,.048)+gaussian(x,y,.106,.024,.068,.048))+.010*gaussian(x,y,0,-.010,.032,.093)+.024*gaussian(x,y,0,-.073,.032,.032)+.010*(gaussian(x,y,-.027,-.079,.015,.020)+gaussian(x,y,.027,-.079,.015,.020))+.009*gaussian(x,y,0,-.135,.064,.043);}
 // Continuous cheek/jaw silhouettes retain the drawing's contour without a hard jaw band.
 function cheekScale(y,a){const cheek=(a.faceShape==='round'?.055:a.faceShape==='angular'?.006:.022)*Math.exp(-(((y+.045)/.14)**2)),jaw=(a.faceShape==='angular'?.022:a.faceShape==='round'?-.008:0)*Math.exp(-(((y+.18)/.060)**2));return 1+cheek+jaw;}
 function sculpt(x,y,z,a={}){const lower=Math.max(0,-y/.285);x*=clamp(a.faceWidth,.86,1.12,1)*(1-lower*(1-clamp(a.jawWidth,.65,1,.79)))*cheekScale(y,a);y*=1.13*(y<0?clamp(a.chinLength,.9,1.1,1):1);z*=.88;if(z>0)z+=relief(x,y);return [x,y,z];}
 function front(x,y,a={}){
  const r=.285,width=clamp(a.faceWidth,.86,1.12,1),jaw=clamp(a.jawWidth,.65,1,.79),chin=clamp(a.chinLength,.9,1.1,1),py=y/(1.13*(y<0?chin:1)),lower=Math.max(0,-py/r),px=x/(width*(1-lower*(1-jaw))*cheekScale(py,a));
  let z=Math.sqrt(Math.max(0,r*r-px*px-py*py))*.88;
  z+=relief(x,y);
  return z;
 }
 function mouthPoint(x,y,a={}){return [x,y,front(x,y,a)+.007];}
 function eyeFrame(side,a={}){const scale=clamp(a.eyeScale,.75,1.25,1),width=.074*scale,height=.047*scale,centerX=side*.105*clamp(a.eyeSpacing,.88,1.12,1),centerY=.017,tilt=clamp(a.eyeTilt,-.12,.12,0),base=front(centerX,centerY,a)+.008;return {width,height,centerX,centerY,tilt,base};}
 function eyeOutline(angle,side,a={}){const e=eyeFrame(side,a),x=Math.cos(angle)*e.width,y=Math.sin(angle)*e.height*Math.pow(Math.abs(Math.sin(angle)),.25)+side*x*e.tilt;return [x,y];}
 function eyeDepth(x,y,side,a={}){const e=eyeFrame(side,a),v=y-side*x*e.tilt;return front(e.centerX+x,e.centerY+y,a)+.008-e.base+.010*Math.max(0,1-(x/e.width)**2-(v/e.height)**2);}
 root.ParallelFaceSurface={front,mouthPoint,sculpt,eyeFrame,eyeOutline,eyeDepth};
})(globalThis);
