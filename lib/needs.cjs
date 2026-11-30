(function(root){
const clamp=n=>Math.min(100,Math.max(0,Number(n)||0));
function rates(key,{social=false,extro=50}={}){
 const sleep=['sleep','nap'].includes(key),rest=['rest','idle','garden'].includes(key),meal=['meal','cook','bake','picnic'].includes(key),sport=['sport','yoga','hike','jog','dance','badminton','tennis'].includes(key),walk=['walk','travel','photo','shop'].includes(key);
 return {energy:sleep?.18:rest?.16:meal?.04:sport?-.36:walk?-.16:-.09,hunger:meal?-1.15:sleep?.08:sport?.24:walk?.18:.14,social:sleep?0:social?-(.12+(100-extro)*.002):.045+extro*.0012};
}
function apply(previous,minutes,key,options){const r=rates(key,options);return Object.fromEntries(['energy','hunger','social'].map(k=>[k,clamp((previous?.[k]??{energy:80,hunger:25,social:55}[k])+Math.max(0,minutes)*r[k])]));}
function advance(state,event,until,profile={},travelMs=0){
 if(!event)return state;const start=Math.max(Number(event.startAt)||until,Number(state.needsUpdatedAt)||Number(event.startAt)||until),end=Math.min(until,Number(event.endAt)||until);if(end<=start)return state;
 const arrival=(Number(event.startAt)||start)+travelMs,walkingEnd=Math.min(end,arrival);let needs=state.needs||{energy:80,hunger:25,social:55};
 if(walkingEnd>start)needs=apply(needs,(walkingEnd-start)/60000,'walk',{extro:profile.extro??50});
 const activeStart=Math.max(start,arrival);if(end>activeStart)needs=apply(needs,(end-activeStart)/60000,event.key,{extro:profile.extro??50,social:!!event.chatting||(event.participants?.length>1&&event.source==='shared-activity')});
 return {...state,needs,needsUpdatedAt:end};
}
const api={rates,apply,advance};root.ParallelNeeds=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
