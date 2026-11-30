import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const root=new URL('../public/assets/maps/',import.meta.url);
const catalog=JSON.parse(readFileSync(new URL('../lib/catalog.json',import.meta.url),'utf8'));
const notice=JSON.parse(readFileSync(new URL('stanford/NOTICE.json',root),'utf8'));
const c={URL,document:{baseURI:'https://parallel.example/'}};
vm.createContext(c);vm.runInContext(readFileSync(new URL('../public/map-sources.js',import.meta.url),'utf8'),c);
const source='https://tiles.openfreemap.org/planet/20261011_080001_pt/';
function point(lng,lat,z){const n=2**z;return [(lng+180)/360*n,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n];}
function localTile(z,x,y){
 const key=[z,x,y].join('/'),r=c.ParallelMapSources.request(source+key+'.pbf');
 assert.equal(r.url,'https://parallel.example/assets/maps/stanford/tiles/'+key+'.pbf','same-origin routing for '+key);
 assert(existsSync(new URL('stanford/tiles/'+key+'.pbf',root)),'tile file exists for '+key);
}

test('every public landmark has actual same-origin vector tiles at all regional detail zooms',()=>{
 assert(catalog.places.length>=50,'the expanded world has at least 50 public landmarks');
 for(const p of catalog.places){assert(Number.isFinite(p.lng)&&Number.isFinite(p.lat),p.id);for(let z=3;z<=14;z++){const [x,y]=point(p.lng,p.lat,z);localTile(z,Math.floor(x),Math.floor(y));}}
});

test('the full Mountain View desktop viewport stays on local tiles at detailed zooms',()=>{
 // A viewport contains neighboring tiles, not only the tile under its center.
 // This catches the prior failure where eastern landmarks existed outside the cached campus rectangle.
 const center=[-122.087,37.416],viewZoom=13.5,width=1280,height=720;
 for(const z of [13,14]){
  const [cx,cy]=point(...center,z),pixelsPerTile=512*2**(viewZoom-z),dx=width/2/pixelsPerTile,dy=height/2/pixelsPerTile;
  for(let x=Math.floor(cx-dx);x<=Math.floor(cx+dx);x++)for(let y=Math.floor(cy-dy);y<=Math.floor(cy+dy);y++)localTile(z,x,y);
 }
});

test('regional map files match recorded integrity and the complete offline bundle remains under 50 MB',()=>{
 assert(notice.tiles.length>0);assert(notice.offlinePolicy.maxParallel<=4);
 const unique=new Set();for(const record of notice.tiles){const key=record.tile.join('/');assert(!unique.has(key));unique.add(key);const data=readFileSync(new URL('stanford/tiles/'+key+'.pbf',root));assert.equal(data.length,record.bytes,key+' byte count');assert.equal(createHash('sha256').update(data).digest('hex'),record.sha256,key+' integrity');}
 function bytes(dir){return readdirSync(dir,{withFileTypes:true}).reduce((sum,entry)=>{const path=new URL(entry.name+(entry.isDirectory()?'/':''),dir);return sum+(entry.isDirectory()?bytes(path):statSync(path).size);},0);}
 assert(bytes(root)<50_000_000,'combined map, font, sprite and metadata assets obey the bounded offline policy');
});

test('local coverage preserves worldwide navigation and never rewrites another host',()=>{
 for(let z=0;z<=2;z++)for(let x=0;x<2**z;x++)for(let y=0;y<2**z;y++)assert.equal(c.ParallelMapSources.request(source+[z,x,y].join('/')+'.pbf').url,'https://parallel.example/assets/maps/world/tiles/'+[z,x,y].join('/')+'.pbf');
 const foreign=source+'14/9000/6000.pbf';assert.equal(c.ParallelMapSources.request(foreign).url,foreign);
 const tile=notice.tiles[0].tile.join('/'),otherHost='https://other.example/planet/version/'+tile+'.pbf';assert.equal(c.ParallelMapSources.request(otherHost).url,otherHost);
});
