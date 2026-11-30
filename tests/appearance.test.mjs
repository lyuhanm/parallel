import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanAppearance} from '../lib/avatar.mjs';
test('3D appearance accepts only visible drawing attributes and safe material colors',()=>{
 const a=cleanAppearance({hairStyle:'long',hairColor:'#48362A',skinColor:'#E1C7B5',glasses:true,age:99,gender:'guess',personality:'guess'});
 assert.equal(a.hairStyle,'long');assert(a.glasses);assert(!('age'in a));assert(!('gender'in a));assert(!('personality'in a));
 const b=cleanAppearance({hairStyle:'unknown',hairColor:'url(secret)',skinColor:'not-color'});assert.equal(b.hairColor,'#45463d');assert.equal(b.skinColor,'#e8bd99');
});
test('fine facial geometry is bounded and body/identity guesses cannot enter the appearance rig',()=>{const a=cleanAppearance({faceWidth:999,jawWidth:-7,eyeSpacing:Infinity,hairLength:'bad',bodyShape:'guess',eyeTilt:0});assert.equal(a.version,4);assert.equal(a.faceWidth,1.12);assert.equal(a.jawWidth,.65);assert.equal(a.eyeSpacing,1);assert.equal(a.eyeTilt,0);assert(!('bodyShape'in a));assert.equal(a.hairSweep,'both');assert.equal(cleanAppearance({hairSweep:'right'}).hairSweep,'right');});
