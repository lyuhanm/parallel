import {randomUUID} from 'node:crypto';
import {start} from 'workflow/api';
import {dispatchReplies} from './reply-jobs.mjs';
import {cloudJob} from '../workflows/life.mjs';
import {cloudLife} from '../workflows/life.mjs';
import {database,transaction} from './db.mjs';
import {worldSupervisor} from '../workflows/world.mjs';
import {hibernateExpired} from './presence.mjs';
import {ENGINE_VERSION} from './version.mjs';
import {drainPortraits} from './portrait-service.mjs';
import {recoverDeletions} from './deletion.mjs';
import {expireMeetings} from './meetings.mjs';
import {repairConsentedAutonomy} from './autonomy.mjs';
export {ENGINE_VERSION};
// Upgrade only avatars whose owners already enabled cloud autonomy, including offline owners.
export async function upgradeEnabledEngines(){
 await recoverDeletions();
 await drainPortraits(database()).catch(()=>{});
 await hibernateExpired();
 await expireMeetings();
 await repairConsentedAutonomy();
 await dispatchReplies((uid,id)=>start(cloudJob,[uid,id]));
 const rows=(await database().query("SELECT uid,autopilot FROM parallel_users WHERE autopilot->>'enabled'='true' AND life_enabled=true AND NOT (dormancy ? 'since') AND last_seen_at>now()-interval '30 days' AND COALESCE((profile->>'paused')::boolean,false)=false AND COALESCE((profile->>'deleting')::boolean,false)=false AND COALESCE((profile->'moderation'->>'suspended')::boolean,false)=false AND (COALESCE((autopilot->>'engineVersion')::numeric,0)<$2 OR COALESCE((autopilot->>'nextTickAt')::numeric,0)+180000<$1) AND NOT EXISTS (SELECT 1 FROM parallel_dialogues d JOIN parallel_conversations c ON c.id=d.conversation WHERE d.status='active' AND d.claim_until>$1 AND (c.a=parallel_users.uid OR c.b=parallel_users.uid)) AND NOT EXISTS(SELECT 1 FROM parallel_groups g WHERE parallel_users.uid=ANY(g.members) AND g.status='active' AND g.claim_until>$1) LIMIT 200",[Date.now(),ENGINE_VERSION])).rows;
 for(const row of rows){const generation=randomUUID(),claimed=await database().query("UPDATE parallel_users SET autopilot=autopilot||$2::jsonb WHERE uid=$1 AND COALESCE(autopilot->>'generation','')=$3 AND autopilot->>'enabled'='true' AND life_enabled=true AND COALESCE((profile->>'paused')::boolean,false)=false AND COALESCE((profile->>'deleting')::boolean,false)=false AND COALESCE((profile->'moderation'->>'suspended')::boolean,false)=false AND COALESCE(autopilot->>'pauseReason','')<>'owner' AND NOT (dormancy ? 'since') AND last_seen_at>now()-interval '30 days' RETURNING uid",[row.uid,JSON.stringify({generation,engineVersion:ENGINE_VERSION,aiSuspended:row.autopilot.aiSuspended===true,message:'云端自主生活持续运行，附近相遇会自动交流。'}),row.autopilot.generation||'']);if(!claimed.rowCount)continue;
  try{const run=await start(cloudLife,[row.uid,generation]);await database().query("UPDATE parallel_users SET autopilot=autopilot||$2::jsonb WHERE uid=$1 AND autopilot->>'generation'=$3",[row.uid,JSON.stringify({runId:run.runId}),generation]);}
  catch{await database().query("UPDATE parallel_users SET autopilot=autopilot||$2::jsonb WHERE uid=$1 AND autopilot->>'generation'=$3",[row.uid,JSON.stringify({engineVersion:0,generation:row.autopilot.generation||'',message:'调度启动暂未完成，云端会自动重试。'}),generation]);}
 }
}
export async function ensureWorldScheduler(){
 const now=Date.now(),generation=await transaction(async c=>{await c.query('SELECT pg_advisory_xact_lock(78315002)');const row=(await c.query("SELECT value FROM parallel_meta WHERE key='world_scheduler_v15' FOR UPDATE")).rows[0],old=row?JSON.parse(row.value):null;if(old?.engine===ENGINE_VERSION&&old.nextTickAt+180000>now)return null;const value={engine:ENGINE_VERSION,generation:randomUUID(),nextTickAt:now+600000};await c.query("INSERT INTO parallel_meta(key,value) VALUES('world_scheduler_v15',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify(value)]);return value.generation;});
 if(!generation)return;
 try{await start(worldSupervisor,[generation]);}catch{await database().query("DELETE FROM parallel_meta WHERE key='world_scheduler_v15' AND value::jsonb->>'generation'=$1",[generation]);throw Error('世界调度暂未启动，稍后重试。');}
}
export async function superviseWorld(generation){
 const active=await transaction(async c=>{const row=(await c.query("SELECT value FROM parallel_meta WHERE key='world_scheduler_v15' FOR UPDATE")).rows[0];if(!row)return false;const value=JSON.parse(row.value);if(value.generation!==generation)return false;value.lastTickAt=Date.now();value.nextTickAt=Date.now()+60000;await c.query("UPDATE parallel_meta SET value=$1 WHERE key='world_scheduler_v15'",[JSON.stringify(value)]);return true;});
 if(active)await upgradeEnabledEngines();return active;
}

let maintenance=null,maintenanceAt=0;
export function requestWorldMaintenance(now=Date.now()){
 if(maintenance)return maintenance;if(now-maintenanceAt<60000)return Promise.resolve();maintenanceAt=now;
 maintenance=ensureWorldScheduler().catch(()=>{maintenanceAt=0;console.warn('parallel-world-kick','deferred');}).finally(()=>{maintenance=null;});return maintenance;
}
