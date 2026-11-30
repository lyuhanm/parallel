import {createHash,randomUUID} from 'node:crypto';
import {database,transaction} from './db.mjs';
export const CONSENT_VERSION='2026-10-14.1';
export const identityHash=uid=>createHash('sha256').update(uid).digest('hex');
export function isModerator(uid){return (process.env.PARALLEL_MODERATOR_HASHES||'').split(',').map(s=>s.trim()).filter(Boolean).includes(identityHash(uid));}
export function consentAllowed(profile,scope='profile'){return profile?.aiConsent?.version===CONSENT_VERSION&&profile.aiConsent[scope]===true&&!profile.deleting&&!profile.moderation?.suspended;}
export async function requireConsent(uid,scope='profile'){
 const row=(await database().query('SELECT profile FROM parallel_runtime_users WHERE uid=$1',[uid])).rows[0];
 if(!row||!consentAllowed(row.profile,scope))throw Object.assign(new Error(scope==='images'?'请先明确同意将照片或动漫形象交给 OpenAI 处理。':'请先确认 AI 资料授权；未确认时不会发送个人资料或发起 AI 交流。'),{status:403,code:'AI_CONSENT_REQUIRED'});
 return row;
}
export async function saveConsent(uid,input,source='settings'){
 if(input.version!==CONSENT_VERSION||typeof input.profile!=='boolean'||typeof input.images!=='boolean')throw Object.assign(new Error('请阅读并选择当前版本的 AI 授权。'),{status:400});
 const consent={version:CONSENT_VERSION,profile:input.profile,images:input.images,updatedAt:Date.now()};
 await transaction(async c=>{await c.query('INSERT INTO parallel_consent_events(id,uid,version,profile_allowed,images_allowed,source) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),uid,CONSENT_VERSION,input.profile,input.images,source]);await c.query("UPDATE parallel_users SET profile=jsonb_set(profile,'{aiConsent}',$2::jsonb),updated=now() WHERE uid=$1",[uid,JSON.stringify(consent)]);if(!input.profile)await c.query("UPDATE parallel_dialogues d SET status='interrupted',claim_until=0,ended_at=$2 FROM parallel_conversations v WHERE v.id=d.conversation AND (v.a=$1 OR v.b=$1) AND d.status='active'",[uid,Date.now()]);if(!input.profile)await c.query("UPDATE parallel_groups SET status='interrupted',claim_until=0,ended_at=$2 WHERE $1=ANY(members) AND status='active'",[uid,Date.now()]);});return consent;
}
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export async function fileReport(uid,body){
 if(!['message','avatar','profile','privacy'].includes(body.kind)||!['harassment','privacy','sexual','hate','fraud','violence','other','privacy_request'].includes(body.reason)||!/^[a-zA-Z0-9-]{16,80}$/.test(body.requestId||''))throw fail('举报信息不完整。');
 const kind=body.kind,detail=String(body.detail||'').trim().slice(0,1000);let subject=uid,messageId=null,snapshot={};
 if(kind==='message'){
  let row=(await database().query('SELECT m.id,m.sender,m.text,m.conversation FROM parallel_messages m JOIN parallel_conversations c ON c.id=m.conversation WHERE m.id=$1 AND (c.a=$2 OR c.b=$2)',[String(body.messageId||'').slice(0,220),uid])).rows[0];
  if(!row){const g=(await database().query('SELECT m.id,m.sender,m.text,m.group_id FROM parallel_group_messages m JOIN parallel_groups g ON g.id=m.group_id WHERE m.id=$1 AND $2=ANY(g.members)',[String(body.messageId||'').slice(0,220),uid])).rows[0];if(g)row={...g,conversation:null};}
  if(!row){const p=(await database().query('SELECT e.id,e.author AS sender,e.text,e.project FROM parallel_project_entries e JOIN parallel_projects p ON p.id=e.project WHERE e.id=$1 AND $2=ANY(p.members)',[String(body.messageId||'').slice(0,220),uid])).rows[0];if(p)row={...p,conversation:null};}
  if(!row||row.sender===uid)throw fail('只能举报你参与的对话中对方的消息。',403);subject=row.sender;messageId=row.id;snapshot={message:row.text,conversation:row.conversation,...(row.group_id?{groupId:row.group_id}:{}),...(row.project?{projectId:row.project}:{})};
 }else if(kind!=='privacy'){
  subject=String(body.peerId||'').slice(0,80);const row=(await database().query("SELECT uid,profile->>'name' AS name,profile->>'discoverable' AS discoverable,avatar->>'avatarId' AS avatar_id FROM parallel_runtime_users u WHERE uid=$1 AND uid<>$2 AND (profile->>'discoverable'='true' OR EXISTS(SELECT 1 FROM parallel_encounters e WHERE (e.a=$1 AND e.b=$2) OR (e.a=$2 AND e.b=$1)))",[subject,uid])).rows[0];if(!row)throw fail('无法举报未见过或不存在的用户。',403);snapshot={name:row.name,avatarId:kind==='avatar'?row.avatar_id:null};if(kind==='avatar'&&row.discoverable==='true')snapshot.image=(await database().query("SELECT avatar->>'image' AS image FROM parallel_users WHERE uid=$1 AND avatar->>'avatarId'=$2",[subject,row.avatar_id])).rows[0]?.image||null;
 }
 return transaction(async c=>{
  await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['report-'+uid]);
  const existing=(await c.query('SELECT id,status FROM parallel_reports WHERE reporter=$1 AND request_key=$2',[uid,body.requestId])).rows[0];if(existing)return existing;
  if((await c.query("SELECT count(*)::int AS count FROM parallel_reports WHERE reporter=$1 AND created>now()-interval '1 hour'",[uid])).rows[0].count>=10)throw fail('举报提交过于频繁，请稍后再试。',429);
  const id=randomUUID();await c.query("INSERT INTO parallel_reports(id,reporter,subject,kind,message_id,reason,detail,snapshot,request_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",[id,uid,subject,kind,messageId,body.reason,detail,snapshot,body.requestId]);return {id,status:'open'};
 });
}
export async function reportList(uid,admin=false){
 if(admin&&!isModerator(uid))throw fail('仅指定管理员可处理举报。',403);
 if(!admin)return (await database().query('SELECT id,kind,reason,status,resolution,created,reviewed_at FROM parallel_reports WHERE reporter=$1 ORDER BY created DESC LIMIT 40',[uid])).rows;
 return (await database().query("SELECT id,kind,reason,detail,snapshot-'image' AS snapshot,(snapshot ? 'image') AS has_image,status,resolution,created,subject,message_id FROM parallel_reports ORDER BY (status='open') DESC,created DESC LIMIT 80")).rows;
}
export async function reviewReport(uid,id,body){
 if(!isModerator(uid))throw fail('仅指定管理员可处理举报。',403);
 if(!['dismiss','hide_message','suspend','restore'].includes(body.action)||!String(body.note||'').trim())throw fail('请选择处理方式并填写处理说明。');
 return transaction(async c=>{
  const r=(await c.query('SELECT * FROM parallel_reports WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!r)throw fail('举报不存在。',404);
  if(body.action==='hide_message'){
   if(!r.message_id)throw fail('这项举报不包含可隐藏的消息。');
   await c.query('UPDATE parallel_project_entries SET hidden=true WHERE id=$1',[r.message_id]);
   if(r.snapshot.projectId)await c.query("UPDATE parallel_projects SET title=CASE WHEN title=$3 THEN COALESCE(record->>'originalTitle','Shared idea') ELSE title END,record=jsonb_set(record,'{decor}',COALESCE((SELECT jsonb_agg(d) FROM jsonb_array_elements(COALESCE(record->'decor','[]'::jsonb)) d WHERE d->>'owner'<>$2),'[]'::jsonb)) WHERE id=$1",[r.snapshot.projectId,r.subject,r.snapshot.message]);
   await c.query("UPDATE parallel_users SET profile=jsonb_set(profile,'{coaching}',COALESCE((SELECT jsonb_agg(q) FROM jsonb_array_elements(COALESCE(profile->'coaching','[]'::jsonb)) q WHERE q->>'id'<>$1),'[]'::jsonb)) WHERE profile ? 'coaching'",[r.message_id]);
   await c.query('UPDATE parallel_group_messages SET hidden=true WHERE id=$1',[r.message_id]);
   if(r.snapshot.groupId)await c.query("UPDATE parallel_groups SET status='interrupted',claim_until=0,ended_at=$2 WHERE id=$1",[r.snapshot.groupId,Date.now()]);
   await c.query('UPDATE parallel_messages SET hidden=true WHERE id=$1',[r.message_id]);
   await c.query("UPDATE parallel_conversations SET memory=COALESCE((SELECT jsonb_agg(q) FROM jsonb_array_elements(memory) q WHERE q->>'id'<>$1),'[]'::jsonb) WHERE id=$2",[r.message_id,r.snapshot.conversation]);
   await c.query("UPDATE parallel_dialogues SET status='interrupted',claim_until=0,ended_at=$2 WHERE conversation=$1 AND status='active'",[r.snapshot.conversation,Date.now()]);
  }
  if(['suspend','restore'].includes(body.action)){
   if(r.subject===uid)throw fail('管理员不能通过此处停用自己。');
   await c.query("UPDATE parallel_users SET profile=jsonb_set(profile,'{moderation}',$2::jsonb),autopilot=autopilot||$3::jsonb WHERE uid=$1",[r.subject,JSON.stringify({suspended:body.action==='suspend',updatedAt:Date.now(),reason:String(body.note).slice(0,500)}),JSON.stringify({engineVersion:0,...(body.action==='suspend'?{enabled:false,generation:'',pauseReason:'moderation'}:{pauseReason:''})})]);
   if(body.action==='suspend')await c.query("UPDATE parallel_dialogues d SET status='interrupted',claim_until=0,ended_at=$2 FROM parallel_conversations v WHERE v.id=d.conversation AND (v.a=$1 OR v.b=$1) AND d.status='active'",[r.subject,Date.now()]);
  }
  const note=String(body.note).trim().slice(0,500);await c.query("UPDATE parallel_reports SET status=$2,resolution=$3,reviewed_at=now() WHERE id=$1",[id,body.action==='dismiss'?'dismissed':'resolved',note]);
  await c.query('INSERT INTO parallel_moderation_actions(id,report,moderator,subject,action,note) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),id,uid,r.subject,body.action,note]);return {ok:true};
 });
}
