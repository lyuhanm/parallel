// Progress describes time and things actually made in this virtual life, never real qualifications.
const areas={hobby:'creative',photo:'creative',journal:'creative',music:'creative',art:'creative',study:'learning',class:'learning',project:'learning',sport:'active',yoga:'active',hike:'exploring',travel:'exploring',walk:'exploring',social:'connection',club:'connection',movie:'connection',meal:'connection'};
export const SKILLS=['creative','learning','active','exploring','connection'];
export const growthLevel=minutes=>minutes>=600?4:minutes>=240?3:minutes>=90?2:minutes>=20?1:0;
export const growthArea=r=>r.scene==='meal'&&(r.participants||[]).length<2?null:areas[r.scene]||null;
// A replay is a view of receipts, never a new award or a second practice session.
export function growthTimeline(receipts=[],baseline=[]){
 const totals=Object.fromEntries(SKILLS.map(id=>[id,0])),out=new Map();
 for(const row of baseline){const area=growthArea({scene:row.scene,participants:row.scene==='meal'?['a','b']:[]});if(area)totals[area]+=Number(row.minutes)||0;}
 const unique=[...new Map(receipts.filter(r=>r?.id&&Number(r.minutes)>=10&&Number.isFinite(r.completedAt)).map(r=>[r.id,r])).values()].sort((a,b)=>a.completedAt-b.completedAt||a.id.localeCompare(b.id));
 for(const r of unique){const area=growthArea(r);if(!area)continue;const minutes=Math.min(240,Number(r.minutes)),before=totals[area],after=before+minutes;totals[area]=after;out.set(r.id,{area,minutes,beforeMinutes:before,afterMinutes:after,beforeLevel:growthLevel(before),afterLevel:growthLevel(after),completedAt:r.completedAt,threadId:r.threadId||''});}
 return out;
}
export function growthEvidence(receipts=[],creations=[]){
 const unique=[...new Map(receipts.filter(r=>r?.id&&Number(r.minutes)>=10).map(r=>[r.id,r])).values()],validWorks=[...new Map(creations.filter(w=>w?.id&&['sketch','melody','postcard','room'].includes(w.kind)).map(w=>[w.id,w])).values()];
 const skills=SKILLS.map(id=>{const rows=unique.filter(r=>growthArea(r)===id),minutes=rows.reduce((s,r)=>s+Math.min(240,Number(r.minutes)||0),0),level=growthLevel(minutes),next=[20,90,240,600,null][level];return {id,level,minutes,nextMinutes:next,days:new Set(rows.map(r=>r.day)).size,sources:rows.slice(-4).map(r=>r.id)};});
 return {skills,works:validWorks.length,places:[...new Set(unique.map(r=>r.place).filter(Boolean))],shared:unique.filter(r=>(r.participants||[]).length>1).length,completedExperiences:unique.length};
}
export function pathEvidence(path,receipts=[],works=[]){
 const steps=[...new Map(receipts.filter(r=>r.threadId===path.id&&r.minutes>=10).map(r=>[r.id,r])).values()],minutes=steps.reduce((s,r)=>s+Number(r.minutes),0),pieces=works.filter(w=>w.threadId===path.id),phase=pieces.length&&steps.length>=3&&minutes>=90?'made':steps.length>=3&&minutes>=90?'developing':steps.length?'trying':'starting';
 return {phase,steps:steps.length,minutes,works:pieces.length,lastStep:steps.at(-1)||null,next:phase==='made'?'continue':phase==='developing'?'make':steps.length?'build':'try'};
}
