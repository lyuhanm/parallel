// Only the app can read/write private objects. A model is pinned to the
// exact current illustration, including outfit redraws with the same ID.
import {createHash,randomBytes} from 'node:crypto';
import {gzip,gunzipSync} from 'node:zlib';
import {promisify} from 'node:util';
import {portraitStore} from './portrait-store.mjs';
import {validatePortraitPayload} from './portrait-payload.mjs';

const zip=promisify(gzip);
const sha=buf=>createHash('sha256').update(buf).digest('hex');
const digestPattern=/^[a-f0-9]{64}$/;
const issue=status=>Object.assign(Error('Avatar model unavailable.'),{status});
const available=u=>u&&!u.profile?.deleting&&!u.profile?.moderation?.suspended;

export async function portraitStatus(db,uid,store=portraitStore()){
  const {rows:[row]}=await db.query('SELECT enabled,object_key IS NOT NULL AS ready FROM parallel_avatar_models WHERE uid=$1',[uid]);
  // Existing permission must remain visible and revocable during a storage outage.
  if(!store)return row?.enabled?{cloud3dAvailable:false,cloud3d:true,cloud3dReady:false}:{cloud3dAvailable:false};
  return {cloud3dAvailable:true,cloud3d:row?.enabled===true,cloud3dReady:row?.ready===true};
}

// Updates, revocations and account deletion enqueue the old random object key
// in the same transaction that makes the model unreachable. Retry on failure.
export async function drainPortraits(db,store=portraitStore()){
  if(!store)return;
  const {rows}=await db.query(`SELECT object_key FROM parallel_avatar_cleanup q
    WHERE due<=now() AND NOT EXISTS (SELECT 1 FROM parallel_avatar_models m WHERE m.object_key=q.object_key)
    ORDER BY due LIMIT 4`);
  await Promise.all(rows.map(async({object_key:key})=>{
    try{
      await store.remove(key);
      await db.query('DELETE FROM parallel_avatar_cleanup WHERE object_key=$1',[key]);
    }catch{
      await db.query("UPDATE parallel_avatar_cleanup SET due=now()+interval '5 minutes' WHERE object_key=$1",[key]);
    }
  }));
}

const lookup=`SELECT m.enabled,m.image_sha,m.object_key,m.object_sha,
    encode(sha256(decode(split_part(u.avatar->>'image',',',2),'base64')),'hex') AS current_sha
  FROM parallel_avatar_models m JOIN parallel_users u ON u.uid=m.uid
  JOIN parallel_users viewer ON viewer.uid=$2
  WHERE m.uid=$1 AND m.enabled AND u.avatar->>'image' ~ '^data:image/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$'
    AND coalesce(u.profile->>'deleting','')<>'true' AND coalesce(u.profile#>>'{moderation,suspended}','')<>'true'
    AND coalesce(viewer.profile->>'deleting','')<>'true' AND coalesce(viewer.profile#>>'{moderation,suspended}','')<>'true'`;

export function installPortraitRoutes(app,express,{database,transaction,canReadPortrait,portraitVersion,
  waitUntil,store=portraitStore}){
  const storage=()=>{
    const s=store();
    if(!s)throw issue(503);
    return s;
  };
  function subject(req){
    const uid=req.identity.uid;
    if(!uid||uid!==req.get('X-Parallel-Subject'))throw issue(409);
    return uid;
  }
  async function resolve(req){
    const uid=subject(req),target=req.params.uid||uid;
    if(req.params.uid){
      const other=await canReadPortrait(uid,target);
      if(!available(other)||portraitVersion(other)!==req.params.version)throw issue(404);
    }
    const {rows:[row]}=await database().query(lookup,[target,uid]);
    // Only a genuine owner miss should prompt a client to upload its fit.
    // A previous tab may still have the old consent or illustration.
    if(!req.params.uid){
      if(!row?.enabled)throw issue(403);
      if(!digestPattern.test(req.params.digest))throw issue(404);
      if(req.params.digest!==row.current_sha)throw issue(409);
    }
    if(!row?.enabled||!row.object_key||row.image_sha!==row.current_sha)throw issue(404);
    return row;
  }
  async function read(req,res){
    const s=storage();
    const row=await resolve(req);
    const body=await s.get(row.object_key);
    if(sha(body)!==row.object_sha)throw issue(502);
    // Privacy and artwork can change during the object fetch.
    if((await resolve(req)).object_key!==row.object_key)throw issue(404);
    res.set('Cache-Control','private, no-store, no-transform').set('Vary','Cookie, Accept-Encoding');
    res.type('application/octet-stream');
    if(req.acceptsEncodings('gzip')){
      res.set('Content-Encoding','gzip');
      return res.end(body);
    }
    return res.end(gunzipSync(body,{maxOutputLength:3_070_000}));
  }
  app.get('/api/avatar/model/:digest',read);
  app.get('/api/community/model/:uid/:version',read);
  app.post('/api/avatar/model-consent',async(req,res)=>{
    const uid=req.identity.uid;
    if(req.body?.expectedSubject!==uid)throw issue(409);
    const enabled=req.body.enabled;
    if(typeof enabled!=='boolean')throw issue(400);
    if(enabled)storage();
    await database().query(`INSERT INTO parallel_avatar_models AS m(uid,enabled,source) VALUES($1,$2,'owner')
      ON CONFLICT(uid) DO UPDATE SET enabled=excluded.enabled,source='owner',consent_at=now(),
      object_key=CASE WHEN excluded.enabled THEN m.object_key END,
      image_sha=CASE WHEN excluded.enabled THEN m.image_sha END,
      object_sha=CASE WHEN excluded.enabled THEN m.object_sha END`,[uid,enabled]);
    if(!enabled)waitUntil(drainPortraits(database(),store()).catch(()=>{}));
    res.json({enabled});
  });
  app.put('/api/avatar/model/:digest',express.raw({type:'application/octet-stream',limit:3_070_000,inflate:false}),async(req,res)=>{
    const uid=subject(req),s=storage(),hash=req.params.digest;
    if(!digestPattern.test(hash)||!Buffer.isBuffer(req.body))throw issue(400);
    const {rows:[current]}=await database().query(lookup,[uid,uid]);
    if(!current?.enabled)throw issue(403);
    if(hash!==current.current_sha)throw issue(409);
    if(current.object_key&&current.image_sha===hash)return res.status(204).end();
    const bytes=await zip(validatePortraitPayload(req.body));
    const key='v1/'+randomBytes(24).toString('hex')+'.gz';
    // A crash after upload must not leave an untracked private file.
    await database().query("INSERT INTO parallel_avatar_cleanup(object_key,due) VALUES($1,now()+interval '1 hour')",[key]);
    await s.put(key,bytes);
    const created=await transaction(async c=>{
      // Lock in the same order as avatar changes and account deletion.
      await c.query('SELECT uid FROM parallel_users WHERE uid=$1 FOR UPDATE',[uid]);
      const {rows:[latest]}=await c.query(lookup+' FOR UPDATE OF m',[uid,uid]);
      if(!latest?.enabled||hash!==latest.current_sha)throw issue(409);
      if(latest.object_key&&latest.image_sha===hash)return false;
      await c.query('UPDATE parallel_avatar_models SET object_key=$2,object_sha=$3,image_sha=$4 WHERE uid=$1',
        [uid,key,sha(bytes),hash]);
      await c.query('DELETE FROM parallel_avatar_cleanup WHERE object_key=$1',[key]);
      return true;
    });
    res.status(created?201:204).end();
  });
}
