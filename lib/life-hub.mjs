import {randomUUID} from 'node:crypto';
import {database,user,transaction} from './db.mjs';
import Life from './life-core.cjs';
const day=at=>Life.clock(at).date;
const validDate=/^\d{4}-\d{2}-\d{2}$/;
export function birthdayValue(value){if(value==null||value==='')return '';const s=String(value);if(!/^\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse('2000-'+s+'T12:00:00Z'))||new Date('2000-'+s+'T12:00:00Z').toISOString().slice(5,10)!==s)throw Object.assign(new Error('请选择有效的生日月、日。'),{status:400});return s;}
export function birthdayToday(value,at=Date.now()){if(!value)return false;const d=day(at);return d.slice(5)===value||value==='02-29'&&d.slice(5)==='02-28'&&new Date(Date.UTC(Number(d.slice(0,4)),1,29)).getUTCMonth()!==1;}
export function weekKey(at=Date.now()){const d=new Date(day(at)+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);}
export function receiptFor(event,at=Date.now()){
 if(!event?.id||Number(event.endAt)>at||event.residence||['sleep','idle'].includes(event.key)||['paused','human','not-started','dormant','scheduled-meeting','birthday-travel'].includes(event.source))return null;
 const travel=event.origin&&event.destination?Math.max(0,Math.hypot((event.origin.lat-event.destination.lat)*111000,(event.origin.lng-event.destination.lng)*88000)/1.3*1000):0;
 const minutes=Math.floor((Number(event.endAt)-Number(event.startAt)-travel)/60000);if(minutes<10)return null;
 return {id:event.id,day:day(event.endAt),completedAt:Number(event.endAt),label:String(event.plannedActivity||event.label||event.reason||'').slice(0,140),scene:event.key,place:event.place,minutes:Math.min(720,minutes),threadId:String(event.lifeThreadId||'').slice(0,80),participants:(event.participants||[]).slice(0,5),artifact:String(event.lifeArtifact||'').slice(0,80)};
}
export async function recordProgress(c,uid,event,at=Date.now()){
 const r=receiptFor(event,at);if(!r)return;
 await c.query('INSERT INTO parallel_life_receipts(uid,id,record,day,minutes) VALUES($1,$2,$3,$4,$5) ON CONFLICT(uid,id) DO NOTHING',[uid,r.id,r,r.day,r.minutes]);
 if(r.threadId)await c.query("UPDATE parallel_life_threads SET updated=$3 WHERE uid=$1 AND id=$2 AND status='active'",[uid,r.threadId,at]);
}
export async function lifeContext(uid){
 const rows=(await database().query("SELECT id,status,record FROM parallel_life_threads WHERE uid=$1 AND status IN ('active','offered') ORDER BY updated DESC LIMIT 4",[uid])).rows;
 const progress=rows.length?(await database().query("SELECT record FROM parallel_life_receipts WHERE uid=$1 AND record->>'threadId'=ANY($2::text[]) ORDER BY day DESC,id DESC LIMIT 12",[uid,rows.map(r=>r.id)])).rows.map(r=>r.record):[];
 return rows.map(r=>({id:r.id,status:r.status,...r.record,completedSteps:progress.filter(p=>p.threadId===r.id).map(p=>({source:p.id,activity:p.label,minutes:p.minutes,artifact:p.artifact}))}));
}
export async function offerOpportunity(uid,proposal,at=Date.now()){
 if(!proposal||typeof proposal.title!=='string'||typeof proposal.firstStep!=='string')return;
 const title=proposal.title.trim().slice(0,90),firstStep=proposal.firstStep.trim().slice(0,240);if(!title||!firstStep)return;
 await transaction(async c=>{await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['life-hub-'+uid]);
 if((await c.query("SELECT 1 FROM parallel_life_threads WHERE uid=$1 AND (status='offered' OR created>$2) LIMIT 1",[uid,at-3*86400000])).rowCount)return;
 await c.query("INSERT INTO parallel_life_threads(uid,id,status,record,created,updated) VALUES($1,$2,'offered',$3,$4,$4)",[uid,'path-'+randomUUID(),{title,firstStep,reason:String(proposal.reason||'').slice(0,240),artifact:String(proposal.artifact||'').slice(0,80)},at]);});
}
export async function threadAction(uid,id,action){if(!['accept','later','decline','complete','pause','resume'].includes(action))throw Object.assign(new Error('Invalid choice.'),{status:400});
 return transaction(async c=>{await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['life-hub-'+uid]);const r=(await c.query('SELECT * FROM parallel_life_threads WHERE uid=$1 AND id=$2 FOR UPDATE',[uid,id])).rows[0];if(!r)throw Object.assign(new Error('This life direction is unavailable.'),{status:404});
 const allowed={accept:['offered','later'],later:['offered'],decline:['offered','later'],complete:['active'],pause:['active'],resume:['paused']};if(!allowed[action].includes(r.status))throw Object.assign(new Error('This choice has already changed.'),{status:409});
 if(action==='complete'){const n=(await c.query('SELECT count(*)::int AS n,COALESCE(sum(minutes),0)::int AS minutes FROM parallel_life_receipts WHERE uid=$1 AND record->>\'threadId\'=$2',[uid,id])).rows[0];if(!n||n.n<3||n.minutes<90)throw Object.assign(new Error('先留下三次、合计至少 90 分钟的实际尝试，再收好这段经历。'),{status:409});}
 if(['accept','resume'].includes(action))await c.query("UPDATE parallel_life_threads SET status='paused',updated=$2 WHERE uid=$1 AND status='active'",[uid,Date.now()]);
 const status={accept:'active',later:'later',decline:'declined',complete:'completed',pause:'paused',resume:'active'}[action];await c.query('UPDATE parallel_life_threads SET status=$3,updated=$4 WHERE uid=$1 AND id=$2',[uid,id,status,Date.now()]);return {ok:true,status};});
}
export async function lifeDashboard(uid,at=Date.now()){
 const u=await user(uid),week=weekKey(at),db=database();if(birthdayToday(u.profile.birthday,at))await (await import('./life-celebrations.mjs')).ensureBirthday(uid,at);
 const [threads,receipts,occasions,contact,totals,growth,summary]=await Promise.all([
 db.query("SELECT id,status,record,created,updated FROM parallel_life_threads WHERE uid=$1 AND status<>'declined' ORDER BY updated DESC LIMIT 12",[uid]),
 db.query("SELECT record,day,minutes FROM parallel_life_receipts WHERE uid=$1 AND day>=$2 ORDER BY day DESC,id DESC LIMIT 3",[uid,week]),
 db.query("SELECT id,host,day,at,ends,place,status,record FROM parallel_occasions WHERE (host=$1 OR $1=ANY(guests)) AND day=$2 AND NOT EXISTS(SELECT 1 FROM parallel_blocks b WHERE (b.uid=$1 AND (b.target=host OR b.target=ANY(guests))) OR (b.target=$1 AND (b.uid=host OR b.uid=ANY(guests)))) ORDER BY at LIMIT 3",[uid,day(at)]),
 db.query('SELECT record FROM parallel_weekly_social WHERE uid=$1 AND week=$2',[uid,week]),
 db.query("SELECT record->>'threadId' AS id,count(*)::int AS n,sum(minutes)::int AS minutes FROM parallel_life_receipts WHERE uid=$1 GROUP BY record->>'threadId'",[uid]),
 db.query("SELECT record->>'scene' AS scene,sum(minutes)::int AS minutes FROM parallel_life_receipts WHERE uid=$1 GROUP BY record->>'scene'",[uid]),
 db.query("SELECT count(*)::int AS activities,COALESCE(sum(minutes),0)::int AS minutes,count(DISTINCT record->>'place')::int AS places,count(*) FILTER(WHERE jsonb_array_length(COALESCE(record->'participants','[]'::jsonb))>1)::int AS shared FROM parallel_life_receipts WHERE uid=$1 AND day>=$2",[uid,week])]);
 const paths=threads.rows.map(p=>{const total=totals.rows.find(r=>r.id===p.id)||{n:0,minutes:0};return {...p,steps:total.n,minutes:total.minutes};});
 const weekly=receipts.rows.map(r=>r.record);
 const natural=(await db.query("SELECT id,at,place,status FROM parallel_meetings WHERE (a=$1 OR b=$1) AND created>=($2::date::timestamp AT TIME ZONE 'America/Los_Angeles') AND status<>'cancelled' ORDER BY created DESC LIMIT 1",[uid,week])).rows[0];
 return {goal:u.profile.goal||'',birthday:u.profile.birthday||'',birthdayParty:u.profile.birthdayParty===true,paths,
 growth:growth.rows,
 weekly:{week,...(summary.rows[0]||{activities:0,minutes:0,places:0,shared:0}),highlights:weekly},
 contact:natural?{status:'booked',meeting:natural}:contact.rows[0]?.record||{status:'waiting'},occasions:occasions.rows.map(o=>({...o,record:{hostName:o.record.hostName,blessing:o.host===uid,birthday:o.record.birthday,attended:o.record.attended||[],groupId:o.record.groupId}})),mementos:paths.filter(p=>p.status==='completed').slice(0,3).map(p=>({title:p.record.title,object:'poster',id:p.id}))};
}
export async function cancelOccasion(uid,id){return transaction(async c=>{const o=(await c.query("SELECT * FROM parallel_occasions WHERE id=$1 AND host=$2 AND status IN ('planned','traveling') FOR UPDATE",[id,uid])).rows[0];if(!o)return {ok:true};await c.query("UPDATE parallel_occasions SET status='cancelled' WHERE id=$1",[id]);await c.query("UPDATE parallel_users SET life_state=jsonb_set(life_state,'{event,endAt}',$3::jsonb) WHERE uid=ANY($1::text[]) AND life_state->'event'->>'occasionId'=$2 AND life_state->'event'->>'source'='birthday-travel' AND control->>'mode'<>'human'",[[o.host,...o.guests],id,JSON.stringify(Date.now())]);return {ok:true};});}
