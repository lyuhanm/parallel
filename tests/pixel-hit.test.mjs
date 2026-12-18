import test from 'node:test';
import assert from 'node:assert/strict';
import {mapGesture} from '../public/campus-pixel/map.js';

test('a drag stays cancelled after returning to the same person and the next click works',()=>{
 const press=mapGesture();
 press.begin([200,220],false,false);
 assert.equal(press.move([201,221]),false);
 assert.equal(press.suppress(1),false);
 assert.equal(press.move([217,229]),true);
 assert.equal(press.move([200,220]),true);
 assert.equal(press.suppress(1),true);
 assert.equal(press.suppress(0),false,'keyboard activation remains usable');
 press.begin([200,220],false,false);
 assert.equal(press.suppress(1),false);
});

test('slight touch drift is a tap, pinching and cancelled touches are not',()=>{
 const press=mapGesture();
 press.begin([90,120],true,false);
 assert.equal(press.move([95,124]),false);
 assert.equal(press.suppress(1),false);
 press.begin([84,145],true,true);
 assert.equal(press.suppress(1),true);
 press.begin([91,120],true,false);
 assert.equal(press.move([91,132]),true);
 assert.equal(press.suppress(1),true);
 press.begin([91,120],true,false);
 press.cancel();
 assert.equal(press.suppress(1),true);
});
