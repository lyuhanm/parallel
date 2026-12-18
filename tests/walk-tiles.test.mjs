import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {walkTiles} from '../public/portrait3d/walk-tiles.js';

function fixture(t){
  const seen=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    seen.push({url,options});
    if(url.protocol!=='file:')throw Error('No remote map allowed');
    return new Response(readFileSync(url));
  });
  return seen;
}

test('a walk in Mountain View uses on-disk streets and individual closed building footprints',async t=>{
  const seen=fixture(t),{signal}=new AbortController();
  const x=(-122.087+122.16972)*88400,z=(37.42872-37.416)*111200;
  const shapes=await walkTiles(x,z,signal);
  assert.equal(seen.length,1);
  assert.equal(seen[0].options.signal,signal);
  assert.equal(seen[0].options.redirect,'error');
  assert.match(seen[0].url.pathname,/\/assets\/maps\/stanford\/tiles\/14\/2635\/6353\.pbf$/);
  const houses=shapes.filter(a=>a.kind==='house');
  assert.ok(houses.length>10,'multipolygons split into multiple buildings');
  for(const kind of ['path','lane','road'])assert.ok(shapes.some(a=>a.kind===kind));
  for(const a of shapes){
    assert.ok(a.x1<x+90&&a.x2>x-90&&a.z1<z+90&&a.z2>z-90);
    if(a.kind!=='house')continue;
    assert.ok(a.h>0);
    for(const ring of a.paths)assert.deepEqual(ring[0],ring.at(-1));
  }
  await walkTiles(x+24,z,signal);
  assert.equal(seen.length,1,'walking within a tile reuses geometry');
});

test('at a four-tile corner the loaded buffers do not double-draw the same roof',async t=>{
  const seen=fixture(t);
  const shapes=await walkTiles(4039,2629);
  assert.equal(seen.length,4);
  const houses=shapes.filter(a=>a.kind==='house');
  assert.ok(houses.length>20);
  assert.ok(houses.some(a=>a.paths.length>1),'courtyards stay attached to their building');
  assert.equal(new Set(houses.map(a=>JSON.stringify(a.paths))).size,houses.length);
});

test('the campus and uncovered regions skip loading, missing data is harmless and cancellation propagates',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:404}));
  for(const [x,z] of [[0,0],[2100,-2100],[30000,0],[NaN,2500]])assert.deepEqual(await walkTiles(x,z),[]);
  assert.equal(fetch.mock.callCount(),0);
  assert.deepEqual(await walkTiles(-4200,-4200),[]);
  assert.equal(fetch.mock.callCount(),1);
  await assert.rejects(walkTiles(4000,4000,AbortSignal.abort()),{name:'AbortError'});
  assert.equal(fetch.mock.callCount(),1);
});
