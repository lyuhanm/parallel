import {isDormant} from './inactivity.mjs';
// One product preference controls both offline social life and personalized
// replies. AI data processing consent and owner control remain separate gates.
export const AUTONOMY_PREFERENCES_VERSION=45;
export const AUTONOMY_DEFAULTS_MIGRATION='unified_autonomy_defaults_v45';
const own=(value,key)=>Object.prototype.hasOwnProperty.call(value||{},key);

export function autonomyPreferences(value={}){
 const supplied=['autoSocial','autoReply'].filter(key=>own(value,key)&&value[key]!==undefined);
 // Omitted flags use the product default. Invalid or conflicting supplied flags
 // fail closed, so an old client cannot turn a saved off choice back on by accident.
 const enabled=supplied.every(key=>value[key]===true);
 return {autoSocial:enabled,autoReply:enabled,autonomyPreferencesVersion:AUTONOMY_PREFERENCES_VERSION};
}

export function mergeAutonomyProfile(existing={},changes={}){
 // A legacy client may submit only one of the former switches. Its explicit
 // choice controls the combined preference; unrelated edits preserve the save.
 const submitted=['autoSocial','autoReply'].some(key=>own(changes,key));
 const preferences=autonomyPreferences(submitted?changes:existing),before=autonomyPreferences(existing);
 if(submitted&&existing.autonomyPreferencesVersion===AUTONOMY_PREFERENCES_VERSION&&changes.autonomyPreferencesVersion!==AUTONOMY_PREFERENCES_VERSION&&preferences.autoSocial!==before.autoSocial)throw Object.assign(new Error('此页面的自主生活设置较旧，请重新打开应用后再修改。'),{status:409,code:'AUTONOMY_PREFERENCES_OUTDATED'});
 return {...existing,...changes,...preferences};
}

export function autonomyPreferenceAction(user,profile,changes,now=Date.now()){
 if(!['autoSocial','autoReply'].some(key=>own(changes,key)))return null;
 const before=autonomyPreferences(user.profile).autoSocial,after=autonomyPreferences(profile).autoSocial;
 if(before===after)return null;
 if(!after)return false;
 if(user.profile.paused===true||user.autopilot?.pauseReason==='owner')return null;
 // Only a new explicit off→on choice may resume a finished, visible avatar.
 // Private avatars can reply to accepted friends without starting a roaming worker.
 // Merely saving an on switch never cancels a separately chosen owner pause.
 return user.avatar&&profile.onboardingVersion===9&&profile.discoverable===true&&!profile.deleting&&!profile.moderation?.suspended&&!isDormant(user,now)?true:null;
}

// Run while initialize holds the schema advisory lock and transaction. A global
// marker makes this a single product rollout, never an on-read reset of opt-outs.
export async function migrateAutonomyDefaults(client){
 if((await client.query('SELECT 1 FROM parallel_meta WHERE key=$1',[AUTONOMY_DEFAULTS_MIGRATION])).rowCount)return false;
 await client.query(`UPDATE parallel_users SET
  profile=profile||$1::jsonb,updated=now()
  WHERE COALESCE(profile->>'deleting','false')<>'true'`,[autonomyPreferences()]);
 await client.query('INSERT INTO parallel_meta(key,value) VALUES($1,$2)',[AUTONOMY_DEFAULTS_MIGRATION,'applied']);
 return true;
}
