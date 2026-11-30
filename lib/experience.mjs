import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {database,user,transaction} from './db.mjs';
import {growthEvidence,pathEvidence} from './growth-evidence.mjs';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const cleanText=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
export function cleanCreation(body={}){
 if(!['sketch','melody','postcard','room'].includes(body.kind)||!/^[a-zA-Z0-9_-]{16,80}$/.test(body.requestId||''))throw fail('作品格式无效。');
 const title=cleanText(body.title,90);if(!title)throw fail('给这件作品起一个名字。');
 const base={kind:body.kind,title,threadId:cleanText(body.threadId,80),place:cleanText(body.place,40)},v=body.content;
 if(body.kind==='sketch'){
  if(!Array.isArray(v)||v.length<1||v.length>160)throw fail('先画几笔，再保存。');let count=0;
  base.content=v.map(s=>{if(!/^#[0-9a-f]{6}$/i.test(s.color||'')||!finite(s.width,1,16)||!Array.isArray(s.points)||s.points.length<2)throw fail('画笔数据无效。');count+=s.points.length;return {color:s.color,width:s.width,points:s.points.map(p=>{if(!Array.isArray(p)||p.length!==2||!p.every(x=>finite(x,0,1)))throw fail('画笔数据无效。');return p;})};});if(count>6000)throw fail('这张画太复杂，请分成两张保存。');
 }else if(body.kind==='melody'){
  if(!Array.isArray(v)||v.length<4||v.length>64||v.some(n=>!Number.isInteger(n.pitch)||!finite(n.pitch,48,84)||!finite(n.beats,.25,4)))throw fail('录下 4–64 个音符，再保存。');base.content=v.map(n=>({pitch:n.pitch,beats:n.beats}));
 }else if(body.kind==='room'){
  if(!Array.isArray(v)||v.length<1||v.length>12||v.some(n=>!['plant','books','poster','mug','lamp'].includes(n.object)||!finite(n.x,-3,3)||!finite(n.z,-3,3)))throw fail('房间布置无效。');base.content=v.map(n=>({object:n.object,x:n.x,z:n.z}));
 }else{
  const image=body.image||'';if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image)||image.length>340000)throw fail('请先拍一张虚拟明信片。');base.content={caption:cleanText(v?.caption,500)};base.image=image;
 }
 return base;
}
export async function saveCreation(uid,body){
 const value=cleanCreation(body);if(value.image){const bytes=Buffer.from(value.image.split(',')[1],'base64'),m=await sharp(bytes,{limitInputPixels:1024*1024}).metadata();if(m.format!=='jpeg'||m.width>768||m.height>768)throw fail('明信片尺寸无效。');value.image='data:image/jpeg;base64,'+(await sharp(bytes).rotate().resize(640,640,{fit:'inside',withoutEnlargement:true}).jpeg({quality:78}).toBuffer()).toString('base64');}
 return transaction(async c=>{
  await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['creations-'+uid]);
  const u=(await c.query('SELECT uid,profile FROM parallel_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0];if(!u||u.profile.deleting||u.profile.moderation?.suspended)throw fail('账号目前无法保存作品。',403);
  const previous=(await c.query('SELECT id FROM parallel_creations WHERE uid=$1 AND request_key=$2',[uid,body.requestId])).rows[0];if(previous)return {id:previous.id,existing:true};
  if((await c.query("SELECT count(*)::int AS count FROM parallel_creations WHERE uid=$1 AND created>now()-interval '1 minute'",[uid])).rows[0]?.count>=8)throw fail('保存得有些频繁，请稍候。',429);
  if(value.threadId&&!(await c.query("SELECT 1 FROM parallel_life_threads WHERE uid=$1 AND id=$2 AND status IN ('active','completed','paused')",[uid,value.threadId])).rowCount)throw fail('请选择自己的有效人生支线。',403);
  const id=randomUUID();await c.query('INSERT INTO parallel_creations(uid,id,kind,title,record,request_key) VALUES($1,$2,$3,$4,$5,$6)',[uid,id,value.kind,value.title,value,body.requestId]);return {id};
 });
}
export async function experienceDashboard(uid){
 const db=database(),[u,receipts,works,paths]=await Promise.all([user(uid),db.query("SELECT record FROM parallel_life_receipts WHERE uid=$1 ORDER BY day,COALESCE((record->>'completedAt')::bigint,0),id",[uid]),db.query("SELECT id,kind,title,record-'image' AS record,created FROM parallel_creations WHERE uid=$1 ORDER BY created DESC LIMIT 80",[uid]),db.query("SELECT id,status,record FROM parallel_life_threads WHERE uid=$1 AND status IN ('active','completed','paused') ORDER BY updated DESC LIMIT 12",[uid])]);
 const rs=receipts.rows.map(r=>r.record),ws=works.rows.map(w=>({...w,threadId:w.record.threadId,...(w.kind==='postcard'?{image:'/api/experience/creations/'+encodeURIComponent(w.id)+'/image'}:{})}));
 return {goal:u.profile.goal||'',growth:growthEvidence(rs,ws),paths:paths.rows.map(p=>({...p,progress:pathEvidence(p,rs,ws)})),creations:ws,roomDecor:ws.find(w=>w.kind==='room')?.record.content||[],recent:rs.slice(-3).reverse()};
}
export async function startDirection(uid,body){
 const goal=cleanText(body.goal,500);if(goal.length<2)throw fail('写下你想尝试的一点不同。');
 return transaction(async c=>{await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['life-hub-'+uid]);const u=(await c.query('SELECT uid,profile FROM parallel_users WHERE uid=$1 FOR UPDATE',[uid])).rows[0];if(!u||u.profile.deleting||u.profile.moderation?.suspended)throw fail('账号目前无法开始新的支线。',403);
  const known=(await c.query("SELECT id FROM parallel_life_threads WHERE uid=$1 AND status='active' AND record->>'ownerWish'=$2",[uid,goal])).rows[0];if(known)return {id:known.id,existing:true};
  await c.query("UPDATE parallel_life_threads SET status='paused',updated=$2 WHERE uid=$1 AND status='active'",[uid,Date.now()]);
  const id='path-'+randomUUID(),en=u.profile.language==='en',record={title:goal.slice(0,90),ownerWish:goal,firstStep:en?'Try one small part of this wish. Keep what you actually make and build on it.':'先尝试这件事的一小部分，留下自己的作品，再慢慢继续。',artifact:en?'My first attempt':'我的第一次尝试'};
  await c.query("INSERT INTO parallel_life_threads(uid,id,status,record,created,updated) VALUES($1,$2,'active',$3,$4,$4)",[uid,id,record,Date.now()]);await c.query("UPDATE parallel_users SET profile=jsonb_set(profile,'{goal}',to_jsonb($2::text)),updated=now() WHERE uid=$1",[uid,goal]);return {id};
 });
}
export async function creationImage(uid,id){const r=(await database().query("SELECT record->>'image' AS image FROM parallel_creations WHERE uid=$1 AND id=$2 AND kind='postcard'",[uid,id])).rows[0];if(!r?.image)throw fail('明信片不存在。',404);return r.image;}
export async function creativeContext(uid){const r=await database().query("SELECT kind,title,record->>'threadId' AS thread FROM parallel_creations WHERE uid=$1 ORDER BY created DESC LIMIT 4",[uid]);return r.rows.map(w=>({kind:w.kind,threadId:w.thread,source:'owner-made-virtual-work'}));}
