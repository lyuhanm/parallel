import Game from './board-game.cjs';
import {database,transaction} from './db.mjs';
import {current,activeHuman,canAct} from './life.mjs';
import {consentAllowed} from './safety.mjs';
import {meters} from './scene-context.mjs';
const fail=()=>Object.assign(new Error('这局桌游暂时无法继续。'),{status:409});
async function eligible(c,p,now){
 const rows=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=ANY($1::text[]) ORDER BY uid',[p.members])).rows;
 if(rows.length!==p.members.length||(await c.query('SELECT 1 FROM parallel_blocks WHERE uid=ANY($1::text[]) AND target=ANY($1::text[]) LIMIT 1',[p.members])).rowCount)throw fail();
 if((p.record.evidence||[]).length&&(await c.query('SELECT 1 FROM parallel_messages WHERE id=ANY($1::text[]) AND hidden=true UNION ALL SELECT 1 FROM parallel_group_messages WHERE id=ANY($1::text[]) AND hidden=true LIMIT 1',[p.record.evidence])).rowCount)throw fail();
 if(rows.some(u=>u.profile.paused||u.profile.deleting||u.profile.moderation?.suspended||!u.profile.discoverable||!u.profile.autoSocial||!consentAllowed(u.profile)||!u.life_enabled||!u.autopilot.enabled))throw fail();
 const positions=rows.map(u=>{const a=current(u,now),e=u.life_state?.event;if(activeHuman(u,now)&&e?.id===p.source_id&&e.endAt>now&&meters(a.position,e.destination||e.position)<=90)return {...a,id:e.id,endAt:e.endAt,transit:false};return a;});if(positions.some(a=>a.id!==p.source_id||a.transit||a.endAt<=now)||positions.some(a=>meters(a.position,positions[0].position)>90))throw fail();
 return rows;
}
export async function play(uid,id,body,{autonomous=false,generation,now=Date.now()}={}){
 if(!/^[a-zA-Z0-9_-]{16,120}$/.test(body.requestId||''))throw Object.assign(new Error('无效的回合编号。'),{status:400});
 if(autonomous)await canAct(uid,generation);
 return transaction(async c=>{await c.query('SELECT uid FROM parallel_users WHERE uid IN (SELECT unnest(members) FROM parallel_projects WHERE id=$1) ORDER BY uid FOR UPDATE',[id]);const p=(await c.query('SELECT * FROM parallel_projects WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!p?.members.includes(uid)||!p.record.game)throw fail();
  const rows=await eligible(c,p,now),game=p.record.game;if(game.requests?.includes(body.requestId))return {game};
  if(game.turn!==Number(body.turn))throw fail();
  const owner=rows.find(u=>u.uid===uid);if(autonomous&&(activeHuman(owner,now)||owner.autopilot.generation!==generation||game.lastMoveAt>now-45000))throw fail();
  const next=Game.move(game,uid,body.choice,body.requestId,now);await c.query("UPDATE parallel_projects SET record=jsonb_set(record,'{game}',$2::jsonb),updated_at=$3 WHERE id=$1",[id,JSON.stringify(next),now]);return {game:next};
 });
}
export async function tickGame(uid,generation,now=Date.now()){
 const p=(await database().query("SELECT * FROM parallel_projects WHERE $1=ANY(members) AND record->'game'->>'status'='playing' ORDER BY updated_at DESC LIMIT 1",[uid])).rows[0];if(!p||p.record.game.members[p.record.game.turn%p.members.length]!==uid)return;
 const u=await canAct(uid,generation);if(current(u,now).id!==p.source_id)return;const choice=Number(u.profile.curiosity||50)>55?'curious':'scenic';try{return await play(uid,p.id,{turn:p.record.game.turn,choice,requestId:'auto-'+p.source_id+'-'+p.record.game.turn},{autonomous:true,generation,now});}catch(e){if(e.status!==409)throw e;}
}
export async function gameContext(uid,event){
 if(event?.setting!=='boardgame')return null;const p=(await database().query("SELECT members,record->'game' AS game FROM parallel_projects WHERE source_id=$1 AND $2=ANY(members)",[event.id,uid])).rows[0];if(!p?.game)return null;
 return {status:p.game.status,stars:p.game.stars,target:p.members.length*4,turn:p.game.turn,lastMoves:p.game.history.slice(-3),rule:'This is the actual shared virtual board game state. React to real moves if relevant. Never invent rolls, scores or moves.'};
}
