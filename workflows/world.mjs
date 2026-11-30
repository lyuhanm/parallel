import {sleep,RetryableError} from 'workflow';
import {start} from 'workflow/api';
import {superviseWorld} from '../lib/scheduler.mjs';
export async function worldSupervisor(generation){
 'use workflow';
 for(let i=0;i<168;i++){if(!await inspect(generation))return;await sleep(60000);}
 await start(worldSupervisor,[generation]);
}
async function inspect(generation){
 'use step';
 console.info('parallel-world-supervisor');
 try{return await superviseWorld(generation);}catch{throw new RetryableError('World supervision temporarily unavailable',{retryAfter:'2m'});}
}
inspect.maxRetries=30;
