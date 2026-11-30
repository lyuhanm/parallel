import {test} from 'node:test';
import assert from 'node:assert/strict';
import {autonomyPreferences,mergeAutonomyProfile,autonomyPreferenceAction,migrateAutonomyDefaults,AUTONOMY_DEFAULTS_MIGRATION} from '../lib/autonomy-preferences.mjs';
import {cleanProfile} from '../lib/life.mjs';

test('both features share the default and a saved off remains off through unrelated edits',()=>{
 const defaults=autonomyPreferences();assert.deepEqual(defaults,{autoSocial:true,autoReply:true,autonomyPreferencesVersion:45});
 const off=mergeAutonomyProfile(defaults,{autoSocial:false,autoReply:false,autonomyPreferencesVersion:45});
 assert(!off.autoSocial&&!off.autoReply);const edited=mergeAutonomyProfile(off,{bio:'An ordinary new introduction.'});assert(!edited.autoSocial&&!edited.autoReply);
 assert.deepEqual(autonomyPreferences({autoSocial:true,autoReply:false}),autonomyPreferences({autoSocial:false}));
 const clean=cleanProfile({...defaults,aiConsent:{profile:true},autonomyPreferencesVersion:999});assert.equal(clean.autonomyPreferencesVersion,45);assert.equal(clean.aiConsent,undefined);assert.equal(clean.discoverable,false);assert.equal(clean.shareFriendProfile,false);
});
test('stale client changes require refresh, same values and unrelated fields remain saveable',()=>{
 const on=autonomyPreferences();assert.throws(()=>mergeAutonomyProfile(on,{autoSocial:false,autoReply:true}),e=>e.status===409&&e.code==='AUTONOMY_PREFERENCES_OUTDATED');
 const off=autonomyPreferences({autoSocial:false});assert.throws(()=>mergeAutonomyProfile(off,{autoReply:true}),e=>e.status===409);
 assert.equal(mergeAutonomyProfile(on,{autoSocial:true}).autoReply,true);assert.equal(mergeAutonomyProfile(off,{autoReply:false}).autoSocial,false);
 assert.equal(mergeAutonomyProfile(on,{bio:'Saved without a preference field'}).autoSocial,true);
 assert.equal(mergeAutonomyProfile(off,{autoSocial:true,autonomyPreferencesVersion:45}).autoReply,true);
});
test('only an explicit off→on transition may resume a ready avatar; migration or saving on preserves owner pause',()=>{
 const now=Date.UTC(2026,9,16),base={profile:{...autonomyPreferences(),onboardingVersion:9,discoverable:true,paused:false},avatar:{avatarId:'fictional'},last_seen_at:new Date(now-1000),dormancy:{}},off={...base.profile,...autonomyPreferences({autoReply:false})};
 assert.equal(autonomyPreferenceAction(base,off,{autoSocial:false},now),false);
 assert.equal(autonomyPreferenceAction(base,base.profile,{autoSocial:true},now),null);
 assert.equal(autonomyPreferenceAction({...base,profile:off},base.profile,{autoSocial:true},now),true);
 for(const user of [{...base,profile:{...off,paused:true}},{...base,profile:off,autopilot:{pauseReason:'owner'}}])assert.equal(autonomyPreferenceAction(user,base.profile,{autoSocial:true},now),null,'a preference cycle never overrides an independent owner Pause');
 for(const patch of [{avatar:null},{dormancy:{since:now-1000}},{last_seen_at:new Date(now-31*86400000)},{profile:{...off,discoverable:false}},{profile:{...off,deleting:true}},{profile:{...off,moderation:{suspended:true}}}]){
  const user={...base,profile:off,...patch},next={...user.profile,...autonomyPreferences()};assert.equal(autonomyPreferenceAction(user,next,{autoSocial:true},now),null);
 }
 assert.equal(autonomyPreferenceAction({...base,profile:off},base.profile,{bio:'unrelated'},now),null);
});
test('the rollout marker prevents a future off from being overwritten by another initialization',async()=>{
 const profile={autoReply:false,autoSocial:false,paused:true,discoverable:false,aiConsent:{profile:false}},before=structuredClone(profile),markers=new Set(),writes=[];
 const client={async query(sql,args){writes.push(sql);if(sql.startsWith('SELECT 1 FROM parallel_meta'))return {rowCount:markers.has(args[0])?1:0};if(sql.startsWith('UPDATE parallel_users'))Object.assign(profile,args[0]);if(sql.startsWith('INSERT INTO parallel_meta'))markers.add(args[0]);return {rowCount:1};}};
 assert.equal(await migrateAutonomyDefaults(client),true);assert(profile.autoReply&&profile.autoSocial);assert.equal(profile.paused,before.paused);assert.equal(profile.discoverable,before.discoverable);assert.deepEqual(profile.aiConsent,before.aiConsent);assert(markers.has(AUTONOMY_DEFAULTS_MIGRATION));
 profile.autoSocial=profile.autoReply=false;assert.equal(await migrateAutonomyDefaults(client),false);assert(!profile.autoSocial&&!profile.autoReply);assert.equal(writes.filter(s=>s.startsWith('UPDATE parallel_users')).length,1);assert(writes.find(s=>s.startsWith('UPDATE parallel_users')).includes("COALESCE(profile->>'deleting','false')<>'true'"));
});
