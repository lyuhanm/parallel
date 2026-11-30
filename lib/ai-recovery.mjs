// Retry a new moment after a bounded cooldown. Never retry a charged request ID.
export function aiFailure(error,previous={},now=Date.now()){
 const count=Math.min(8,(now-Number(previous.lastAiErrorAt||0)>3600000?0:Number(previous.aiFailureCount||0))+1),status=Number(error.status||0);
 const reason=status===402?'budget':status===401||status===403?'authorization':status===429?'rate_limit':'temporary';
 const delay=reason==='budget'?60000:Math.min(3600000,(reason==='authorization'?900000:120000)*2**(count-1));
 return {aiSuspended:true,aiFailureCount:count,aiRetryAt:now+delay,aiPauseReason:reason,lastAiErrorAt:now};
}
export function mayResumeAI(autopilot,budget,now=Date.now()){
 return !!autopilot.aiSuspended&&budget.canRequest&&!budget.frozen&&now>=Number(autopilot.aiRetryAt||0);
}
export const aiRecovered={aiSuspended:false,aiRetryAt:0,aiPauseReason:'',message:''};
