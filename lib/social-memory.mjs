// Memories are verbatim excerpts from this pair's saved messages, never invented facts.
export function remember(previous=[],messages=[]){
 const all=new Map(previous.map(x=>[x.id,x]));
 for(const m of messages){if(!m.id||!m.text)continue;all.set(m.id,{id:m.id,sender:m.sender,kind:m.kind||'agent',quote:String(m.text).slice(0,420),created:m.created||new Date().toISOString()});}
 const rows=[...all.values()],score=m=>(/喜欢|觉得|因为|希望|上次|下次|约|prefer|love|because|next time|remember|I think/i.test(m.quote)?3:0)+Math.min(2,m.quote.length/120);
 const recent=rows.slice(-4),chosen=rows.slice(0,-4).sort((a,b)=>score(b)-score(a)).slice(0,8);
 return [...chosen,...recent].sort((a,b)=>String(a.created).localeCompare(String(b.created))).slice(-12);
}
export function choosePossibility(candidates,recent=[],random=Math.random){
 const valid=(Array.isArray(candidates)?candidates:[]).filter(p=>p&&typeof p.label==='string'&&p.label.trim()&&['social','walk','sport','study','meal','hobby','travel','class'].includes(p.scene)).slice(0,3);
 if(!valid.length)throw new Error('No valid spontaneous possibility.');
 const tokens=s=>new Set(String(s).toLowerCase().match(/[a-z]{3,}|[\u4e00-\u9fff]{2,}/g)||[]),past=recent.map(x=>tokens(x.activity||x.label||x));
 const weights=valid.map(p=>{const t=tokens(p.label+' '+p.reason);let overlap=0;for(const old of past){const union=new Set([...t,...old]).size;overlap=Math.max(overlap,[...t].filter(x=>old.has(x)).length/Math.max(1,union));}return Math.max(.08,1-overlap*.94);});
 let n=random()*weights.reduce((a,b)=>a+b,0);return valid.find((_,i)=>(n-=weights[i])<=0)||valid.at(-1);
}
