import {attendanceFor} from './meeting-outcome.mjs';
import {OPEN_MEETINGS} from './meetings.mjs';
import {database,user} from './db.mjs';
import {current,catalog} from './life.mjs';
import {canMeet,publicAvatar,portraitUrl,distance} from './community.mjs';
import {presentMessage} from './dialogue-flow.mjs';
const friendState=(r,uid)=>!r.friend_status||['declined','cancelled'].includes(r.friend_status)?'none':r.friend_status==='accepted'?'friends':r.requested_by===uid?'outgoing':'incoming';
export async function readInbox(uid){
 const [me,result]=await Promise.all([user(uid),database().query(`SELECT c.*,u.uid AS other_uid,jsonb_build_object('name',u.profile->>'name','discoverable',u.profile->'discoverable','deleting',u.profile->'deleting','moderation',u.profile->'moderation','wardrobe',u.profile->'wardrobe') AS other_profile,u.avatar AS other_avatar,e.a IS NOT NULL AS met,f.status AS friend_status,f.requested_by,
 (SELECT jsonb_build_object('text',CASE WHEN m.hidden THEN '' ELSE m.text END,'kind',m.kind,'sender',m.sender,'created',m.created,'hidden',m.hidden) FROM parallel_messages m WHERE m.conversation=c.id ORDER BY m.created DESC,m.id DESC LIMIT 1) AS last
 FROM parallel_conversations c JOIN parallel_runtime_users u ON u.uid=CASE WHEN c.a=$1 THEN c.b ELSE c.a END
 LEFT JOIN parallel_encounters e ON e.a=c.a AND e.b=c.b LEFT JOIN parallel_friendships f ON f.a=c.a AND f.b=c.b
 WHERE (c.a=$1 OR c.b=$1) AND NOT EXISTS(SELECT 1 FROM parallel_blocks b WHERE (b.uid=$1 AND b.target=u.uid) OR (b.target=$1 AND b.uid=u.uid)) ORDER BY c.created DESC LIMIT 40`,[uid])]);
 return result.rows.map(r=>{const other={uid:r.other_uid,profile:r.other_profile,avatar:r.other_avatar},allowed=other.profile.discoverable&&!other.profile.deleting&&!other.profile.moderation?.suspended;return {id:r.id,humanUntil:Number(r.human_until?.[uid]||0),other:{id:other.uid,name:other.profile.name||'Avatar',image:allowed?portraitUrl(other):null},place:r.place,encountered:r.met,canAddFriend:r.met&&!!me.avatar&&!!other.avatar&&me.profile.discoverable&&other.profile.discoverable,friendship:friendState(r,uid),last:r.last?presentMessage(r.last):null};});
}
export async function readGroups(uid){
 const result=await database().query(`SELECT g.*,
 (SELECT jsonb_agg(jsonb_build_object('uid',u.uid,'profile',jsonb_build_object('name',u.profile->>'name','discoverable',u.profile->'discoverable','wardrobe',u.profile->'wardrobe'),'avatar',u.avatar) ORDER BY array_position(g.members,u.uid)) FROM parallel_runtime_users u WHERE u.uid=ANY(g.members) AND COALESCE((u.profile->>'deleting')::boolean,false)=false AND COALESCE((u.profile->'moderation'->>'suspended')::boolean,false)=false) AS people,
 (SELECT jsonb_build_object('text',CASE WHEN m.hidden THEN '' ELSE m.text END,'sender',m.sender,'hidden',m.hidden) FROM parallel_group_messages m WHERE m.group_id=g.id ORDER BY m.created DESC,m.id DESC LIMIT 1) AS last
 FROM parallel_groups g WHERE $1=ANY(g.members) AND (g.status='active' OR EXISTS(SELECT 1 FROM parallel_group_messages saved WHERE saved.group_id=g.id)) AND NOT EXISTS(SELECT 1 FROM parallel_blocks b WHERE (b.uid=$1 AND b.target=ANY(g.members)) OR (b.target=$1 AND b.uid=ANY(g.members))) ORDER BY g.created_at DESC LIMIT 20`,[uid]);
 return result.rows.map(g=>({id:g.id,label:g.plan.activity?.label||g.plan.label||'',place:g.plan.activity?.place||g.place,status:g.status,messageCount:Number(g.turns),createdAt:Number(g.created_at),members:(g.people||[]).map(u=>({id:u.uid,name:u.profile.name,image:u.profile.discoverable?portraitUrl(u):null})),last:g.last?presentMessage(g.last):null}));
}
export async function readMap(uid){
 const me=await user(uid);if(!me.profile.discoverable)return {world:[],nearby:[]};const now=Date.now();
 const candidates=(await database().query(`SELECT * FROM parallel_runtime_users u WHERE uid<>$1 AND profile->>'discoverable'='true' AND COALESCE((profile->>'deleting')::boolean,false)=false AND COALESCE((profile->'moderation'->>'suspended')::boolean,false)=false AND avatar IS NOT NULL AND NOT EXISTS(SELECT 1 FROM parallel_blocks b WHERE (b.uid=$1 AND b.target=u.uid) OR (b.target=$1 AND b.uid=u.uid)) ORDER BY uid LIMIT 200`,[uid])).rows;
 const world=candidates.map(u=>{const p=publicAvatar(u);return {...p,distance:Math.round(distance(current(me,now).position,p.position))};}).sort((a,b)=>a.distance-b.distance),near=candidates.filter(u=>canMeet(me,u,now)&&u.life_enabled!==false).sort((a,b)=>distance(current(me,now).position,current(a,now).position)-distance(current(me,now).position,current(b,now).position)).slice(0,12),ids=new Set(near.map(u=>u.uid));
 const met=near.filter(u=>me.avatar&&u.avatar);if(met.length){const pairs=met.map(u=>[uid,u.uid].sort()),at=current(me,now).position,place=catalog.places.filter(p=>p.id!=='home').sort((a,b)=>distance(a,at)-distance(b,at))[0]?.id||'evgr';await database().query("INSERT INTO parallel_encounters(a,b,place) SELECT * FROM unnest($1::text[],$2::text[],$3::text[]) ON CONFLICT(a,b) DO UPDATE SET last_met=now(),place=EXCLUDED.place WHERE parallel_encounters.last_met<now()-interval '5 minutes'",[pairs.map(p=>p[0]),pairs.map(p=>p[1]),pairs.map(()=>place)]);}
 return {world,nearby:world.filter(p=>ids.has(p.id))};
}

