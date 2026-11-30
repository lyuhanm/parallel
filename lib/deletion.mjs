import {randomUUID} from 'node:crypto';
import {database,transaction} from './db.mjs';
import {identityHash} from './safety.mjs';
export async function prepareDeletion(uid){return transaction(async c=>{
 await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['erase-'+uid]);
 const u=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0];if(!u)throw Object.assign(new Error('账号不存在。'),{status:404});
 await c.query("INSERT INTO parallel_deletions(key,uid,state,restore) VALUES($1,$2,'prepared',$3) ON CONFLICT(key) DO NOTHING",[identityHash(uid),uid,{enabled:u.autopilot.enabled,lifeEnabled:u.life_enabled}]);
 await c.query("UPDATE parallel_users SET profile=jsonb_set(profile,'{deleting}','true'),life_enabled=false,autopilot=autopilot||$2::jsonb WHERE uid=$1",[uid,JSON.stringify({enabled:false,generation:randomUUID(),pauseReason:'deletion'})]);
 await c.query("UPDATE parallel_dialogues d SET status='interrupted',claim_until=0,ended_at=$2 FROM parallel_conversations c WHERE c.id=d.conversation AND (c.a=$1 OR c.b=$1) AND d.status='active'",[uid,Date.now()]);
});}
export async function abortDeletion(uid){await transaction(async c=>{const row=(await c.query('SELECT restore FROM parallel_deletions WHERE key=$1 FOR UPDATE',[identityHash(uid)])).rows[0];if(!row)return;await c.query("UPDATE parallel_users SET profile=profile-'deleting',life_enabled=$2,autopilot=autopilot||$3::jsonb WHERE uid=$1",[uid,row.restore.lifeEnabled,JSON.stringify({enabled:row.restore.enabled,generation:'',engineVersion:0,pauseReason:''})]);await c.query('DELETE FROM parallel_deletions WHERE key=$1',[identityHash(uid)]);});}
export async function purgeAccount(uid){return transaction(async c=>{
 await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['erase-'+uid]);await c.query('SELECT pg_advisory_xact_lock(78315002)');
 await c.query('DELETE FROM parallel_creations WHERE uid=$1',[uid]);
 await c.query("DELETE FROM parallel_read_marks WHERE uid=$1 OR (category='friends' AND position($1 in id)>0)",[uid]);
 await c.query('DELETE FROM parallel_feedback WHERE uid=$1',[uid]);
 await c.query("UPDATE parallel_feedback SET reply='',reviewed_by=NULL,reviewed_at=NULL,status='open' WHERE reviewed_by=$1",[uid]);
 await c.query('DELETE FROM parallel_occasions WHERE host=$1 OR $1=ANY(guests)',[uid]);
 await c.query("DELETE FROM parallel_weekly_social WHERE uid=$1 OR position($1 in record::text)>0",[uid]);
 await c.query("DELETE FROM parallel_life_receipts WHERE uid=$1 OR position($1 in record::text)>0",[uid]);
 await c.query('DELETE FROM parallel_life_threads WHERE uid=$1',[uid]);
 const projectIds=(await c.query('SELECT id FROM parallel_projects WHERE $1=ANY(members)',[uid])).rows.map(p=>p.id);
 const projectReports=(await c.query("SELECT id FROM parallel_reports WHERE snapshot->>'projectId'=ANY($1::text[])",[projectIds])).rows.map(p=>p.id);
 await c.query('DELETE FROM parallel_moderation_actions WHERE report=ANY($1::text[])',[projectReports]);
 await c.query('DELETE FROM parallel_reports WHERE id=ANY($1::text[])',[projectReports]);
 await c.query('DELETE FROM parallel_projects WHERE $1=ANY(members)',[uid]);
 await c.query('DELETE FROM parallel_relay WHERE uid=$1 OR conversation IN (SELECT id FROM parallel_conversations WHERE a=$1 OR b=$1)',[uid]);
 const groupRows=(await c.query('SELECT id,members FROM parallel_groups WHERE $1=ANY(members)',[uid])).rows;
 const groupIds=groupRows.map(g=>g.id),groupPeers=groupRows.flatMap(g=>g.members);
 await c.query('DELETE FROM parallel_groups WHERE id=ANY($1::text[])',[groupIds]);
 const related=(await c.query('SELECT id,a,b FROM parallel_conversations WHERE a=$1 OR b=$1',[uid])).rows;
 const conversations=related.map(r=>r.id),peers=[...new Set([...related.flatMap(r=>[r.a,r.b]),...groupPeers].filter(Boolean))];
 const reports=(await c.query("SELECT id FROM parallel_reports WHERE reporter=$1 OR subject=$1 OR snapshot->>'groupId'=ANY($2::text[])",[uid,groupIds])).rows.map(r=>r.id);
 await c.query('DELETE FROM parallel_moderation_actions WHERE moderator=$1 OR subject=$1 OR report=ANY($2::text[])',[uid,reports]);
 await c.query("DELETE FROM parallel_reports WHERE reporter=$1 OR subject=$1 OR snapshot->>'groupId'=ANY($2::text[])",[uid,groupIds]);
 await c.query('DELETE FROM parallel_dialogues WHERE driver=$1 OR conversation=ANY($2::text[])',[uid,conversations]);
 await c.query('DELETE FROM parallel_messages WHERE sender=$1 OR conversation=ANY($2::text[])',[uid,conversations]);
 await c.query('DELETE FROM parallel_conversations WHERE a=$1 OR b=$1',[uid]);
 for(const table of ['parallel_meetings','parallel_friendships','parallel_encounters'])await c.query('DELETE FROM '+table+' WHERE a=$1 OR b=$1',[uid]);
 await c.query('DELETE FROM parallel_blocks WHERE uid=$1 OR target=$1',[uid]);
 await c.query('DELETE FROM parallel_consent_events WHERE uid=$1',[uid]);
 await c.query("UPDATE parallel_users SET profile=profile-'coaching' WHERE uid=ANY($1::text[])",[peers]);
 // Legacy translation caches do not carry source IDs. Clear both participants’ caches to erase derived chat text.
 await c.query('DELETE FROM parallel_translations WHERE uid=$1 OR uid=ANY($2::text[])',[uid,peers]);
 // Remove pair memories/diary fragments from both sides, not just the deleted owner’s rows.
 for(const table of ['parallel_stories','parallel_events'])await c.query('DELETE FROM '+table+' WHERE uid=$1 OR position($1 in record::text)>0 OR EXISTS(SELECT 1 FROM unnest($2::text[]) cid WHERE position(cid in record::text)>0)',[uid,[...conversations,...groupIds]]);
 await c.query("UPDATE parallel_users SET life_state=life_state-'event' WHERE uid<>$1 AND life_state->'event'->>'groupId'=ANY($2::text[])",[uid,groupIds]);
 await c.query('DELETE FROM parallel_jobs WHERE EXISTS(SELECT 1 FROM unnest($1::text[]) gid WHERE position(gid in id)>0)',[groupIds]);
 await c.query('DELETE FROM parallel_jobs WHERE uid=$1 OR position($1 in id)>0 OR position($1 in request::text)>0 OR position($1 in COALESCE(result::text,\'\'))>0',[uid]);
 // Keep only anonymous accounting; pending outcomes retain their full reserve conservatively.
 await c.query("UPDATE parallel_charges SET id=gen_random_uuid()::text,uid='erased',status=CASE WHEN status='pending' THEN 'uncertain' ELSE status END,charged_day=CASE WHEN status='pending' THEN request_day ELSE charged_day END,accounted_nano=CASE WHEN status='pending' THEN reserve_nano ELSE accounted_nano END WHERE uid=$1 OR position($1 in id)>0",[uid]);
 await c.query('DELETE FROM parallel_users WHERE uid=$1',[uid]);
 await c.query("UPDATE parallel_deletions SET uid=NULL,state='done',restore='{}',updated=now() WHERE key=$1",[identityHash(uid)]);return {deleted:true};
});}
export async function recoverDeletions(){
 const rows=(await database().query("SELECT uid,state,updated FROM parallel_deletions WHERE uid IS NOT NULL AND state IN ('auth_deleted','uncertain','prepared') LIMIT 10")).rows;
 for(const r of rows){
  let confirmed=r.state==='auth_deleted';
  if(!confirmed)try{
   const exists=(await database().query('SELECT 1 FROM neon_auth."user" WHERE id=$1',[r.uid])).rowCount>0;
   confirmed=!exists;
   // A crashed preparation or unconfirmed upstream response must not freeze an existing account forever.
   // Wait past the maximum server request window, then use the authoritative auth table, never a cached session.
   if(exists&&Date.now()-new Date(r.updated).getTime()>10*60000){await abortDeletion(r.uid);continue;}
  }catch{}
  if(confirmed)try{await purgeAccount(r.uid);}catch{console.warn('parallel-deletion-cleanup-pending');}
 }
 await database().query("DELETE FROM parallel_deletions WHERE state='done' AND updated<now()-interval '31 days'");
}
