import {database,transaction} from './db.mjs';
import {isDormant} from './inactivity.mjs';
import {collectLife,current} from './life.mjs';
import {autonomyPreferences} from './autonomy-preferences.mjs';

export function autonomyState(u,now=Date.now()){
 if(u.profile.deleting)return 'deleting';
 if(u.profile.moderation?.suspended)return 'suspended';
 if(isDormant(u,now))return 'hibernating';
 if(u.profile.paused===true||u.autopilot?.pauseReason==='owner')return 'paused';
 if(u.life_enabled===false||!u.autopilot?.enabled)return 'not_started';
 return u.autopilot.generation?'running':'starting';
}

// Repair the missing onboarding start, including offline owners. Explicit stops,
// incomplete setup, privacy opt-outs and 30-day hibernation never opt back in.
export async function repairConsentedAutonomy(){
 const result=await database().query(`UPDATE parallel_users SET
  life_enabled=true,life_since=COALESCE(life_since,$1),life_cursor=$1,
  life_state=CASE WHEN life_enabled=false THEN life_state-'event' ELSE life_state END,
  autopilot=autopilot||'{"enabled":true,"engineVersion":0,"generation":"","nextTickAt":0,"message":"正在启动已授权的云端自主生活。"}'::jsonb
 WHERE profile->>'onboardingVersion'='9' AND avatar IS NOT NULL
  AND profile->>'discoverable'='true' AND profile->>'autoSocial'='true'
  AND COALESCE((profile->>'paused')::boolean,false)=false
  AND COALESCE((profile->>'deleting')::boolean,false)=false AND COALESCE((profile->'moderation'->>'suspended')::boolean,false)=false
  AND COALESCE(autopilot->>'pauseReason','')<>'owner'
  AND last_seen_at>now()-interval '30 days' AND NOT (dormancy ? 'since')
  AND (life_enabled=false OR COALESCE((autopilot->>'enabled')::boolean,false)=false)`,[Date.now()]);
 if(result.rowCount)console.info('parallel-autonomy-repair','activated',result.rowCount);
 return result;
}

// The owner performs one atomic start/stop instead of three partial requests.
export async function setAutonomy(uid,enabled,intervalMinutes,{preference=false}={}){
 await collectLife(uid);
 return transaction(async c=>{
  const u=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0],now=Date.now();
  if(enabled&&(u.profile.deleting||u.profile.moderation?.suspended))throw Object.assign(new Error('账号受限或注销期间不能开启自主生活。'),{status:403});
  if(enabled&&(!u.avatar||u.profile.onboardingVersion!==9))throw Object.assign(new Error('请先完成动漫形象和分身设置。'),{status:400});
  if(enabled&&isDormant(u,now))throw Object.assign(new Error('请重新打开应用，恢复休眠中的分身后重试。'),{status:409});
  const wasInactive=u.profile.paused||u.life_enabled===false;
  let s={...u.life_state};
  if(!enabled){
   const a=current(u,now);s.position=a.position;
   const e=a.controller==='human'?{...a,id:'human-'+u.control.startedAt}:s.event;if(e&&e.startAt<now){const start=Math.round(e.startAt),end=Math.round(Math.min(e.endAt,now));if(end>start)await c.query('INSERT INTO parallel_events(uid,id,record,start_at,end_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(uid,id) DO UPDATE SET record=EXCLUDED.record,end_at=EXCLUDED.end_at',[uid,e.id,{...e,startAt:start,endAt:end},start,end]);}
   delete s.event;delete s.pendingTogether;
   await c.query("UPDATE parallel_groups SET status='interrupted',claim_until=0,ended_at=$2 WHERE $1=ANY(members) AND status='active'",[uid,now]);
   await c.query("UPDATE parallel_dialogues d SET status='interrupted',ended_at=$2,claim_until=0 FROM parallel_conversations v WHERE v.id=d.conversation AND d.status='active' AND (v.a=$1 OR v.b=$1)",[uid,now]);
  }else if(wasInactive)delete s.event;
  const alreadyRunning=enabled&&u.autopilot.enabled&&!wasInactive;
  // Disabling the feature stops the worker without manufacturing an owner Pause.
  // This lets private friends re-enable replies without requiring public roaming.
  const ownerPaused=u.profile.paused===true||u.autopilot.pauseReason==='owner',paused=enabled?false:preference?ownerPaused:true;
  const auto={...u.autopilot,enabled,pauseReason:enabled?'':preference&&!ownerPaused?'preference':'owner',intervalMinutes:Math.min(120,Math.max(30,Number(intervalMinutes)||Number(u.autopilot.intervalMinutes)||60))};
  if(!alreadyRunning)Object.assign(auto,{generation:'',engineVersion:0,nextTickAt:0,message:enabled?'正在启动持久云端生活，调度会自动重试。':'你已暂停自主生活。'});
  const control=enabled?u.control:{mode:'schedule',version:Number(u.control?.version||0)+1};
  await c.query("UPDATE parallel_users SET profile=jsonb_set(profile,'{paused}',$2::jsonb)||$8::jsonb,life_enabled=$3,autopilot=$4,life_state=$5,life_since=COALESCE(life_since,$6),life_cursor=$6,control=$7,updated=now() WHERE uid=$1",[uid,JSON.stringify(paused),enabled,auto,s,now,control,enabled?autonomyPreferences():{}]);
  return auto;
 });
}
