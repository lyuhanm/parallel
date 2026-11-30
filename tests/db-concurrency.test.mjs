import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
let active=0,connections=0;const waiting=[],events=[];
class Pool{
 async connect(){if(active===2)await new Promise(r=>waiting.push(r));active++;connections++;const id=connections;return {query:async(sql)=>{events.push({id,sql});if(sql.includes("key='schema_version'"))return {rows:[{value:'45.1'}],rowCount:1};if(sql.startsWith('SELECT * FROM parallel_runtime_users'))return {rows:[{uid:'fictional',profile:{},control:{}}],rowCount:1};return {rows:[],rowCount:0};},release(){active--;waiting.shift()?.();}};}
 async query(...args){const c=await this.connect();try{return await c.query(...args);}finally{c.release();}}
}
mock.module('pg',{exports:{default:{Pool}}});mock.module('@vercel/functions',{exports:{attachDatabasePool(){}}});
process.env.DATABASE_URL='postgres://fictional.invalid/fixture';const D=await import('../lib/db.mjs');
test('helpers inside two concurrent transactions use the already locked connection instead of exhausting the pool',{timeout:1000},async()=>{await D.initialize();connections=0;events.length=0;let entered=0,release;const ready=new Promise(r=>release=r);await Promise.all([1,2].map(()=>D.transaction(async c=>{if(++entered===2)release();await ready;await D.user('fictional');await D.database().query('SELECT fixture_permission');await c.query('SELECT fixture_write');})));assert.equal(connections,2);assert.equal(active,0);for(const id of [1,2]){const sql=events.filter(x=>x.id===id).map(x=>x.sql);assert.equal(sql[0],'BEGIN');assert(sql.some(x=>x.startsWith('SELECT * FROM parallel_runtime_users')));assert.equal(sql.at(-1),'COMMIT');}});
test('nested transactions roll back their own changes to a savepoint and leave the outer transaction usable',async()=>{events.length=0;await D.transaction(async()=>{await assert.rejects(D.transaction(async()=>{await D.database().query('SELECT fixture_child');throw Error('fictional failure');}));await D.database().query('SELECT fixture_parent');});const sql=events.map(x=>x.sql);assert(sql.some(x=>x.startsWith('SAVEPOINT ')));assert(sql.some(x=>x.startsWith('ROLLBACK TO SAVEPOINT ')));assert.equal(sql.at(-1),'COMMIT');});
