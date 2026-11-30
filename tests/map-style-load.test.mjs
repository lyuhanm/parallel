import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const source=readFileSync(new URL('../public/map-sources.js',import.meta.url),'utf8');
test('map and diary share one bounded style load with an absolute same-origin sprite URL and independent style objects',async()=>{
 let requests=0;const c={URL,document:{baseURI:'https://example.invalid/app/'},AbortController,setTimeout,clearTimeout,structuredClone,fetch:async(url,options)=>{requests++;assert.equal(url,'https://example.invalid/app/assets/maps/world/style.json');assert(options.signal);return {ok:true,json:async()=>({version:8,sprite:'/assets/maps/world/sprite',layers:[]})};}};vm.createContext(c);vm.runInContext(source,c);
 const [a,b]=await Promise.all([c.ParallelMapSources.loadStyle(),c.ParallelMapSources.loadStyle()]);assert.equal(requests,1);assert.equal(a.sprite,'https://example.invalid/assets/maps/world/sprite');a.layers.push({id:'only-first-map'});assert.equal(b.layers.length,0);
});
test('a failed style load can recover on retry instead of keeping a rejected promise forever',async()=>{
 let n=0;const c={URL,document:{baseURI:'http://127.0.0.1:8896/'},AbortController,setTimeout,clearTimeout,structuredClone,fetch:async()=>({ok:++n>1,json:async()=>({sprite:'/assets/maps/world/sprite'})})};vm.createContext(c);vm.runInContext(source,c);await assert.rejects(c.ParallelMapSources.loadStyle());assert.equal((await c.ParallelMapSources.loadStyle()).sprite,'http://127.0.0.1:8896/assets/maps/world/sprite');assert.equal(n,2);
});

test('compact world style keeps roads, building names and global geography without sprite or pattern requests',()=>{
 const style=JSON.parse(readFileSync(new URL('../public/assets/maps/world/style.json',import.meta.url),'utf8'));
 assert.equal(style.version,8);assert(style.layers.length<=25);assert.equal(style.sprite,undefined);
 assert(style.sources.openmaptiles.tiles.length);assert.deepEqual(style.sources.openmaptiles.bounds,[-180,-85.05113,180,85.05113]);
 for(const layer of style.layers){assert.equal(layer.paint?.['fill-pattern'],undefined);assert.equal(layer.layout?.['icon-image'],undefined);}
 for(const id of ['water','landcover','roads','building','road-label','poi-label','building-label'])assert(style.layers.some(l=>l.id===id),id);
 assert(style.layers.find(l=>l.id==='building-label').minzoom<=16);
});
