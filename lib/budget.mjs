import { randomUUID } from 'node:crypto';
import Life from './life-core.cjs';
import { database, initialize, transaction } from './db.mjs';
import {consentAllowed} from './safety.mjs';
import {isDormant} from './inactivity.mjs';
export const MODEL='gpt-6-luna', LIMIT=10_000_000_000, TEXT_RESERVE=262_950_000, IMAGE_RESERVE=1_250_000_000;
export function period(now=Date.now()) { const day=Life.clock(now).date,weekday=new Date(day+'T12:00Z').getUTCDay(),start=Life.addDate(day,-((weekday+6)%7)),end=Life.addDate(start,7); return {day,start,end,resetsAt:new Date(Life.instant(end,0)).toISOString()}; }
export function textCost(usage) { const inp=Number(usage?.input_tokens),out=Number(usage?.output_tokens),cache=Math.min(inp,Math.max(0,Number(usage?.input_tokens_details?.cached_tokens||0))),long=inp>272000;
  if(!Number.isInteger(inp)||!Number.isInteger(out)||inp<0||out<0||inp>1050000||out>600) throw Error('用量超出预留范围。');
  return {inp,out,booked:inp*(long?250:125)+out*(long?750:500),estimated:(inp-cache)*(long?200:100)+cache*(long?20:10)+out*(long?750:500)}; }
export async function budget() {
  await initialize(); const p=period();
  const r=(await database().query(`SELECT COALESCE(SUM(accounted_nano) FILTER(WHERE charged_day >= $1 AND charged_day < $2),0)::text AS used,
    COALESCE(SUM(estimate_nano) FILTER(WHERE charged_day >= $1 AND charged_day < $2),0)::text AS estimated,
    COALESCE(SUM(reserve_nano) FILTER(WHERE status='pending'),0)::text AS pending,
    COUNT(*) FILTER(WHERE charged_day >= $1 AND charged_day < $2)::int AS calls,
    COUNT(*) FILTER(WHERE status='uncertain' AND charged_day >= $1 AND charged_day < $2)::int AS uncertain,
    COALESCE(SUM(input_tokens) FILTER(WHERE charged_day >= $1 AND charged_day < $2),0)::text AS inp,
    COALESCE(SUM(output_tokens) FILTER(WHERE charged_day >= $1 AND charged_day < $2),0)::text AS out FROM parallel_charges`,[p.start,p.end])).rows[0];
  const frozen=!!(await database().query("SELECT 1 FROM parallel_meta WHERE key='frozen'")).rowCount;
  return {period:'week',day:p.day,weekStart:p.start,weekEndExclusive:p.end,resetsAt:p.resetsAt,timezone:Life.ZONE,limitUsd:10,accountedUsd:Number(r.used)/1e9,estimatedUsd:Number(r.estimated)/1e9,reservedUsd:Number(r.pending)/1e9,remainingUsd:Math.max(0,(LIMIT-Number(r.used)-Number(r.pending))/1e9),calls:r.calls,uncertainCalls:r.uncertain,inputTokens:Number(r.inp),outputTokens:Number(r.out),requestReserveUsd:TEXT_RESERVE/1e9,frozen,canRequest:!frozen&&Number(r.used)+Number(r.pending)+TEXT_RESERVE<=LIMIT,scope:'All users of this app share text and avatar budget. Hosting and other key uses excluded.'};
}
export async function reserve(uid,id,kind='text',scope=kind==='text'?'profile':'images') {
  await initialize(); if(!['text','avatar','story-image'].includes(kind))throw Error('预算类别无效。');const amount=kind==='text'?TEXT_RESERVE:IMAGE_RESERVE;
  return transaction(async c=>{
    await c.query('SELECT pg_advisory_xact_lock(78315002)');
    const owner=(await c.query('SELECT last_seen_at,dormancy,profile FROM parallel_users WHERE uid=$1',[uid])).rows[0];
    if(owner&&isDormant(owner))throw Object.assign(new Error('分身已休眠，请重新上线后继续。'),{status:409});
    if(!owner||!consentAllowed(owner.profile,scope))throw Object.assign(new Error('请先确认 AI 授权；账号受限或注销期间不能发起 AI 请求。'),{status:403,code:'AI_CONSENT_REQUIRED'});
    const old=(await c.query('SELECT status FROM parallel_charges WHERE id=$1',[id])).rows[0];
    if(old) throw Object.assign(new Error('这次请求已经执行或预留；不会重复扣费。'),{status:409});
    const p=period(),s=(await c.query(`SELECT COALESCE(SUM(CASE WHEN status='pending' THEN reserve_nano WHEN charged_day >= $1 AND charged_day < $2 THEN accounted_nano ELSE 0 END),0)::text AS total FROM parallel_charges`,[p.start,p.end])).rows[0];
    if((await c.query("SELECT 1 FROM parallel_meta WHERE key='frozen'")).rowCount||Number(s.total)+amount>LIMIT) throw Object.assign(new Error('本周剩余额度不足以安全预留，AI 已暂停。'),{status:402});
    await c.query("INSERT INTO parallel_charges(id,uid,request_day,status,reserve_nano,kind) VALUES($1,$2,$3,'pending',$4,$5)",[id,uid,p.day,amount,kind]); return id;
  });
}
export async function settle(id,cost) {
  const frozen=await transaction(async c=>{
    await c.query('SELECT pg_advisory_xact_lock(78315002)'); const row=(await c.query('SELECT * FROM parallel_charges WHERE id=$1 FOR UPDATE',[id])).rows[0];
    if(!row||row.status!=='pending')return;
    if(cost.booked>Number(row.reserve_nano)){await c.query("INSERT INTO parallel_meta VALUES('frozen','usage_outside_bounds') ON CONFLICT DO NOTHING");await c.query("UPDATE parallel_charges SET status='uncertain',charged_day=$2,accounted_nano=reserve_nano WHERE id=$1",[id,period().day]);return true;}
    await c.query("UPDATE parallel_charges SET status='settled',charged_day=$2,accounted_nano=$3,estimate_nano=$4,input_tokens=$5,output_tokens=$6 WHERE id=$1",[id,period().day,cost.booked,cost.estimated,cost.inp,cost.out]);
  });
  if(frozen)throw Error('账本已冻结，等待核对。');
}
export async function failedCharge(id,status) { await database().query(`UPDATE parallel_charges SET status=$2,charged_day=CASE WHEN $2='uncertain' THEN $3::date ELSE NULL END,accounted_nano=CASE WHEN $2='uncertain' THEN reserve_nano ELSE 0 END WHERE id=$1 AND status='pending'`,[id,[400,401,403,404,429].includes(status)?'rejected':'uncertain',period().day]); }
