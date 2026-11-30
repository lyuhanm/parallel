import Random from './random-life.cjs';
import catalog from './catalog.json' with {type:'json'};
const meters=(a,b)=>Math.hypot((a.lat-b.lat)*111000,(a.lng-b.lng)*88000);
export function sampleTrail(trail=[],position,at=Date.now()){
 const p=catalog.places.concat({id:'evgr',...Random.EVGR}).sort((a,b)=>meters(a,position)-meters(b,position))[0],place=p&&meters(p,position)<35?(p.id==='home'?'evgr':p.id):null,last=trail.at(-1);
 if(last&&at<=last.at)return trail;
 if(last&&last.place===place&&meters(last,position)<6&&at-last.at<30000)return trail;
 let points=trail.length>=256?trail.filter((_,i)=>i%2===0||i===trail.length-1):trail;
 return [...points,{lat:position.lat,lng:position.lng,at,place}];
}
