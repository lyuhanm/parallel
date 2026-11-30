const specific=new Set(['paused','human','consent','hibernating','meal','rest','budget','conflict','unavailable','late','no_exchange']);
// Preserve a blocker observed by the runner; never infer a historic cause from today's profile.
export function missedReason(execution={}){
 if(specific.has(execution.reason))return execution.reason;
 const arrivals=Object.keys(execution.arrivals||{});
 if(arrivals.length===1)return 'late';
 if(arrivals.length>=2)return 'no_exchange';
 return 'expired';
}
export function attendanceFor(execution={},status,uid,peer){return {reason:status==='missed'?missedReason(execution):execution.reason,blocker:execution.blocker===uid?'self':execution.blocker===peer?'peer':null,arrivedAt:execution.arrivals?.[uid]||null,peerArrivedAt:execution.arrivals?.[peer]||null,metAt:execution.metAt||null};}
