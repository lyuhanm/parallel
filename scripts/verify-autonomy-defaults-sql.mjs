// Real ephemeral PostgreSQL migration check, using fictional users only.
// PGLITE_MODULE_PATH=/.../pglite/dist/index.js node --experimental-test-module-mocks scripts/verify-autonomy-defaults-sql.mjs
import {mock} from 'node:test';
import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.PGLITE_MODULE_PATH||'@electric-sql/pglite'),pg=new PGlite(),root=new URL('../',import.meta.url);
const raw=async(sql,args=[])=>{if(!args.length&&sql.split(';').filter(x=>x.trim()).length>1){const r=(await pg.exec(sql)).at(-1);return {...r,rowCount:Math.max(r.affectedRows||0,r.rows.length)};}const r=await pg.query(sql,args);return {...r,rowCount:Math.max(r.affectedRows||0,r.rows.length)};};
class Pool{async connect(){return {query:raw,release(){}};}query(...args){return raw(...args);}}
mock.module(new URL('node_modules/pg/lib/index.js',root).pathname,{exports:{default:{Pool}}});mock.module('@vercel/functions',{exports:{attachDatabasePool(){}}});
process.env.DATABASE_URL='postgres://fictional.invalid/autonomy-migration';
const D=await import(new URL('lib/db.mjs',root)),P=await import(new URL('lib/autonomy-preferences.mjs',root));
try{
 await D.initialize();assert.equal((await raw("SELECT value FROM parallel_meta WHERE key='schema_version'")).rows[0].value,'45.1');
 await raw('DELETE FROM parallel_meta WHERE key=$1',[P.AUTONOMY_DEFAULTS_MIGRATION]);
 const variants=[{name:'ordinary'},{name:'owner-paused',paused:true},{name:'undiscoverable',discoverable:false},{name:'with-consent',aiConsent:{version:'2026-10-14.1',profile:true,images:false}},{name:'withdrawn-consent',aiConsent:{version:'2026-10-14.1',profile:false,images:false}},{name:'moderated',moderation:{suspended:true}},{name:'deleting',deleting:true}];
 const controls=new Map();
 for(const [i,p] of variants.entries()){
  const uid='fictional-'+i,profile={...p,autoReply:false,autoSocial:false},control={mode:i===0?'human':'schedule',version:i,leaseUntil:Date.now()+60000},autopilot={enabled:false,pauseReason:i===1?'owner':'',generation:'kept-'+i},dormancy=i===2?{since:Date.now()-1000}:{};
  await raw('INSERT INTO parallel_users(uid,profile,control,autopilot,dormancy) VALUES($1,$2,$3,$4,$5)',[uid,profile,control,autopilot,dormancy]);controls.set(uid,{profile,control,autopilot,dormancy});
 }
 assert.equal(await D.transaction(c=>P.migrateAutonomyDefaults(c)),true);
 for(const {uid,profile,control,autopilot,dormancy,life_enabled} of (await raw('SELECT * FROM parallel_users')).rows){const before=controls.get(uid);assert.deepEqual(control,before.control);assert.deepEqual(autopilot,before.autopilot);assert.deepEqual(dormancy,before.dormancy);assert.equal(life_enabled,false);if(before.profile.deleting){assert.deepEqual(profile,before.profile);continue;}assert.equal(profile.autoReply,true);assert.equal(profile.autoSocial,true);assert.equal(profile.autonomyPreferencesVersion,45);for(const key of ['paused','discoverable','aiConsent','moderation'])assert.deepEqual(profile[key],before.profile[key]);}
 await raw("UPDATE parallel_users SET profile=profile||'{\"autoReply\":false,\"autoSocial\":false}'::jsonb WHERE uid='fictional-0'");
 assert.equal(await D.transaction(c=>P.migrateAutonomyDefaults(c)),false);const optedOut=(await D.user('fictional-0')).profile;assert(!optedOut.autoReply&&!optedOut.autoSocial);
 // A still-warm previous deployment can rewrite the old schema version marker.
 // The independent rollout marker must still preserve a later owner's off.
 await raw("UPDATE parallel_meta SET value='41.1' WHERE key='schema_version'");const freshDb=await import(new URL('lib/db.mjs?fictional-schema-recheck',root));await freshDb.initialize();const afterSchemaRecheck=(await freshDb.user('fictional-0')).profile;assert(!afterSchemaRecheck.autoReply&&!afterSchemaRecheck.autoSocial);
 const fresh=await D.user('fictional-new',{create:true});assert(fresh.profile.autoReply&&fresh.profile.autoSocial);assert.equal(fresh.profile.autonomyPreferencesVersion,45);assert.equal(fresh.profile.aiConsent,undefined);assert.equal(fresh.profile.discoverable,undefined);
 console.log(JSON.stringify({ok:true,fictionalLegacyUsers:7,newUserDefaults:true,onceOnlyMigration:true,futureOptOutPreserved:true,oldDeploymentSchemaRecheckSafe:true,ownerControlsPreserved:true,aiDataConsentUnchanged:true,visibilityUnchanged:true,deletingAccountUntouched:true,realPaidAiCalls:0},null,2));
}finally{await pg.close();}
