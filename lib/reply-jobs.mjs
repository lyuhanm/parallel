import {database} from './db.mjs';
import {CONSENT_VERSION} from './safety.mjs';
// Outbox entry and human message are committed atomically. No generic AI-job busy gate.
export async function queueReply(c,uid,requestId,conversation,peerId){
 const id='reply-'+requestId;
 await c.query("INSERT INTO parallel_jobs(uid,id,kind,request,status,result) VALUES($1,$2,'peer-reply',$3,'queued',$4) ON CONFLICT DO NOTHING",[uid,id,{conversation,requestId,peerId},{attempt:0,nextAt:0,state:'pending'}]);return id;
}
export async function replyStatus(uid,conversation){const row=(await database().query("SELECT status,result FROM parallel_jobs WHERE uid=$1 AND kind='peer-reply' AND request->>'conversation'=$2 ORDER BY started DESC LIMIT 1",[uid,conversation])).rows[0];return row?{state:row.result?.state||'pending',pending:['queued','running'].includes(row.status),...(row.result?.reason?{reason:row.result.reason}:{}),...(row.result?.nextAt?{retryAt:Number(row.result.nextAt)}:{})}:null;}
// An explicit grant may wake this owner's existing conversations immediately.
// Feature defaults never substitute for either participant's separate AI consent.
export async function recoverConsentReplies(participant=null){
 // Only the latest unanswered message from the last 48 hours is reconsidered.
 const recovered=await database().query(`UPDATE parallel_jobs j SET status='queued',result=COALESCE(j.result,'{}'::jsonb)||'{"state":"pending","reason":"","nextAt":0,"dispatchAt":0,"lease":""}'::jsonb
 FROM parallel_conversations v,parallel_users sender,parallel_users recipient
 WHERE j.kind='peer-reply' AND j.status='completed' AND j.result->>'state' IN ('not_authorized','consent_required')
 AND v.id=j.request->>'conversation' AND sender.uid=j.uid AND recipient.uid=CASE WHEN v.a=j.uid THEN v.b ELSE v.a END
 AND j.uid IN (v.a,v.b) AND ($2::text IS NULL OR $2::text IN (v.a,v.b)) AND j.started>now()-interval '48 hours'
 AND sender.profile->'aiConsent'->>'version'=$1 AND sender.profile->'aiConsent'->>'profile'='true'
 AND recipient.profile->'aiConsent'->>'version'=$1 AND recipient.profile->'aiConsent'->>'profile'='true'
 AND COALESCE(recipient.profile->>'autoReply','true')<>'false'
 AND COALESCE(recipient.profile->>'autoSocial','true')<>'false'
 AND COALESCE(sender.profile->>'deleting','false')<>'true' AND COALESCE(recipient.profile->>'deleting','false')<>'true'
 AND COALESCE(sender.profile->'moderation'->>'suspended','false')<>'true' AND COALESCE(recipient.profile->'moderation'->>'suspended','false')<>'true'
 AND NOT EXISTS(SELECT 1 FROM parallel_blocks b WHERE (b.uid=sender.uid AND b.target=recipient.uid) OR (b.uid=recipient.uid AND b.target=sender.uid))
 AND (j.result->'draft' IS NOT NULL AND j.result->'draft'<>'null'::jsonb OR NOT EXISTS(SELECT 1 FROM parallel_charges c WHERE c.id LIKE j.uid||'-'||j.id||'-attempt-%'))
 AND EXISTS(SELECT 1 FROM parallel_messages m WHERE m.id=j.uid||'-'||(j.request->>'requestId') AND m.conversation=v.id AND m.hidden=false AND m.created>now()-interval '48 hours' AND NOT EXISTS(SELECT 1 FROM parallel_messages newer WHERE newer.conversation=m.conversation AND (newer.created,newer.id)>(m.created,m.id)))
 RETURNING j.uid,j.id`,[CONSENT_VERSION,participant]);
 return recovered.rows;
}
// Runs from the independent world supervisor, even if the sender has left the app.
export async function dispatchReplies(startJob,now=Date.now()){
 await recoverConsentReplies();
 await database().query("INSERT INTO parallel_jobs(uid,id,kind,request,status,result) SELECT m.sender,'reply-'||substring(m.id from char_length(m.sender)+2),'peer-reply',jsonb_build_object('conversation',m.conversation,'requestId',substring(m.id from char_length(m.sender)+2),'peerId',CASE WHEN c.a=m.sender THEN c.b ELSE c.a END),'queued','{\"attempt\":0,\"nextAt\":0,\"state\":\"pending\"}'::jsonb FROM parallel_messages m JOIN parallel_conversations c ON c.id=m.conversation WHERE m.kind='human' AND m.hidden=false AND m.created>now()-interval '48 hours' AND m.id LIKE m.sender||'-%' AND substring(m.id from char_length(m.sender)+2) ~ '^[a-zA-Z0-9-]{16,80}$' AND NOT EXISTS(SELECT 1 FROM parallel_messages newer WHERE newer.conversation=m.conversation AND (newer.created,newer.id)>(m.created,m.id)) AND NOT EXISTS(SELECT 1 FROM parallel_jobs j WHERE j.uid=m.sender AND j.id='reply-'||substring(m.id from char_length(m.sender)+2)) ORDER BY m.created DESC LIMIT 30 ON CONFLICT DO NOTHING");
 // Recover only uncharged/drafted failures. A charge with an unknown response is never repeated.
 await database().query(`UPDATE parallel_jobs j SET status='queued',result=COALESCE(result,'{}'::jsonb)||jsonb_build_object('state','pending','nextAt',0,'lease','','recoveries',COALESCE((result->>'recoveries')::int,0)+1) WHERE kind='peer-reply' AND status='completed' AND result->>'state'='unavailable' AND COALESCE(result->>'reason','')<>'response_uncertain' AND started>now()-interval '48 hours' AND COALESCE((result->>'recoveries')::int,0)<3 AND (result->'draft' IS NOT NULL AND result->'draft'<>'null'::jsonb OR NOT EXISTS(SELECT 1 FROM parallel_charges c WHERE c.id LIKE j.uid||'-'||j.id||'-attempt-%')) AND EXISTS(SELECT 1 FROM parallel_messages m WHERE m.id=j.uid||'-'||(j.request->>'requestId') AND m.hidden=false AND NOT EXISTS(SELECT 1 FROM parallel_messages newer WHERE newer.conversation=m.conversation AND (newer.created,newer.id)>(m.created,m.id)))`);
 await database().query(`UPDATE parallel_jobs j SET status='completed',result=COALESCE(result,'{}'::jsonb)||'{"state":"unavailable","reason":"response_uncertain","lease":""}'::jsonb WHERE kind='peer-reply' AND status='running' AND COALESCE((result->>'claimedAt')::numeric,0)<$1::bigint-300000 AND (result->'draft' IS NULL OR result->'draft'='null'::jsonb) AND EXISTS(SELECT 1 FROM parallel_charges c WHERE c.id LIKE j.uid||'-'||j.id||'-attempt-%')`,[now]);
 const rows=(await database().query("SELECT uid,id FROM parallel_jobs WHERE kind='peer-reply' AND ((status='queued' AND COALESCE((result->>'nextAt')::numeric,0)<=$1 AND COALESCE((result->>'dispatchAt')::numeric,0)<$1::bigint-120000) OR (status='running' AND COALESCE((result->>'claimedAt')::numeric,0)<$1::bigint-300000)) ORDER BY started LIMIT 30",[now])).rows;
 for(const row of rows){const r=await database().query("UPDATE parallel_jobs SET status='queued',result=COALESCE(result,'{}'::jsonb)||jsonb_build_object('dispatchAt',$3::bigint,'lease','') WHERE uid=$1 AND id=$2 AND (status='queued' OR (status='running' AND COALESCE((result->>'claimedAt')::numeric,0)<$3::bigint-300000)) RETURNING id",[row.uid,row.id,now]);if(!r.rowCount)continue;try{await startJob(row.uid,row.id);}catch{/* Durable queued request remains available for the next supervisor wake. */}}
}
export function replyRetry(error,attempt,now=Date.now()){
 const status=Number(error.status||0);if(![402,409,429].includes(status))return null;
 if(attempt>=8)return null;
 return {state:status===402?'waiting':'retrying',nextAt:now+Math.min(3600000,(status===402?900000:60000)*2**Math.min(5,attempt-1))};
}
