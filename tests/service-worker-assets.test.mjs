import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),prefix=source.slice(0,source.indexOf('const ASSETS='));
const c={};vm.createContext(c);vm.runInContext(prefix+';globalThis.manifest=FILES;globalThis.shell=FILES.filter(f=>!f.startsWith("./assets/maps/")&&!f.startsWith("./assets/models/")&&!f.startsWith("./assets/music/")&&!f.startsWith("./vendor/"));',c);
test('every service worker cache asset exists so updates cannot fail from a 404',()=>{
 assert.equal(new Set(c.manifest).size,c.manifest.length);for(const file of c.manifest){assert(file==='./'||existsSync(new URL('../public/'+file,import.meta.url)),file);}
});
test('installation leaves detailed map tiles, model, audio and map library to on-demand caching',()=>{
 assert(c.manifest.some(f=>f.endsWith('.pbf')));assert(c.shell.length<80);assert(!c.shell.some(f=>/\.(pbf|glb|wav)$/.test(f)));
});
