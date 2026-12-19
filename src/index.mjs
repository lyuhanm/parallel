import {readInbox,readGroups,readMap,readFriends,readMeetings} from '../lib/community-read.mjs';
import {coreStatus,statusDetails} from '../lib/status.mjs';
import {waitUntil} from '@vercel/functions';
import {notificationState,readNotifications} from '../lib/notifications.mjs';
import {todayFootprints} from '../lib/footprints.mjs';
import {replyStatus,recoverConsentReplies} from '../lib/reply-jobs.mjs';
import {APP_VERSION} from '../lib/version.mjs';
import {experienceDashboard,saveCreation,startDirection,creationImage} from '../lib/experience.mjs';
import {play} from '../lib/activity-play.mjs';
import {submitFeedback,feedbackList,reviewFeedback} from '../lib/feedback.mjs';
import {lifeDashboard,threadAction,cancelOccasion} from '../lib/life-hub.mjs';
import {dashboard,projectAction,setRelay,relayState,coach,clearCoaching} from '../lib/social-life.mjs';
import {groupHistory,groupMessages} from '../lib/groups.mjs';
import express from 'express';
import { createHash } from 'node:crypto';
import { start } from 'workflow/api';
import { cloudJob } from '../workflows/life.mjs';
import { authenticate, proxyAuth, hasSession, ORIGIN, reauthenticateForDeletion, deleteAuthIdentity } from '../lib/auth.mjs';
import { initialize, database, user, stories, transaction } from '../lib/db.mjs';
import { budget } from '../lib/budget.mjs';
import { Life, cleanProfile, current, canAct, collectLife, setControl, moveAvatar } from '../lib/life.mjs';
import { avatar, fitAppearance, changeOutfit, IMAGE_MODEL } from '../lib/avatar.mjs';
import { safeError,executeJob } from '../lib/engine.mjs';
import {storyCover} from '../lib/covers.mjs';
import {storyArtAccessKey} from '../lib/story-art.mjs';
import {portraitVersion,canReadPortrait,conversationSummary,nearby,inbox,messages,conversation,sendHuman,meetings,toggleBlock,cancelMeeting,worldAvatars,changeFriendship,conversationMemory,activityScene,takeChatControl} from '../lib/community.mjs';
import {dayEvents,closeDay} from '../lib/diary.mjs';
import {diaryMonth,diaryDay} from '../lib/diary-archive.mjs';
import {presentDiaries,cleanNarrative} from '../lib/narrative.mjs';
import {ENGINE_VERSION,upgradeEnabledEngines,ensureWorldScheduler,requestWorldMaintenance} from '../lib/scheduler.mjs';
import {recordVisit} from '../lib/presence.mjs';
import {translatePresentation,translateMessage} from '../lib/localization.mjs';
import {databaseLimit,englishError} from '../lib/service-error.mjs';
import {CONSENT_VERSION,consentAllowed,saveConsent,isModerator,fileReport,reportList,reviewReport,identityHash} from '../lib/safety.mjs';
import {prepareDeletion,abortDeletion,purgeAccount} from '../lib/deletion.mjs';
import {friendList,friendRequests,friendProfile,visitFriend} from '../lib/friends.mjs';
import {setAutonomy,autonomyState} from '../lib/autonomy.mjs';
import {mergeAutonomyProfile,autonomyPreferenceAction,AUTONOMY_DEFAULTS_MIGRATION,AUTONOMY_PREFERENCES_VERSION} from '../lib/autonomy-preferences.mjs';
import {portraitStore} from '../lib/portrait-store.mjs';
import {installPortraitRoutes} from '../lib/portrait-service.mjs';
const app=express();
app.disable('x-powered-by');app.use(express.json({limit:'650kb'}));
app.use('/api',(req,res,next)=>{res.set('Cache-Control','private, no-store');res.set('X-Content-Type-Options','nosniff');next();});
app.get('/api/config',(_req,res)=>res.json({avatarCloudAvailable:!!portraitStore(),authAvailable:!!process.env.NEON_AUTH_BASE_URL,version:ENGINE_VERSION,appVersion:APP_VERSION,origin:ORIGIN}));
app.all('/api/auth/{*path}',proxyAuth);
app.get('/api/health',async(_req,res)=>{
  await initialize();await ensureWorldScheduler();await notificationState('__parallel_notification_health__');await replyStatus('__parallel_reply_health__','__nonexistent__');const defaults=(await database().query('SELECT 1 FROM parallel_meta WHERE key=$1 AND value=$2',[AUTONOMY_DEFAULTS_MIGRATION,'applied'])).rowCount===1,b=await budget();res.json({ok:true,notificationQueryHealthy:true,replyQueueHealthy:true,autonomyDefaultsApplied:defaults,autonomyPreferencesVersion:AUTONOMY_PREFERENCES_VERSION,version:ENGINE_VERSION,appVersion:APP_VERSION,database:true,auth:!!process.env.NEON_AUTH_BASE_URL&&!!process.env.NEON_AUTH_COOKIE_SECRET,aiConfigured:!!process.env.OPENAI_API_KEY,workflowConfigured:!!process.env.VERCEL_DEPLOYMENT_ID,budget:b});
});
app.get('/api/status',async(req,res)=>{
  const b=await budget();
  if(!hasSession(req))return res.json({authenticated:false,ai:{available:false,liveVerified:false,message:'云端 AI 已接入；请登录你的账号后启用分身。'},budget:b,sessions:[],busy:false,autopilot:{enabled:false},avatar:{available:false,model:IMAGE_MODEL}});
  const identity=await authenticate(req,res);const data=await coreStatus(identity,b);
  waitUntil(requestWorldMaintenance());
  if(req.query.view!=='core'){const details=await statusDetails(identity);if(details.sessions)data.sessions=details.sessions;if(details.notifications)data.notifications=details.notifications;data.life.scene=details.scene||null;data.life.todayEvents=details.todayEvents||[];data.detailsPending=false;data.fragments=details.fragments;}
  res.json(data);
});
app.use('/api',async(req,res,next)=>{
  if(req.method!=='GET'&&(req.get('origin')!==ORIGIN||req.get('X-Parallel-Request')!=='1'))return res.status(403).json({error:'请求来源无效。'});
  req.identity=await authenticate(req,res);const u=await user(req.identity.uid).catch(e=>{if(e.status===404)return user(req.identity.uid,{create:true});throw e;});if((u.profile.deleting||u.profile.moderation?.suspended)&&req.method!=='GET'&&!['/api/account/delete','/api/reports','/api/feedback','/api/account/consent'].includes(req.originalUrl.split('?')[0]))throw Object.assign(new Error('账号正在注销或受内容审核限制，请联系管理员。'),{status:403});next();
});
installPortraitRoutes(app,express,{database,transaction,canReadPortrait,portraitVersion,waitUntil});
app.get('/api/status/details',async(req,res)=>res.json(await statusDetails(req.identity)));
app.get('/api/life/control',async(req,res)=>{const u=await user(req.identity.uid);res.json({owner:u.uid,control:u.control,enabled:u.life_enabled,activity:current(u)});});
app.post('/api/notifications/read',async(req,res)=>res.json(await readNotifications(req.identity.uid,req.body)));
app.get('/api/notifications',async(req,res)=>res.json({notifications:await notificationState(req.identity.uid)}));
app.get('/api/account/identity',(req,res)=>res.json({id:req.identity.uid,name:req.identity.name,email:req.identity.email,isModerator:isModerator(req.identity.uid)}));
app.get('/api/diary/footprints',async(req,res)=>res.json(await todayFootprints(req.identity.uid)));
app.get('/api/diary/archive',async(req,res)=>res.json(await diaryMonth(req.identity.uid,req.query.month)));
app.get('/api/diary/day/:day',async(req,res)=>res.json(await diaryDay(req.identity.uid,req.params.day)));
app.post('/api/account/consent',async(req,res)=>{
 if(req.body.expectedSubject!==undefined&&req.body.expectedSubject!==req.identity.uid)throw Object.assign(new Error('账号已切换，请重新打开当前账号的授权页面。'),{status:409,code:'CONSENT_OWNER_CHANGED',errorEn:'Your account changed. Reopen AI permissions for the current account.'});
 const consent=await saveConsent(req.identity.uid,req.body);
 if(consent.profile){
  // The consent is already committed. Queue existing unanswered messages before
  // returning, then use both immediate execution and a durable workflow wake.
  let recovered=[];try{recovered=await recoverConsentReplies(req.identity.uid);}catch{console.warn('parallel-consent-reply-recovery','deferred');}
  waitUntil(Promise.allSettled([ensureWorldScheduler(),...recovered.slice(0,30).flatMap(job=>[executeJob(job.uid,job.id),start(cloudJob,[job.uid,job.id])])]));
 }
 res.json(consent);
});
app.get('/api/account/blocks',async(req,res)=>res.json({blocked:(await database().query("SELECT b.target AS id,u.profile->>'name' AS name FROM parallel_blocks b JOIN parallel_users u ON u.uid=b.target WHERE b.uid=$1",[req.identity.uid])).rows}));
app.post('/api/feedback',async(req,res)=>res.json(await submitFeedback(req.identity.uid,req.body)));
app.get('/api/feedback',async(req,res)=>res.json(await feedbackList(req.identity.uid)));
app.get('/api/moderation/feedback',async(req,res)=>res.json(await feedbackList(req.identity.uid,{admin:true})));
app.post('/api/moderation/feedback/:id',async(req,res)=>res.json(await reviewFeedback(req.identity.uid,req.params.id,req.body)));
app.post('/api/reports',async(req,res)=>res.json(await fileReport(req.identity.uid,req.body)));
app.get('/api/reports',async(req,res)=>res.json({reports:await reportList(req.identity.uid)}));
app.get('/api/moderation/portrait/:id',async(req,res)=>{if(!isModerator(req.identity.uid))return res.status(403).end();const r=(await database().query("SELECT snapshot->>'image' AS image FROM parallel_reports WHERE id=$1",[req.params.id])).rows[0];return imageReply(req,res,r?.image,req.params.id);});
app.get('/api/moderation/reports',async(req,res)=>res.json({reports:await reportList(req.identity.uid,true)}));
app.post('/api/moderation/reports/:id',async(req,res)=>res.json(await reviewReport(req.identity.uid,req.params.id,req.body)));
app.post('/api/account/delete',async(req,res)=>{
 const uid=req.identity.uid;if(req.body.confirmation!=='DELETE')return res.status(400).json({error:'请输入 DELETE 确认永久注销。'});
 const auth=await reauthenticateForDeletion(req,res,req.identity,req.body.password);await prepareDeletion(uid);
 try{await deleteAuthIdentity(auth,req.body.password);}catch(e){if(e.code==='AUTH_DELETE_FAILED'||e.code==='AUTH_DELETE_VERIFY')await abortDeletion(uid);else await database().query("UPDATE parallel_deletions SET state='uncertain',updated=now() WHERE key=$1",[identityHash(uid)]);throw e;}
 await database().query("UPDATE parallel_deletions SET state='auth_deleted',updated=now() WHERE key=$1",[identityHash(uid)]);
 res.set('Clear-Site-Data','"cache", "cookies", "storage"');
 try{await purgeAccount(uid);res.set('Clear-Site-Data','"cache", "cookies", "storage"').json({deleted:true});}catch{res.status(202).json({deleted:false,pending:true,message:'登录账号已删除，云端将继续清理剩余应用数据。'});}
});
app.post('/api/localization',async(req,res)=>res.json({translations:await translatePresentation(req.identity.uid,req.body.texts,req.body.language,{retry:req.body.retry===true})}));
app.post('/api/community/translate/:id',async(req,res)=>res.json(await translateMessage(req.identity.uid,req.params.id,req.body.messageId,req.body.language)));
app.get('/api/life-hub',async(req,res)=>res.json(await lifeDashboard(req.identity.uid)));
app.get('/api/experience',async(req,res)=>res.json(await experienceDashboard(req.identity.uid)));
app.post('/api/experience/creations',async(req,res)=>res.json(await saveCreation(req.identity.uid,req.body)));
app.get('/api/experience/creations/:id/image',async(req,res)=>imageReply(req,res,await creationImage(req.identity.uid,req.params.id),req.params.id));
app.post('/api/experience/direction',async(req,res)=>res.json(await startDirection(req.identity.uid,req.body)));
app.post('/api/social-life/projects/:id/play',async(req,res)=>res.json(await play(req.identity.uid,req.params.id,req.body)));
app.post('/api/life-hub/paths/:id',async(req,res)=>res.json(await threadAction(req.identity.uid,req.params.id,req.body.action)));
app.post('/api/life-hub/occasions/:id',async(req,res)=>res.json(await cancelOccasion(req.identity.uid,req.params.id)));
app.get('/api/social-life',async(req,res)=>res.json(await dashboard(req.identity.uid)));
app.post('/api/social-life/projects/:id',async(req,res)=>res.json(await projectAction(req.identity.uid,req.params.id,req.body)));
app.post('/api/social-life/relay/:id',async(req,res)=>res.json(await setRelay(req.identity.uid,req.params.id,req.body.ready===true)));
app.post('/api/social-life/coach',async(req,res)=>res.json(await coach(req.identity.uid,req.body)));
app.post('/api/social-life/coach/clear',async(req,res)=>res.json(await clearCoaching(req.identity.uid)));
app.post('/api/account/language',async(req,res)=>{if(!['en','zh'].includes(req.body.language))return res.status(400).json({error:'Invalid language.'});await database().query("UPDATE parallel_users SET profile=jsonb_set(profile,'{language}',to_jsonb($2::text)),updated=now() WHERE uid=$1",[req.identity.uid,req.body.language]);res.json({ok:true});});
app.post('/api/profile',async(req,res)=>{
 await transaction(async c=>{
  const existing=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE',[req.identity.uid])).rows[0];
  if(existing.profile.onboardingVersion===9&&req.body.onboardingVersion!==9)throw Object.assign(new Error('此页面资料较旧，请重新打开应用后保存。'),{status:409});
  const profile=cleanProfile({...mergeAutonomyProfile(existing.profile,req.body),...(existing.avatar?{wardrobe:{...(req.body.wardrobe||existing.profile.wardrobe),proportion:existing.profile.wardrobe?.proportion||'balanced'}}:{})});
  await c.query('UPDATE parallel_users SET life_cursor=CASE WHEN COALESCE((profile->>\'paused\')::boolean,false) IS DISTINCT FROM $3::boolean THEN $4 ELSE life_cursor END,profile=$2::jsonb||jsonb_build_object(\'paused\',COALESCE((profile->>\'paused\')::boolean,false),\'aiConsent\',profile->\'aiConsent\',\'moderation\',profile->\'moderation\',\'coaching\',COALESCE(profile->\'coaching\',\'[]\'::jsonb),\'deleting\',COALESCE((profile->>\'deleting\')::boolean,false)),updated=now() WHERE uid=$1',[req.identity.uid,profile,existing.profile.paused===true,Date.now()]);
  if(existing.profile.birthday!==profile.birthday||!profile.birthdayParty){const celebrations=(await c.query("SELECT id FROM parallel_occasions WHERE host=$1 AND status IN ('planned','traveling')",[req.identity.uid])).rows;for(const o of celebrations)await cancelOccasion(req.identity.uid,o.id);}
  const action=autonomyPreferenceAction(existing,profile,req.body);if(action!==null)await setAutonomy(req.identity.uid,action,undefined,{preference:true});
  const before=Life.bounds(existing.profile),after=Life.bounds(profile);if(before.wake!==after.wake||before.sleep!==after.sleep){await c.query("UPDATE parallel_users SET life_state=jsonb_set(life_state,'{event,endAt}',$2::jsonb) WHERE uid=$1 AND life_state ? 'event' AND control->>'mode'<>'human'",[req.identity.uid,JSON.stringify(Date.now())]);await collectLife(req.identity.uid);}
 });
 await upgradeEnabledEngines();res.json({ok:true});
});
app.post('/api/account/presence',async(req,res)=>{const result=await recordVisit(req.identity.uid);if(result.resumed)await upgradeEnabledEngines();res.json(result);});
app.post('/api/life/presence',async(req,res)=>{await database().query("UPDATE parallel_users SET control=jsonb_set(control,'{heartbeatUntil}',$2::jsonb) WHERE uid=$1 AND control->>'mode'='human' AND (control->>'version')::bigint=$3 AND (control->>'leaseUntil')::bigint>$4 AND COALESCE((control->>'heartbeatUntil')::bigint,(control->>'leaseUntil')::bigint)>$4",[req.identity.uid,JSON.stringify(Date.now()+90000),Number(req.body.version)||0,Date.now()]);res.json({ok:true});});
app.post('/api/community/friend',async(req,res)=>res.json(await changeFriendship(req.identity.uid,String(req.body.peerId||'').slice(0,80),String(req.body.action||''))));
app.post('/api/life/move',async(req,res)=>res.json(await moveAvatar(req.identity.uid,req.body)));
app.post('/api/life/control',async(req,res)=>res.json(await setControl(req.identity.uid,req.body)));
app.post('/api/autopilot',async(req,res)=>{
  if(typeof req.body.enabled!=='boolean')return res.status(400).json({error:'请选择开启或暂停自主生活。'});
  const uid=req.identity.uid;await setAutonomy(uid,req.body.enabled===true,req.body.intervalMinutes);
  await ensureWorldScheduler();await upgradeEnabledEngines();
  const u=await user(uid);res.json({...u.autopilot,lifecycle:autonomyState(u)});
});
function requestId(body){if(!/^[a-zA-Z0-9-]{16,80}$/.test(body.requestId||''))throw Object.assign(new Error('缺少有效请求编号。'),{status:400});return body.requestId;}
async function createJob(uid,kind,body){
  const id=requestId(body);
  return transaction(async c=>{
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[uid]);
    const previous=(await c.query('SELECT id,status,result,error FROM parallel_jobs WHERE uid=$1 AND id=$2',[uid,id])).rows[0];if(previous)return {...previous,existing:true};
    if((await c.query("SELECT 1 FROM parallel_jobs WHERE uid=$1 AND started>now()-interval '5 minutes' AND status IN ('queued','running')",[uid])).rowCount)throw Object.assign(new Error('已有一项任务执行中，请稍后查看结果。'),{status:409});
    if((await c.query("SELECT count(*)::int AS count FROM parallel_jobs WHERE uid=$1 AND started>now()-interval '1 minute'",[uid])).rows[0].count>=3)throw Object.assign(new Error('请求过于频繁，请稍候。'),{status:429});
    await c.query("INSERT INTO parallel_jobs(uid,id,kind,request,status) VALUES($1,$2,$3,$4,'queued')",[uid,id,kind,body]);return {id,status:'queued'};
  });
}
for(const route of ['round','chat'])app.post('/api/'+route,(_req,res)=>res.status(410).json({error:'演示伙伴已停用，请选择地图中的真实用户。'}));
for(const kind of ['peer'])app.post('/api/'+kind,async(req,res)=>{
  if(kind==='round'||kind==='peer')await canAct(req.identity.uid);
  const job=await createJob(req.identity.uid,kind,req.body);
  if(!job.existing){try{await start(cloudJob,[req.identity.uid,job.id]);}catch{await database().query("UPDATE parallel_jobs SET status='failed',error='云端任务没有启动。',request='{}' WHERE uid=$1 AND id=$2",[req.identity.uid,job.id]);throw Object.assign(new Error('云端任务没有启动。'),{status:503});}}
  res.json(job);
});
app.get('/api/jobs/:id',async(req,res)=>{const row=(await database().query('SELECT id,status,result,error FROM parallel_jobs WHERE uid=$1 AND id=$2',[req.identity.uid,req.params.id])).rows[0];res.status(row?200:404).json(row||{error:'任务不存在。'});});
function imageUnchanged(req,res,version){const etag='"'+createHash('sha256').update(version).digest('hex')+'"';res.set('Cache-Control','private, max-age=300').set('Vary','Cookie').set('ETag',etag);if(req.get('if-none-match')===etag){res.status(304).end();return true;}return false;}
function imageReply(req,res,image,version){if(!/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(image||''))return res.status(404).end();const mime=image.slice(5,image.indexOf(';'));if(imageUnchanged(req,res,version))return res;res.type(mime).send(Buffer.from(image.slice(image.indexOf(',')+1),'base64'));}
app.get('/api/community/portrait/:uid/:version',async(req,res)=>{const other=await canReadPortrait(req.identity.uid,req.params.uid);if(portraitVersion(other)!==req.params.version)return res.status(404).end();if(imageUnchanged(req,res,req.params.version))return;const row=(await database().query("SELECT avatar->>'image' AS image FROM parallel_users WHERE uid=$1 AND avatar->>'avatarId'=$2",[other.uid,other.avatar.avatarId])).rows[0];return imageReply(req,res,row?.image,req.params.version);});
app.get('/api/story/image/:id',async(req,res)=>{const [row,owner]=await Promise.all([database().query("SELECT record->>'coverImage' AS image,record->>'coverIdentity' AS identity,record->>'coverVersion' AS version,record->>'coverModel' AS model,record->>'coverSource' AS source,record->>'type' AS type FROM parallel_stories WHERE uid=$1 AND id=$2",[req.identity.uid,req.params.id]).then(r=>r.rows[0]),user(req.identity.uid)]);const key=row&&storyArtAccessKey({id:req.params.id,type:row.type,coverVersion:row.version==null?null:Number(row.version),coverIdentity:row.identity,coverModel:row.model,coverSource:row.source},owner);if(!key||req.query.v&&req.query.v!==key)return res.status(404).end();return imageReply(req,res,row.image,req.identity.uid+'-'+req.params.id+'-'+key+'-'+createHash('sha256').update(row.image||'').digest('hex'));});
app.get('/api/community/history',async(req,res)=>{const [history,plans,friends,requests,groups]=await Promise.all([readInbox(req.identity.uid),readMeetings(req.identity.uid),readFriends(req.identity.uid),friendRequests(req.identity.uid),readGroups(req.identity.uid)]);res.json({inbox:history,meetings:plans,friends,requests,groups});});
app.post('/api/community/groups/:id/translate',async(req,res)=>res.json(await translateMessage(req.identity.uid,req.params.id,req.body.messageId,req.body.language)));
app.get('/api/community/groups/:id/messages',async(req,res)=>res.json({messages:await groupMessages(req.identity.uid,req.params.id,req.query.before)}));
app.get('/api/community/friends/:id',async(req,res)=>res.json(await friendProfile(req.identity.uid,req.params.id)));
app.post('/api/community/friends/:id/visit',async(req,res)=>{const result=await visitFriend(req.identity.uid,req.params.id);await upgradeEnabledEngines();res.json(result);});
app.get('/api/community/world',async(req,res)=>res.json(await readMap(req.identity.uid)));
app.get('/api/community',async(req,res)=>{const [map,history,plans]=await Promise.all([readMap(req.identity.uid),readInbox(req.identity.uid),meetings(req.identity.uid)]);res.json({...map,inbox:history,meetings:plans});});
app.post('/api/community/conversation',async(req,res)=>res.json(await conversation(req.identity.uid,String(req.body.peerId||'').slice(0,80))));
app.get('/api/community/conversations/:id',async(req,res)=>res.json(await conversationSummary(req.identity.uid,req.params.id)));
app.post('/api/community/conversations/:id/control',async(req,res)=>res.json(await takeChatControl(req.identity.uid,req.params.id,req.body)));
app.get('/api/community/messages/:id',async(req,res)=>res.json({messages:await messages(req.identity.uid,req.params.id,req.query.before)}));
app.get('/api/community/memory/:id',async(req,res)=>res.json(await conversationMemory(req.identity.uid,req.params.id)));
app.post('/api/community/messages/:id',async(req,res)=>{const result=await sendHuman(req.identity.uid,req.params.id,req.body);waitUntil(Promise.allSettled([executeJob(req.identity.uid,result.job),start(cloudJob,[req.identity.uid,result.job])]));res.json(result);});
app.post('/api/community/block',async(req,res)=>res.json(await toggleBlock(req.identity.uid,String(req.body.peerId||'').slice(0,80),req.body.enabled!==false)));
app.post('/api/community/meeting/cancel',async(req,res)=>res.json(await cancelMeeting(req.identity.uid,String(req.body.id||'').slice(0,200))));
app.post('/api/avatar/outfit',async(req,res)=>res.json(await changeOutfit(req.identity.uid,requestId(req.body),req.body)));
app.get('/api/avatar/current',async(req,res)=>res.json((await database().query("SELECT avatar - 'baseImage' AS avatar FROM parallel_users WHERE uid=$1",[req.identity.uid])).rows[0]?.avatar||{}));
app.post('/api/avatar/look',(_req,res)=>res.status(410).json({error:'外观由生成的动漫形象自动匹配，不再支持手动微调。'}));
app.post('/api/avatar/appearance',async(req,res)=>res.json(await fitAppearance(req.identity.uid)));
app.post('/api/story/cover',async(req,res)=>{const {coverImage,...result}=await storyCover(req.identity.uid,String(req.body.id||'').slice(0,150),{refresh:req.body.refresh===true});res.json(result);});
app.post('/api/avatar',async(req,res)=>{
  // The source photo stays in this request's memory, never in jobs or workflow history.
  if(req.body.consent!==true||req.body.consentVersion!==CONSENT_VERSION)throw Object.assign(new Error('请先明确同意本次照片和后续动漫形象处理用途。'),{status:403});
  const existing=await user(req.identity.uid);await saveConsent(req.identity.uid,{version:CONSENT_VERSION,profile:consentAllowed(existing.profile,'profile'),images:true},'photo_upload');
  const id=requestId(req.body),job=await createJob(req.identity.uid,'avatar',{requestId:id});
  if(job.existing)return res.json(job);
  await database().query("UPDATE parallel_jobs SET status='running' WHERE uid=$1 AND id=$2",[req.identity.uid,id]);
  try{const result=await avatar(req.identity.uid,id,req.body);await database().query("UPDATE parallel_jobs SET status='completed',result=$3,request='{}' WHERE uid=$1 AND id=$2",[req.identity.uid,id,result]);res.json({id,status:'completed'});}
  catch(e){await database().query("UPDATE parallel_jobs SET status='failed',error=$3,request='{}' WHERE uid=$1 AND id=$2",[req.identity.uid,id,safeError(e)]);res.status(e.status||502).json({error:safeError(e)});}
});
app.use((err,req,res,_next)=>{
  const status=err.status||503,limit=databaseLimit(err);
  // Never log provider bodies, SQL connection strings, prompts, photos or credentials.
  console.warn('parallel-api-error',req.path.replace(/^(\/api\/(?:avatar|community)\/model)\/.*/, '$1'),'status',status,'code',String(err.code||'unknown').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,50),'resourceLimit',limit||'none');
  res.status(status).json({error:limit?'数据库托管资源已达上限，请联系应用管理员。':[400,401,402,403,409].includes(status)?err.message:'云端服务暂时不可用，请稍后刷新。',errorEn:err.errorEn||englishError(status,limit),...(limit?{code:'DATABASE_RESOURCE_LIMIT',resource:limit}:err.code==='CONSENT_OWNER_CHANGED'?{code:err.code}:{})});
});
export default app;
