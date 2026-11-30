import { sleep } from 'workflow';
import { start } from 'workflow/api';
import { lifeTick, executeJob } from '../lib/engine.mjs';
export async function cloudLife(uid,generation) {
  'use workflow';
  for(let i=0;i<168;i++) { const result=await tick(uid,generation);if(!result.active)return;await sleep(result.delayMs); }
  // Bound replay history: continue the same generation in a fresh run.
  await start(cloudLife,[uid,generation]);
}
async function tick(uid,generation) {
  'use step';
  console.info('parallel-life-step');
  return lifeTick(uid,generation);
}
export async function cloudJob(uid,id) { 'use workflow';for(let i=0;i<12;i++){const result=await job(uid,id);if(!result.retryAt)return;await sleep(Math.max(1000,result.retryAt-Date.now()));} }
async function job(uid,id) {
  'use step';
  console.info('parallel-job-step');
  // executeJob claims the durable request before a paid call; replay cannot claim it twice.
  return executeJob(uid,id);
}
