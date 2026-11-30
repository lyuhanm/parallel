import {randomUUID} from 'node:crypto';
import {database,transaction,user} from './db.mjs';
import {existing,friendship,publicAvatar,distance,portraitUrl} from './community.mjs';
import {current,collectLife,Random,Life} from './life.mjs';
import {consentAllowed} from './safety.mjs';
import {isDormant} from './inactivity.mjs';
const fail=(zh,en,status=403)=>Object.assign(new Error(zh),{status,errorEn:en});
export async function friendTarget(uid,target,{location=false}={}){
 if(uid===target||await friendship(uid,target)!=='friends')throw fail('只有已互加的好友可以查看此主页。','This profile is available to accepted friends only.');
 if((await database().query('SELECT 1 FROM parallel_blocks WHERE (uid=$1 AND target=$2) OR (uid=$2 AND target=$1)',[uid,target])).rowCount)throw fail('这位用户已被屏蔽。','This user is blocked.');
 const peer=await existing(target);if(peer.profile.deleting||peer.profile.moderation?.suspended)throw fail('这个好友暂不可用。','This friend is unavailable.');
 if(location&&!peer.profile.discoverable)throw fail('好友暂未分享虚拟位置。','Your friend is not sharing their virtual location.');return peer;
}
export async function friendList(uid){
 const ids=(await database().query("SELECT CASE WHEN a=$1 THEN b ELSE a END AS uid FROM parallel_friendships WHERE (a=$1 OR b=$1) AND status='accepted' ORDER BY updated DESC LIMIT 200",[uid])).rows,out=[];
 for(const {uid:target}of ids){let peer;try{peer=await friendTarget(uid,target);}catch(e){if([403,404].includes(e.status))continue;throw e;}
 const [a,b]=[uid,target].sort(),con=(await database().query('SELECT id FROM parallel_conversations WHERE a=$1 AND b=$2',[a,b])).rows[0];out.push({id:target,name:peer.profile.name||'Avatar',image:portraitUrl(peer),conversationId:con?.id||null,canVisit:peer.profile.discoverable===true});}
 return out;
}
export async function friendRequests(uid){
 const me=await user(uid),rows=(await database().query(`SELECT p.uid,p.profile->>'name' AS name,p.avatar->>'avatarId' AS avatar_id,p.profile->'wardrobe' AS wardrobe
 FROM parallel_friendships f JOIN parallel_users p ON p.uid=CASE WHEN f.a=$1 THEN f.b ELSE f.a END
 WHERE (f.a=$1 OR f.b=$1) AND f.status='pending' AND f.requested_by<>$1 AND p.profile->>'discoverable'='true'
 AND COALESCE((p.profile->>'deleting')::boolean,false)=false AND COALESCE((p.profile->'moderation'->>'suspended')::boolean,false)=false
 AND NOT EXISTS(SELECT 1 FROM parallel_blocks b WHERE (b.uid=$1 AND b.target=p.uid) OR (b.target=$1 AND b.uid=p.uid))
 ORDER BY f.updated DESC LIMIT 200`,[uid])).rows;
 return rows.map(p=>({other:{id:p.uid,name:p.name||'Avatar',image:p.avatar_id?portraitUrl({uid:p.uid,avatar:{avatarId:p.avatar_id},profile:{wardrobe:p.wardrobe||{}}}):null},friendship:'incoming',canAddFriend:!!me.avatar&&me.profile.discoverable===true,encountered:true}));
}
export async function friendProfile(uid,target){
 const peer=await friendTarget(uid,target),shared=peer.profile.shareFriendProfile===true,appearance=peer.avatar?.appearance||{},wardrobe=peer.profile.wardrobe;
 return {id:peer.uid,name:peer.profile.name||'Avatar',image:portraitUrl(peer),appearance,wardrobe,canVisit:peer.profile.discoverable===true,profileShared:shared,aiReady:consentAllowed(peer.profile),gender:shared?peer.profile.gender||'undisclosed':null,bio:shared?String(peer.profile.bio||'').slice(0,2000):null,interests:(peer.profile.interests||[]).slice(0,16),routine:shared?{wakeMinute:Life.bounds(peer.profile).wake,sleepMinute:Life.bounds(peer.profile).sleep}:null};
}
export async function visitFriend(uid,target){
 await friendTarget(uid,target,{location:true});await collectLife(uid);await collectLife(target);
 return transaction(async c=>{const me=(await c.query('SELECT * FROM parallel_runtime_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0],peer=await friendTarget(uid,target,{location:true}),now=Date.now();
 if(!me||isDormant(me)||me.profile.paused||me.profile.deleting||me.profile.moderation?.suspended||!me.life_enabled||!me.autopilot.enabled)throw fail('请先恢复自主生活，再前往好友附近。','Resume your avatar’s life before visiting a friend.',409);
 const old=current(me,now),record=old.controller==='human'?{...old,id:'human-'+me.control.startedAt}:me.life_state?.event;if(record&&record.startAt<now){const end=Math.min(record.endAt,now);await c.query('INSERT INTO parallel_events(uid,id,record,start_at,end_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(uid,id) DO UPDATE SET record=EXCLUDED.record,end_at=EXCLUDED.end_at',[uid,record.id,{...record,endAt:end},record.startAt,end]);}
 const p=publicAvatar(peer),origin=current(me,now).position,destination={lat:p.position.lat+.00008,lng:p.position.lng},travel=Random.travelMs(origin,destination),deadline=now+Math.min(3*3600000,Math.max(30*60000,travel*2+15*60000)),event={id:randomUUID(),key:'walk',activityKey:'walk',place:p.place,startAt:now,endAt:Math.min(deadline,now+travel+10*60000),origin,destination,source:'friend-visit',seekPeerId:target,pursuitDeadline:deadline,plannedActivity:me.profile.language==='en'?'Visiting '+p.name:'去'+p.name+'附近',label:me.profile.language==='en'?'On my way to '+p.name:'正在前往'+p.name+'附近',en:'On my way to '+p.name,reason:me.profile.language==='en'?'Walking over to see '+p.name:'去'+p.name+'附近看看'};
 await c.query("UPDATE parallel_dialogues d SET status='interrupted',claim_until=0,ended_at=$2 FROM parallel_conversations v WHERE v.id=d.conversation AND (v.a=$1 OR v.b=$1) AND d.status='active'",[uid,now]);
 await c.query('UPDATE parallel_users SET life_state=$2,control=$3,autopilot=autopilot||$4::jsonb WHERE uid=$1',[uid,{...me.life_state,event,position:origin},{mode:'schedule',version:Number(me.control?.version||0)+1},JSON.stringify({generation:'',engineVersion:0,nextTickAt:0})]);return {ok:true,activity:event};
 });
}
export async function followFriendVisit(uid,generation,u,now=Date.now()){
 const e=u.life_state?.event;if(e?.source!=='friend-visit')return u;let p;
 try{p=publicAvatar(await friendTarget(uid,e.seekPeerId,{location:true}));}catch(err){if(![403,404].includes(err.status))throw err;}
 const a=current(u,now);let event={...e};
 if(!p||now>=e.pursuitDeadline)event.endAt=now;
 else if(distance(a.position,p.position)>40&&distance(e.destination,p.position)>24){const destination={lat:p.position.lat+.00008,lng:p.position.lng};event={...e,origin:a.position,destination,place:p.place,startAt:now,endAt:Math.min(e.pursuitDeadline,now+Random.travelMs(a.position,destination)+10*60000)};}
 else return u;
 await database().query("UPDATE parallel_users SET life_state=jsonb_set(life_state,'{event}',$2::jsonb) WHERE uid=$1 AND autopilot->>'generation'=$3",[uid,JSON.stringify(event),generation]);return await collectLife(uid,now)||u;
}
