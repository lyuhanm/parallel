// Tiny account-owned watermarks: no message bodies, photos or extra AI requests.
import {database} from './db.mjs';
import Life from './life-core.cjs';
const categories=['stories','friends'];
const zero=()=>({stamp:0,id:''});
export const compareCursor=(a,b)=>Number(a?.stamp||0)-Number(b?.stamp||0)||(String(a?.id||'')>String(b?.id||'')?1:String(a?.id||'')<String(b?.id||'')?-1:0);
function cursor(row){return row?{stamp:Number(row.stamp),id:String(row.id)}:zero();}
export async function notificationState(uid,c=database(),now=Date.now()){
 const result=await c.query(`WITH latest AS (
 (SELECT 'stories'::text AS category,(extract(epoch FROM created)*1000000)::bigint AS stamp,id
 FROM parallel_stories WHERE uid=$1 AND record->>'type'='diary' AND replace(record->>'date','.','-')<$2 ORDER BY created DESC,id COLLATE "C" DESC LIMIT 1)
 UNION ALL
 (SELECT 'friends'::text AS category,(extract(epoch FROM f.updated)*1000000)::bigint AS stamp,f.a||':'||f.b AS id
 FROM parallel_friendships f JOIN parallel_users p ON p.uid=CASE WHEN f.a=$1 THEN f.b ELSE f.a END
 WHERE (f.a=$1 OR f.b=$1) AND ((f.status='pending' AND f.requested_by<>$1 AND p.profile->>'discoverable'='true') OR (f.status='accepted' AND f.requested_by=$1))
 AND COALESCE((p.profile->>'deleting')::boolean,false)=false AND COALESCE((p.profile->'moderation'->>'suspended')::boolean,false)=false
 AND NOT EXISTS(SELECT 1 FROM parallel_blocks b WHERE (b.uid=$1 AND b.target=p.uid) OR (b.target=$1 AND b.uid=p.uid))
 ORDER BY f.updated DESC,(f.a||':'||f.b) COLLATE "C" DESC LIMIT 1))
 SELECT category,stamp,id,false AS seen FROM latest
 UNION ALL SELECT category,stamp,id,true AS seen FROM parallel_read_marks WHERE uid=$1`,[uid,Life.clock(now).date]);
 const out=Object.fromEntries(categories.map(k=>[k,{latest:zero(),seen:zero()}]));
 for(const r of result.rows)if(out[r.category])out[r.category][r.seen?'seen':'latest']=cursor(r);
 return out;
}
export async function readNotifications(uid,body,c=database()){
 const category=body?.category,input=body?.cursor;
 if(!categories.includes(category)||!Number.isSafeInteger(input?.stamp)||input.stamp<0||typeof input.id!=='string'||input.id.length>200)throw Object.assign(new Error('已读标记无效。'),{status:400});
 const current=await notificationState(uid,c),latest=current[category].latest,mark=compareCursor(input,latest)>0?latest:input;
 if(mark.stamp)await c.query(`INSERT INTO parallel_read_marks(uid,category,stamp,id) VALUES($1,$2,$3,$4)
 ON CONFLICT(uid,category) DO UPDATE SET stamp=EXCLUDED.stamp,id=EXCLUDED.id
 WHERE (parallel_read_marks.stamp,parallel_read_marks.id COLLATE "C")<(EXCLUDED.stamp,EXCLUDED.id COLLATE "C")`,[uid,category,mark.stamp,mark.id]);
 return {notifications:await notificationState(uid,c)};
}
