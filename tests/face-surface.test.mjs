import {test} from 'node:test';
import assert from 'node:assert/strict';
await import('./reference-rig/face-surface.js');
const {front,mouthPoint}=globalThis.ParallelFaceSurface;
test('the old mouth corners intersect the face but the new lips stay outside every supported face shape',()=>{
 assert(front(.037,-.139,{chinLength:1.1})>.235,'reproduces the invisible original mouth corner');
 for(const faceWidth of [.86,1,1.12])for(const jawWidth of [.65,.79,1])for(const chinLength of [.9,1,1.1])for(const mouthWidth of [.75,1,1.2]){
  const a={faceWidth,jawWidth,chinLength};for(let i=0;i<=16;i++){const x=(i/8-1)*mouthWidth*.052,y=-.137+.009*(i/8-1)**2,p=mouthPoint(x,y,a);assert(p[2]>front(x,y,a)+.0069);assert(p.every(Number.isFinite));}
 }
});
test('the mouth surface is genuinely curved and has depth in a side view',()=>{const left=mouthPoint(-.045,-.128),middle=mouthPoint(0,-.137),right=mouthPoint(.045,-.128);assert.equal(left[2],right[2]);assert(middle[2]>left[2]);assert(middle[2]>.23);});

test('cheek and jaw depth remain smooth at the old cutoffs, avoiding a visible horizontal facial band',()=>{for(const py of [-.15,.07]){const y=py*1.13,above=front(0,y+.00001),below=front(0,y-.00001);assert(Math.abs(above-below)<.0001);}});
