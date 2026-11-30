/* Small, asynchronous gestures; no inferred emotions or personality from a photo. */
(function(root){
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 function seed(text){let h=0;for(const c of String(text||''))h=(h*31+c.charCodeAt(0))%997;return h/997;}
 function sample(time,phase=0,talk=0,kind='social'){
  const t=Math.max(0,Number(time)||0),period=4.9+phase*2.1,cycle=(t+phase*7.3)%period;
  let blink=cycle<.075?1-smooth(cycle/.075):cycle<.19?smooth((cycle-.075)/.115):1;
  if(Math.floor((t+phase*7.3)/period)%4===3&&cycle>.29&&cycle<.45)blink=cycle<.35?1-smooth((cycle-.29)/.06):smooth((cycle-.35)/.10);
  const voice=Math.max(0,Math.sin(t*5.7+phase*3))*Math.max(0,Math.sin(t*2.4+.8));
  return {blink:kind==='sleep'?.045:Math.max(.045,blink),gazeX:(Math.sin(t*.53+phase*5)*.0023+Math.sin(t*.19+1)*.0015)*(kind==='sleep'?0:1),gazeY:['study','class'].includes(kind)?-.004:Math.sin(t*.37+phase*4)*.0014,headTilt:Math.sin(t*.39+phase*6)*.010,headNod:Math.sin(t*.91+phase*4)*(.004+talk*.011),browLift:Math.max(0,Math.sin(t*.56+phase*6))*.002*(.3+talk),mouthOpen:.001+talk*(.002+voice*.009),gesture:talk*(.5+.5*Math.sin(t*.92+phase*5))};
 }
 function approach(value,target,dt){return value+(target-value)*(1-Math.exp(-Math.max(0,Math.min(.1,dt))*6));}
 root.ParallelExpression={seed,sample,approach};
})(globalThis);
