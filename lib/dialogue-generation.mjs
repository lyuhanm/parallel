import {decodeTurn,repeating,TURN_CONTRACT} from './dialogue-flow.mjs';
export const MIN_ENCOUNTER_MESSAGES=5;
export const mayFinish=(count,wantsToFinish)=>Number(count)>=MIN_ENCOUNTER_MESSAGES&&wantsToFinish;
const OPENING_CONTRACT='This encounter has fewer than five saved messages. For THIS turn, say MUST be a non-empty spoken line and mode MUST be reply or bridge; do not choose pause or null. Begin with an ordinary grounded remark or question about the supplied present activity, location or your own stated interests. If someone already spoke, answer or react to that actual remark and add one small new detail. You may express your own present preference or ask about another person; that is not an invented past event. Do not invent surroundings, agreement or completed actions. The optional-silence rule applies only after the opening exchange has been saved.';
// At most one quality repair. Every call still passes through the shared budget ledger.
export async function spokenTurn({ask,uid,key,instructions,input,history,speaker,generation,required=false,reply=false,replyGuard}){
 let rejected=null;
 for(let attempt=0;attempt<2;attempt++){
  const raw=await ask(uid,key+(attempt?'-repair':''),instructions+' '+TURN_CONTRACT+(required?' '+OPENING_CONTRACT:''),inputWithRepair(input,rejected,required),{generation,...(reply?{reply:true,...(replyGuard?{replyGuard}:{})}:{})});
  const turn=decodeTurn(raw),quality=turn.say?repeating(turn.say,history,speaker):{repeat:false};
  if(turn.say&&!quality.repeat)return turn;
  if(!required&&!quality.repeat)return {say:null,mode:'pause'};
  rejected={reason:quality.reason||'no-contribution',line:turn.say};
 }
 return {say:null,mode:'pause',deferred:true};
}
function inputWithRepair(input,rejected,required){return {...input,conversationGoal:required?'This encounter is just beginning. Contribute one short, specific, grounded line. Answer the latest question or respond to the actual remark, then add a personal preference, relevant detail or an actionable next step. Do not repeat greetings, advice or logistics. Never invent a past event, another person’s acceptance or a completed game move.':undefined,...(rejected?{qualityRepair:{...rejected,instruction:'The previous candidate was not sent. Give a different contribution that changes what the other person can respond to; do not paraphrase the rejected line. A settled point needs a connected next step, not another affirmation.'}}:{})};}
