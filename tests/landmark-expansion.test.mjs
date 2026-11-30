import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {Life,Random,catalog,validPosition} from '../lib/life.mjs';
import {schedule} from '../lib/meals.mjs';
const at=Life.instant('2026-10-16',600),profile={lifePreferences:{wakeMinute:420,sleepMinute:1430}},publicPlaces=catalog.places.filter(p=>p.id!=='home');

test('at least fifty distinct public landmarks are identical in server, client and map catalogs',()=>{
 const server=JSON.parse(readFileSync(new URL('../lib/catalog.json',import.meta.url))),client=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url)));
 assert.deepEqual(client,server);assert(publicPlaces.length>=50);assert.equal(new Set(publicPlaces.map(p=>p.id)).size,publicPlaces.length);assert.equal(new Set(publicPlaces.map(p=>p.name)).size,publicPlaces.length);
 const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),list=source.slice(source.indexOf('const places='),source.indexOf(';\nconst people='));
 assert.deepEqual(JSON.parse(JSON.stringify(runInNewContext(list+';places'))),server.places);
 for(const p of publicPlaces){assert(validPosition(p),p.id);assert(p.cn&&p.name&&p.official.startsWith('https://'),p.id);assert(p.activities.length,p.id);}
 assert(new Set(publicPlaces.map(p=>p.region)).size>=4);assert(publicPlaces.some(p=>p.lng>-122.10));assert(publicPlaces.some(p=>p.lat>37.48));
});

test('every public landmark can become a compatible spontaneous destination, rather than being only a decorative map pin',()=>{
 const selected=new Set();
 for(let i=0;i<7000;i++){
  const event=Random.choose(at,profile,{position:Random.EVGR},'expanded-world-'+i,catalog.places);
  if(event.source!=='responsive-life'||event.place==='home')continue;
  selected.add(event.place);const p=publicPlaces.find(x=>x.id===event.place);assert(p.activities.includes(event.key),event.key+' at '+event.place);
  assert(Random.travelMs(event.destination,p)<15000);
 }
 assert.deepEqual(publicPlaces.filter(p=>!selected.has(p.id)).map(p=>p.id),[]);
});

test('expanded journeys retain minimum activity time, return before the owner home limit, and keep rest in the private room',()=>{
 let distant=false;
 for(let i=0;i<500;i++){
  const event=Random.choose(at,profile,{position:Random.EVGR},'expanded-timing-'+i,catalog.places);
  if(event.source!=='responsive-life')continue;
  const journey=Random.travelMs(event.origin,event.destination),minimum=(event.key==='meal'?20:10)*60000;
  assert(event.endAt-event.startAt-journey>=minimum);assert(event.endAt<=Random.returnBy(at,profile,event.destination,catalog.places));
  if(journey>60*60000)distant=true;
  if(['rest','nap','tidy','cook','bake','journal'].includes(event.key))assert.equal(event.place,'home');
 }
 assert(distant,'a nearby city outing can include its actual longer journey');
 const noOutings={...profile,lifePreferences:{...profile.lifePreferences,weekendTravel:false}};
 for(const key of ['walk','photo','meal','cafe'])assert(Random.venues(key,noOutings,Random.EVGR,catalog.places,at).every(p=>p.region==='campus'));
 assert(!validPosition({lat:37.8,lng:-122.4}));assert(!validPosition({lat:NaN,lng:-122.17}));
});

test('mandatory meals can use the expanded dining locations without changing lunch or dinner windows',()=>{
 const venues=new Set();for(let i=0;i<150;i++)for(const event of schedule('dining-fixture-'+i,'2026-10-16',profile,catalog.places)){venues.add(event.place);const p=catalog.places.find(p=>p.id===event.place);assert(p.activities?.includes('meal'));assert(event.minutes>=20&&event.minutes<=120);}
 for(const id of ['afdc','lakesidedining','wilburdining','coupagreen','coupay2e2'])assert(venues.has(id),id);
 assert.equal(readFileSync(new URL('../lib/random-life.cjs',import.meta.url),'utf8'),readFileSync(new URL('../public/random-life.js',import.meta.url),'utf8'));
});

test('a destination that cannot fit before a meal is excluded before walking starts',()=>{
 const near=catalog.places.find(p=>p.id==='oval'),limit=at+35*60000;
 for(let i=0;i<100;i++){
  const e=Random.choose(at,profile,{position:near},'short-gap-'+i,catalog.places,{allowVenue:(p,key)=>at+Random.travelMs(near,p)+(key==='meal'?20:10)*60000<=limit});
  if(e.source==='responsive-life'&&e.place!=='home')assert(at+Random.travelMs(near,e.destination)+(e.key==='meal'?20:10)*60000<=limit+15000,'the allowed venue cannot turn into a long journey');
 }
});
