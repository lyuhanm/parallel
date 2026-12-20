import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {validatePortraitPayload} from '../lib/portrait-payload.mjs';
import {samplePortrait} from '../public/portrait3d/sample-art.js';
import lock from '../scripts/portrait-runtime.json' with {type:'json'};

// The production build stages Pyodide in this ignored folder. This test
// only uses local, integrity-checked packages and the built-in artwork.
const root=new URL('../public/portrait3d/runtime/',import.meta.url);
const packages=new URL(lock.version+'/',root);
test('dense short hair fits the upload budget and preserves round glasses',async t=>{
  if(!existsSync(new URL('engine.json',root)))return t.skip('Run scripts/build-portrait.mjs to stage the fitting runtime');
  for(const [file,digest] of Object.entries(lock.sha256)){
    const bytes=readFileSync(new URL(file,packages));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),digest,file);
  }
  t.mock.method(globalThis,'fetch',async()=>{throw Error('Offline test');});
  const {default:sharp}=await import('sharp');
  const svg=samplePortrait({hairStyle:'short',glasses:'round'});
  const png=await sharp(Buffer.from(decodeURIComponent(svg.slice(svg.indexOf(',')+1)))).resize(512,512).png().toBuffer();
  const {loadPyodide}=await import(new URL('pyodide.mjs',packages));
  const path=fileURLToPath(packages);
  const py=await loadPyodide({indexURL:path,packageBaseUrl:path,cdnUrl:path});
  await py.loadPackage(['numpy','pillow','scipy'],{checkIntegrity:true,messageCallback:()=>{}});
  py.FS.mkdir('/engine');
  const sources=JSON.parse(readFileSync(new URL('engine.json',root)));
  for(const [name,code] of Object.entries(sources)){
    assert.match(name,/^[a-z_]+$/);
    const source=readFileSync(new URL('../scripts/portrait3d/'+name+'.py',import.meta.url),'utf8');
    assert.ok(source===code,'Rebuild the stale portrait engine for '+name);
    py.FS.writeFile('/engine/'+name+'.py',code);
  }
  py.FS.writeFile('/tmp/portrait',png);
  const {face,skin,pixel}=JSON.parse(py.runPython(`
import sys
sys.path.insert(0, '/engine')
from generate import generate
generate('/tmp/portrait', '/tmp')
`));
  const glb=Buffer.from(py.FS.readFile('/tmp/avatar.glb'));
  assert.equal(pixel.frames,'round');
  assert.equal(face.glasses,true);
  assert.ok(glb.length<3_000_000);
  const packet=Buffer.concat([Buffer.from(JSON.stringify({face,skin,pixel})+'\n'),glb]);
  assert.equal(validatePortraitPayload(packet),packet);
});
