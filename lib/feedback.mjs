import {randomUUID} from 'node:crypto';
import {database,transaction} from './db.mjs';
import {isModerator} from './safety.mjs';

const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export async function submitFeedback(uid,body={}){
 const category=body.category,text=typeof body.text==='string'?body.text.trim():'';
 if(!['bug','suggestion','other'].includes(category)||!text||text.length>2000||!/^[a-zA-Z0-9_-]{16,80}$/.test(body.requestId||''))throw fail('请选择反馈类型并填写 1–2000 字反馈。');
 return transaction(async c=>{
  await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['feedback-'+uid]);
  const known=(await c.query('SELECT id,status FROM parallel_feedback WHERE uid=$1 AND request_key=$2',[uid,body.requestId])).rows[0];if(known)return known;
  const count=(await c.query("SELECT count(*)::int AS count FROM parallel_feedback WHERE uid=$1 AND created>now()-interval '1 hour'",[uid])).rows[0]?.count||0;
  if(count>=5)throw fail('反馈提交过于频繁，请稍后再试。',429);
  const id=randomUUID();await c.query('INSERT INTO parallel_feedback(id,uid,category,text,request_key) VALUES($1,$2,$3,$4,$5)',[id,uid,category,text,body.requestId]);return {id,status:'open'};
 });
}
export async function feedbackList(uid,{admin=false}={}){
 if(admin&&!isModerator(uid))throw fail('只有管理员可以查看用户反馈。',403);
 if(!admin)return {feedback:(await database().query('SELECT id,category,text,status,reply,created,reviewed_at FROM parallel_feedback WHERE uid=$1 ORDER BY created DESC LIMIT 40',[uid])).rows};
 const [list,count]=await Promise.all([
  database().query("SELECT f.id,f.category,f.text,f.status,f.reply,f.created,f.reviewed_at,COALESCE(u.profile->>'name','User') AS sender_name FROM parallel_feedback f JOIN parallel_users u ON u.uid=f.uid ORDER BY (f.status='resolved'),f.created DESC LIMIT 80"),
  database().query("SELECT count(*)::int AS count FROM parallel_feedback WHERE status<>'resolved'")
 ]);
 return {feedback:list.rows,pending:count.rows[0]?.count||0};
}
export async function reviewFeedback(uid,id,body={}){
 if(!isModerator(uid))throw fail('只有管理员可以处理用户反馈。',403);
 const reply=typeof body.reply==='string'?body.reply.trim():'';
 if(!['open','in_review','resolved'].includes(body.status)||reply.length>1500||(body.status==='resolved'&&!reply))throw fail('请选择处理状态，处理完成时请填写回复（最多 1500 字）。');
 return transaction(async c=>{
  const item=(await c.query('SELECT id FROM parallel_feedback WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!item)throw fail('反馈不存在。',404);
  await c.query('UPDATE parallel_feedback SET status=$2,reply=$3,reviewed_by=$4,reviewed_at=now() WHERE id=$1',[id,body.status,reply,uid]);return {ok:true};
 });
}