export async function readFriends(uid){
 const rows=(await database().query(`SELECT u.uid,u.profile,u.avatar,c.id AS conversation_id FROM parallel_friendships f
 JOIN parallel_runtime_users u ON u.uid=CASE WHEN f.a=$1 THEN f.b ELSE f.a END
 LEFT JOIN parallel_conversations c ON c.a=f.a AND c.b=f.b
 WHERE (f.a=$1 OR f.b=$1) AND f.status='accepted'
 AND COALESCE((u.profile->>'deleting')::boolean,false)=false AND COALESCE((u.profile->'moderation'->>'suspended')::boolean,false)=false
 AND NOT EXISTS(SELECT 1 FROM parallel_blocks b WHERE (b.uid=$1 AND b.target=u.uid) OR (b.target=$1 AND b.uid=u.uid))
 ORDER BY f.updated DESC LIMIT 200`,[uid])).rows;
 return rows.map(u=>({id:u.uid,name:u.profile.name||'Avatar',image:portraitUrl(u),conversationId:u.conversation_id||null,canVisit:u.profile.discoverable===true}));
}
export async function readMeetings(uid){
 const now=Date.now(),rows=(await database().query(`SELECT m.*,u.uid AS other_uid,u.profile,u.avatar FROM parallel_meetings m
 JOIN parallel_runtime_users u ON u.uid=CASE WHEN m.a=$1 THEN m.b ELSE m.a END
 WHERE (m.a=$1 OR m.b=$1) AND m.at>=$2 AND NOT EXISTS(SELECT 1 FROM parallel_blocks b WHERE (b.uid=$1 AND b.target=u.uid) OR (b.target=$1 AND b.uid=u.uid))
 ORDER BY CASE WHEN m.at>=$3 THEN 0 ELSE 1 END,CASE WHEN m.at>=$3 THEN m.at END,CASE WHEN m.at<$3 THEN m.at END DESC LIMIT 100`,[uid,now-7*86400000,now])).rows;
 return rows.map(m=>{const status=OPEN_MEETINGS.includes(m.status)&&Number(m.at)+(m.status==='in_progress'?45*60000:15*60000)<now?'missed':m.status,other={uid:m.other_uid,profile:m.profile,avatar:m.avatar};return {id:m.id,place:m.place,at:Number(m.at),note:m.note,status,other:{id:other.uid,name:other.profile.name||'Avatar',image:other.profile.discoverable&&!other.profile.deleting&&!other.profile.moderation?.suspended?portraitUrl(other):null},attendance:attendanceFor(m.execution||{},status,uid,other.uid)};});
}
