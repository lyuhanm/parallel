// All executable assets are pinned at build time and served from this origin.
// No portrait, account data, or environment settings belong in this bundle.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import lock from './portrait-runtime.json' with { type: 'json' };

const root = new URL('../public/portrait3d/runtime/', import.meta.url);
const target = new URL(lock.version + '/', root);
const origin = 'https://cdn.jsdelivr.net/pyodide/v' + lock.version + '/full/';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function asset([name, digest]) {
  const dest = new URL(name, target);
  const cached = await readFile(dest).catch(() => null);
  if (cached && hash(cached) === digest) return;
  let failure;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(origin + name, {signal: AbortSignal.timeout(45000), redirect:'error'});
      if (!response.ok) throw Error('Download failed for ' + name + ' (' + response.status + ')');
      const bytes = Buffer.from(await response.arrayBuffer());
      if (hash(bytes) !== digest) throw Error('Integrity check failed for ' + name);
      await writeFile(dest, bytes);
      return;
    } catch (error) { failure = error; }
  }
  throw failure;
}

const modules = [
  'auto_long','auto_short','body','charm','expression_art','feline','fibre_atlas',
  'frames','generate','ink','jaw','landmarks','mesh','portrait','quality',
  'smoke_lens','validate','vision'
];
const sources = {};
for (const name of modules) {
  sources[name] = await readFile(new URL('./portrait3d/' + name + '.py', import.meta.url), 'utf8');
}
await mkdir(target, {recursive:true});
await Promise.all(Object.entries(lock.sha256).map(asset));
await writeFile(new URL('engine.json', root), JSON.stringify(sources));
