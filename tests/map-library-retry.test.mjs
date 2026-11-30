import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../public/web-app.js',import.meta.url),'utf8');
const loader=source.slice(source.indexOf('async function loadMapLibrary'),source.indexOf('\nlet vectorMap')).replace('import(url)','importMapModule(url)');

test('a failed dynamic map import retries a new module URL, then shares the recovered module',async()=>{
 const urls=[],workers=[],module={setWorkerUrl(url){workers.push(url);},setWorkerCount(n){assert.equal(n,1);}};let recover;
 const c={URL,document:{baseURI:'https://parallel.invalid/'},importMapModule(url){urls.push(url);if(urls.length===1)return Promise.reject(Error('temporary connection failure'));return new Promise(resolve=>recover=()=>resolve(module));}};
 vm.createContext(c);vm.runInContext('const MAP_LIBRARY="./vendor/maplibre-gl-v6.14.0.mjs";let mapLibraryPromise=null,mapLibraryAttempt=0;\n'+loader,c);
 await assert.rejects(c.loadMapLibrary(),/temporary connection/);assert.equal(urls[0],'./vendor/maplibre-gl-v6.14.0.mjs');
 const a=c.loadMapLibrary(),b=c.loadMapLibrary();assert.equal(urls.length,2,'concurrent map/footstep retries share one request');assert.equal(urls[1],'./vendor/maplibre-gl-v6.14.0.mjs?retry=1');recover();assert.equal(await a,module);assert.equal(await b,module);assert.equal(await c.loadMapLibrary(),module);assert.equal(urls.length,2);assert.deepEqual(workers,['https://parallel.invalid/vendor/maplibre-gl-worker-v6.14.0.mjs']);
});

test('normal map module loading keeps its canonical URL and every failed attempt advances the retry key',async()=>{
 const urls=[];let fail=true;const module={setWorkerUrl(){},setWorkerCount(){}};
 const c={URL,document:{baseURI:'https://parallel.invalid/'},importMapModule(url){urls.push(url);return fail?Promise.reject(Error('offline')):Promise.resolve(module);}};
 vm.createContext(c);vm.runInContext('const MAP_LIBRARY="./vendor/maplibre-gl-v6.14.0.mjs";let mapLibraryPromise=null,mapLibraryAttempt=0;\n'+loader,c);
 await assert.rejects(c.loadMapLibrary());await assert.rejects(c.loadMapLibrary());fail=false;assert.equal(await c.loadMapLibrary(),module);assert.deepEqual(urls,['./vendor/maplibre-gl-v6.14.0.mjs','./vendor/maplibre-gl-v6.14.0.mjs?retry=1','./vendor/maplibre-gl-v6.14.0.mjs?retry=2']);
});
