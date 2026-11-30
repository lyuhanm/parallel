import {randomUUID} from 'node:crypto';
import {database,transaction} from './db.mjs';
import Random from './random-life.cjs';
import catalog from './catalog.json' with {type:'json'};
import {isDormant,inactivityAt} from './inactivity.mjs';
// Caller holds the user row lock. Retain history and consent, retire the worker generation.
export async function freezeUser(c,u,now=Date.now()){
 if(u.dormancy?.since||!isDormant(u,now))return u;
 const since=inactivityAt(u),old=u.life_state?.event,position=old?Random.coordinates(old,since):(u.life_state?.position||Random.EVGR);
 if(old&&old.startAt<since){const start=Math.round(old.startAt),end=Math.round(Math.min(old.endAt,since));if(end>start)await c.query('INSERT INTO parallel_events(uid,id,record,start_at,end_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(uid,id) DO UPDATE SET record=EXCLUDED.record,end_at=EXCLUDED.end_at',[u.uid,old.id,{...old,startAt:start,endAt:end},start,end]);}
 const dormancy={since,position},autopilot={...u.autopilot,generation:'',engineVersion:0,nextTickAt:0};
 await c.query('UPDATE parallel_users SET dormancy=$2,autopilot=$3 WHERE uid=$1',[u.uid,dormancy,autopilot]);
 await c.query("UPDATE parallel_dialogues d SET status='interrupted',ended_at=$2,claim_until=0 FROM parallel_conversations v WHERE v.id=d.conversation AND d.status='active' AND (v.a=$1 OR v.b=$1)",[u.uid,Math.round(since)]);
 return {...u,dormancy,autopilot};
}
export async function hibernateExpired(){
 const ids=(await database().query("SELECT uid FROM parallel_users WHERE last_seen_at<=now()-interval '30 days' AND NOT (dormancy ? 'since') LIMIT 200")).rows;
 for(const {uid} of ids)await transaction(async c=>{const u=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0];if(u)await freezeUser(c,u);});
}
export async function recordVisit(uid,now=Date.now()){
 return transaction(async c=>{
  let u=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0];
  const resumed=isDormant(u,now);if(resumed)u=await freezeUser(c,u,now);
  if(resumed){
   const position=u.dormancy.position,state={...u.life_state,position,event:Random.choose(now,u.profile,{...u.life_state,position},randomUUID(),catalog.places)};
   // Do not backfill a month of imaginary activity or restart a manually paused avatar.
   await c.query("UPDATE parallel_users SET last_seen_at=$2,dormancy='{}',life_state=$3,life_cursor=$4,autopilot=autopilot||'{\"generation\":\"\",\"engineVersion\":0,\"nextTickAt\":0}'::jsonb WHERE uid=$1",[uid,new Date(now),state,now]);
  }else await c.query('UPDATE parallel_users SET last_seen_at=$2 WHERE uid=$1 AND last_seen_at<$2::timestamptz-interval \'45 seconds\'',[uid,new Date(now)]);
  return {ok:true,resumed};
 });
}
