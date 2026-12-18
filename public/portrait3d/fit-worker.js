// One job per worker. The input is one existing, authorized illustration.
// Assets, source and wheels come from the application origin. Only the in-memory
// filesystem sees the decoded bytes and the generated GLB.
import {loadPyodide} from './runtime/314.0.8/pyodide.mjs';

const runtime = new URL('./runtime/314.0.8/', import.meta.url).href;
async function fit(bytes) {
  const py = await loadPyodide({indexURL:runtime, packageBaseUrl:runtime, cdnUrl:runtime,
                                stdout:()=>{}, stderr:()=>{}});
  const [sources] = await Promise.all([
    fetch(new URL('./runtime/engine.json',import.meta.url), {redirect:'error',credentials:'same-origin'})
      .then(response => {if(!response.ok) throw Error('Missing engine'); return response.json();}),
    py.loadPackage(['numpy','pillow','scipy'], {checkIntegrity:true, messageCallback:()=>{}})
  ]);
  py.FS.mkdir('/engine');
  for (const [name, text] of Object.entries(sources)) {
    if (!/^[a-z_]+$/.test(name) || typeof text!=='string') throw Error('Invalid module');
    py.FS.writeFile('/engine/'+name+'.py',text);
  }
  self.postMessage({stage:'fitting'});
  py.FS.writeFile('/tmp/portrait',bytes);
  bytes.fill(0);
  const data = JSON.parse(py.runPython(`
import sys
sys.path.insert(0, '/engine')
from generate import generate
generate('/tmp/portrait', '/tmp')
`));
  const glb = py.FS.readFile('/tmp/avatar.glb').buffer;
  self.postMessage({stage:'ready',face:data.face,skin:data.skin,pixel:data.pixel,glb},[glb]);
}
self.onmessage = ({data}) => {
  self.onmessage=null;
  fit(data).catch(()=>self.postMessage({stage:'failed'})).finally(()=>self.close());
};
