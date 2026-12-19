import {database,user,stories,initialize} from './db.mjs';
import {budget} from './budget.mjs';
import {current,Life} from './life.mjs';
import {autonomyState} from './autonomy.mjs';
import {IMAGE_MODEL} from './avatar.mjs';
import {notificationState} from './notifications.mjs';
import {activityScene} from './community.mjs';
import {dayEvents,closeDay} from './diary.mjs';
import {presentDiaries,cleanNarrative} from './narrative.mjs';
import {CONSENT_VERSION,isModerator} from './safety.mjs';
import {autonomyPreferences} from './autonomy-preferences.mjs';
import {presentStoryArt} from './story-art.mjs';
import {portraitStatus} from './portrait-service.mjs';
// Core reads only the current owner. No world-wide maintenance or history writes on login.
export async function coreStatus(identity,budgetSnapshot){
 await initialize();
 const [models,u,b,verified,reviewed]=await Promise.all([portraitStatus(database(),identity.uid).catch(()=>({cloud3dAvailable:false})),user(identity.uid).catch(e=>{if(e.status===404)return user(identity.uid,{create:true});throw e;}),budgetSnapshot||budget(),database().query("SELECT value FROM parallel_meta WHERE key='ai_verified'"),database().query("SELECT 1 FROM parallel_consent_events WHERE uid=$1 AND version=$2 AND (profile_allowed=true OR source='settings') LIMIT 1",[identity.uid,CONSENT_VERSION])]);
 const activity=current(u);activity.reason=cleanNarrative(activity.reason);activity.title=cleanNarrative(activity.title);
 return {authenticated:true,user:{id:identity.uid,name:identity.name,email:identity.email},safety:{consentVersion:CONSENT_VERSION,isModerator:isModerator(identity.uid),profileConsentReviewed:reviewed.rowCount>0},profile:{...u.profile,...autonomyPreferences(u.profile)},ai:{available:!!process.env.OPENAI_API_KEY,liveVerified:verified.rows[0]?.value==='true',message:''},avatar:{...models,available:!!process.env.OPENAI_API_KEY,model:IMAGE_MODEL,currentId:u.avatar?.avatarId,appearance:u.avatar?.appearance,wardrobe:u.avatar?.wardrobe},budget:b,sessions:[],detailsPending:true,busy:false,autopilot:{intervalMinutes:60,...u.autopilot},lifeControl:u.control,life:{enabled:u.life_enabled,lifecycle:autonomyState(u),startedAt:Number(u.life_since||0),activity,scene:null,serverNow:Date.now(),timezone:Life.ZONE,needs:u.life_state?.needs||{energy:80,hunger:25,social:55},todayEvents:[]}};
}
// Independent fragments: an old journal or scene can fail without losing login/control/needs.
export async function statusDetails(identity){
 const u=await user(identity.uid),tasks={sessions:async()=>{if(!u.autopilot.enabled)await closeDay(identity.uid);return presentDiaries(identity.uid,(await stories(identity.uid)).map(r=>presentStoryArt(r,u)),database(),u.profile);},notifications:()=>notificationState(identity.uid),scene:()=>activityScene(u),todayEvents:()=>dayEvents(identity.uid,Life.clock().date)},keys=Object.keys(tasks),values=await Promise.allSettled(keys.map(k=>tasks[k]())),data={owner:identity.uid,eventId:current(u).id,fragments:{}};
 for(let i=0;i<keys.length;i++){const key=keys[i],v=values[i];data.fragments[key]=v.status==='fulfilled'?'ready':'unavailable';if(v.status==='fulfilled')data[key]=v.value;else console.warn('parallel-status-fragment',key,'code',String(v.reason?.code||'unknown').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,50));}return data;
}
