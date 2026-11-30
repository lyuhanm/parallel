/* Pure recorded-day playback. No live avatar movement, writes or invented journeys. */
(function(root){
 const valid=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng);
 function frames(d){return (d?.visits||[]).flatMap((v,i)=>(v.activities?.length?v.activities:[{at:v.at,endAt:v.lastAt}]).map((a,j)=>({stop:i,activity:j,at:a.at,endAt:Math.max(a.at,a.endAt||a.at),position:v.position}))).filter(f=>Number.isFinite(f.at)).sort((a,b)=>a.at-b.at||a.stop-b.stop||a.activity-b.activity);}
 function bounds(d){const fs=frames(d),times=(d?.route?.features||[]).flatMap(f=>f.properties?.times||[]).filter(Number.isFinite),start=Math.min(...fs.map(f=>f.at),...times),end=Math.max(...fs.map(f=>f.endAt),...times);return Number.isFinite(start)&&Number.isFinite(end)?{start,end}:null;}
 function at(d,time){
  const fs=frames(d);let frame=null;for(const f of fs)if(time>=f.at&&time<=f.endAt)frame=f;
  let position=frame?.position||null,transit=false;
  for(const segment of d?.route?.features||[]){const ps=segment.geometry?.coordinates||[],ts=segment.properties?.times||[];if(ps.length!==ts.length)continue;for(let i=1;i<ts.length;i++)if(Number.isFinite(ts[i-1])&&Number.isFinite(ts[i])&&ts[i]>ts[i-1]&&time>=ts[i-1]&&time<ts[i]){const ratio=(time-ts[i-1])/(ts[i]-ts[i-1]);position={lng:ps[i-1][0]+(ps[i][0]-ps[i-1][0])*ratio,lat:ps[i-1][1]+(ps[i][1]-ps[i-1][1])*ratio};transit=true;frame=null;}}
  // Older snapshots have stop times but no timed movement: show recorded stops, never infer travel.
  const prior=fs.filter(f=>f.at<=time).at(-1);if(!position&&prior)position=prior.position;
  return {frame:frame||prior,active:!!frame,position:valid(position)?position:null,transit};
 }
 const api={frames,bounds,at};root.ParallelDayReplay=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
