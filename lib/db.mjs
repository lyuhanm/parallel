import pg from 'pg';
import {PORTRAIT_SCHEMA} from './portrait-schema.mjs';
import {createHash} from 'node:crypto';
import {AsyncLocalStorage} from 'node:async_hooks';
import { attachDatabasePool } from '@vercel/functions';
import seed from './budget-seed.json' with { type: 'json' };
import {autonomyPreferences,migrateAutonomyDefaults} from './autonomy-preferences.mjs';
let pool, ready;
const transactions=new AsyncLocalStorage();let savepointId=0;
// Bump when the schema below changes. Warm server instances need one read, not dozens of DDL round trips.
const SCHEMA_VERSION='45.1';
export function database() {
  const scope=transactions.getStore();if(scope?.active)return scope.client;
  if (!process.env.DATABASE_URL) throw Object.assign(new Error('云端数据库尚未连接。'), { status: 503 });
  if (!pool) { pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000 }); attachDatabasePool(pool); }
  return pool;
}
export async function transaction(fn) {
  const parent=transactions.getStore();
  if(parent?.active){const c=parent.client,name='parallel_nested_'+(++savepointId);await c.query('SAVEPOINT '+name);try{const result=await fn(c);await c.query('RELEASE SAVEPOINT '+name);return result;}catch(e){await c.query('ROLLBACK TO SAVEPOINT '+name);await c.query('RELEASE SAVEPOINT '+name);throw e;}}
  const c = await database().connect();
  const scope={client:c,active:true};
  try { await c.query('BEGIN'); const result = await transactions.run(scope,()=>fn(c)); await c.query('COMMIT'); return result; }
  catch (e) { await c.query('ROLLBACK'); throw e; } finally { scope.active=false;c.release(); }
}
export async function initialize() {
  if (ready) return ready;
  ready = (async()=>{
    try{if((await database().query("SELECT value FROM parallel_meta WHERE key='schema_version'")).rows[0]?.value===SCHEMA_VERSION)return;}
    catch(e){if(e.code!=='42P01')throw e;}
    return transaction(async c => {
    await c.query('SELECT pg_advisory_xact_lock(78315001)');
    await c.query(`CREATE TABLE IF NOT EXISTS parallel_users (
      uid text PRIMARY KEY, profile jsonb NOT NULL DEFAULT '{}', control jsonb NOT NULL DEFAULT '{"mode":"schedule","version":0}',
      life_enabled boolean NOT NULL DEFAULT false, life_since bigint, life_cursor bigint,
      autopilot jsonb NOT NULL DEFAULT '{"enabled":false}', avatar jsonb, updated timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS parallel_stories (uid text NOT NULL REFERENCES parallel_users(uid), id text NOT NULL, record jsonb NOT NULL, created timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(uid,id));
      CREATE INDEX IF NOT EXISTS parallel_story_time ON parallel_stories(uid,created DESC);
      CREATE TABLE IF NOT EXISTS parallel_jobs (uid text NOT NULL REFERENCES parallel_users(uid), id text NOT NULL, kind text NOT NULL, request jsonb NOT NULL, status text NOT NULL, result jsonb, error text, started timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(uid,id));
      CREATE INDEX IF NOT EXISTS parallel_reply_pending ON parallel_jobs(status,started) WHERE kind='peer-reply';
      CREATE INDEX IF NOT EXISTS parallel_reply_conversation ON parallel_jobs(uid,(request->>'conversation'),started DESC) WHERE kind='peer-reply';
      CREATE TABLE IF NOT EXISTS parallel_charges (id text PRIMARY KEY, uid text NOT NULL, request_day date NOT NULL, charged_day date, status text NOT NULL, reserve_nano bigint NOT NULL, accounted_nano bigint NOT NULL DEFAULT 0, estimate_nano bigint NOT NULL DEFAULT 0, input_tokens bigint NOT NULL DEFAULT 0, output_tokens bigint NOT NULL DEFAULT 0, kind text NOT NULL DEFAULT 'text');
      CREATE TABLE IF NOT EXISTS parallel_meta (key text PRIMARY KEY, value text NOT NULL);`);
    await c.query(`CREATE TABLE IF NOT EXISTS parallel_read_marks (uid text NOT NULL REFERENCES parallel_users(uid) ON DELETE CASCADE,category text NOT NULL CHECK(category IN ('stories','friends')),stamp bigint NOT NULL DEFAULT 0,id text NOT NULL DEFAULT '',PRIMARY KEY(uid,category));`);
    await c.query(`CREATE TABLE IF NOT EXISTS parallel_translations (
      uid text NOT NULL REFERENCES parallel_users(uid), hash text NOT NULL, status text NOT NULL,
      claim text NOT NULL, translated text, updated timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(uid,hash));
      CREATE INDEX IF NOT EXISTS parallel_translation_rate ON parallel_translations(uid,updated);`);
    // Existing accounts receive a full 30-day grace period from this migration.
    await c.query(`ALTER TABLE parallel_users ADD COLUMN IF NOT EXISTS last_seen_at timestamptz NOT NULL DEFAULT now();
      ALTER TABLE parallel_users ADD COLUMN IF NOT EXISTS dormancy jsonb NOT NULL DEFAULT '{}';`);
    await c.query(`ALTER TABLE parallel_users ADD COLUMN IF NOT EXISTS life_state jsonb NOT NULL DEFAULT '{}';
      CREATE TABLE IF NOT EXISTS parallel_events (uid text NOT NULL REFERENCES parallel_users(uid), id text NOT NULL, record jsonb NOT NULL, start_at bigint NOT NULL, end_at bigint NOT NULL, PRIMARY KEY(uid,id));
      CREATE INDEX IF NOT EXISTS parallel_event_time ON parallel_events(uid,start_at);
      CREATE TABLE IF NOT EXISTS parallel_conversations (id text PRIMARY KEY, a text NOT NULL REFERENCES parallel_users(uid), b text NOT NULL REFERENCES parallel_users(uid), place text NOT NULL, created timestamptz NOT NULL DEFAULT now(), UNIQUE(a,b));
      CREATE TABLE IF NOT EXISTS parallel_messages (id text PRIMARY KEY, conversation text NOT NULL REFERENCES parallel_conversations(id), sender text NOT NULL REFERENCES parallel_users(uid), kind text NOT NULL, text text NOT NULL, created timestamptz NOT NULL DEFAULT now());
      CREATE INDEX IF NOT EXISTS parallel_message_time ON parallel_messages(conversation,created);
      CREATE INDEX IF NOT EXISTS parallel_human_pending_time ON parallel_messages(created DESC) WHERE kind='human';
      CREATE TABLE IF NOT EXISTS parallel_meetings (id text PRIMARY KEY, a text NOT NULL REFERENCES parallel_users(uid), b text NOT NULL REFERENCES parallel_users(uid), place text NOT NULL, at bigint NOT NULL, note text NOT NULL, status text NOT NULL DEFAULT 'agreed', created timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS parallel_blocks (uid text NOT NULL REFERENCES parallel_users(uid), target text NOT NULL REFERENCES parallel_users(uid), PRIMARY KEY(uid,target));
      CREATE TABLE IF NOT EXISTS parallel_friendships (a text NOT NULL REFERENCES parallel_users(uid), b text NOT NULL REFERENCES parallel_users(uid), requested_by text NOT NULL REFERENCES parallel_users(uid), status text NOT NULL DEFAULT 'pending', updated timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(a,b));`);
    await c.query(`ALTER TABLE parallel_conversations ADD COLUMN IF NOT EXISTS memory jsonb NOT NULL DEFAULT '[]';
      ALTER TABLE parallel_conversations ADD COLUMN IF NOT EXISTS human_until jsonb NOT NULL DEFAULT '{}';
      CREATE TABLE IF NOT EXISTS parallel_dialogues (conversation text PRIMARY KEY REFERENCES parallel_conversations(id), session text NOT NULL, driver text NOT NULL REFERENCES parallel_users(uid), status text NOT NULL, turns integer NOT NULL DEFAULT 0, target integer NOT NULL DEFAULT 16, next_at bigint NOT NULL DEFAULT 0, claim_until bigint NOT NULL DEFAULT 0, started_at bigint NOT NULL, ended_at bigint NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS parallel_dialogue_active ON parallel_dialogues(status,next_at);`);
    await c.query("ALTER TABLE parallel_dialogues ADD COLUMN IF NOT EXISTS flow jsonb NOT NULL DEFAULT '{}'");
    await c.query(`ALTER TABLE parallel_meetings ADD COLUMN IF NOT EXISTS execution jsonb NOT NULL DEFAULT '{}';
      CREATE INDEX IF NOT EXISTS parallel_meeting_due ON parallel_meetings(status,at);`);
    await c.query(`CREATE TABLE IF NOT EXISTS parallel_groups (
      id text PRIMARY KEY,members text[] NOT NULL CHECK(cardinality(members) BETWEEN 3 AND 5),
      driver text NOT NULL REFERENCES parallel_users(uid),status text NOT NULL DEFAULT 'active',
      place text NOT NULL,plan jsonb NOT NULL DEFAULT '{}',turns integer NOT NULL DEFAULT 0,
      target integer NOT NULL DEFAULT 18,next_at bigint NOT NULL DEFAULT 0,claim_until bigint NOT NULL DEFAULT 0,
      created_at bigint NOT NULL,ended_at bigint NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS parallel_group_members ON parallel_groups USING gin(members);
      CREATE TABLE IF NOT EXISTS parallel_group_messages (
        id text PRIMARY KEY,group_id text NOT NULL REFERENCES parallel_groups(id) ON DELETE CASCADE,
        sender text NOT NULL REFERENCES parallel_users(uid),kind text NOT NULL DEFAULT 'agent',text text NOT NULL,
        hidden boolean NOT NULL DEFAULT false,created timestamptz NOT NULL DEFAULT now());
      CREATE INDEX IF NOT EXISTS parallel_group_message_time ON parallel_group_messages(group_id,created);`);
    if(!(await c.query("SELECT 1 FROM parallel_meta WHERE key='birthday_groups_v31'")).rowCount){await c.query(`ALTER TABLE parallel_groups DROP CONSTRAINT IF EXISTS parallel_groups_members_check;
      ALTER TABLE parallel_groups ADD CONSTRAINT parallel_groups_members_check CHECK(cardinality(members) BETWEEN 2 AND 5);`);await c.query("INSERT INTO parallel_meta VALUES('birthday_groups_v31','applied')");}
    await c.query(`CREATE TABLE IF NOT EXISTS parallel_encounters (
      a text NOT NULL REFERENCES parallel_users(uid), b text NOT NULL REFERENCES parallel_users(uid),
      place text NOT NULL, first_met timestamptz NOT NULL DEFAULT now(), last_met timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(a,b));`);
    await c.query(`ALTER TABLE parallel_messages ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;
      CREATE TABLE IF NOT EXISTS parallel_consent_events(id text PRIMARY KEY,uid text NOT NULL REFERENCES parallel_users(uid),version text NOT NULL,profile_allowed boolean NOT NULL,images_allowed boolean NOT NULL,source text NOT NULL,created timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS parallel_reports(id text PRIMARY KEY,reporter text NOT NULL REFERENCES parallel_users(uid),subject text NOT NULL REFERENCES parallel_users(uid),kind text NOT NULL,message_id text,reason text NOT NULL,detail text NOT NULL DEFAULT '',snapshot jsonb NOT NULL DEFAULT '{}',request_key text NOT NULL,status text NOT NULL DEFAULT 'open',resolution text,created timestamptz NOT NULL DEFAULT now(),reviewed_at timestamptz,UNIQUE(reporter,request_key));
      CREATE TABLE IF NOT EXISTS parallel_moderation_actions(id text PRIMARY KEY,report text NOT NULL REFERENCES parallel_reports(id),moderator text NOT NULL REFERENCES parallel_users(uid),subject text NOT NULL REFERENCES parallel_users(uid),action text NOT NULL,note text NOT NULL,created timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS parallel_deletions(key text PRIMARY KEY,uid text UNIQUE,state text NOT NULL,restore jsonb NOT NULL DEFAULT '{}',updated timestamptz NOT NULL DEFAULT now());`);
    await c.query(`CREATE TABLE IF NOT EXISTS parallel_projects (
      id text PRIMARY KEY,members text[] NOT NULL CHECK(cardinality(members) BETWEEN 2 AND 5),
      source_id text NOT NULL UNIQUE,source_kind text NOT NULL,title text NOT NULL,place text NOT NULL,
      record jsonb NOT NULL DEFAULT '{}',created_at bigint NOT NULL,updated_at bigint NOT NULL);
      CREATE INDEX IF NOT EXISTS parallel_project_members ON parallel_projects USING gin(members);
      CREATE TABLE IF NOT EXISTS parallel_project_entries (
      id text PRIMARY KEY,project text NOT NULL REFERENCES parallel_projects(id) ON DELETE CASCADE,
      author text NOT NULL REFERENCES parallel_users(uid),kind text NOT NULL,text text NOT NULL,
      record jsonb NOT NULL DEFAULT '{}',created_at bigint NOT NULL);
      ALTER TABLE parallel_project_entries ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;
      CREATE INDEX IF NOT EXISTS parallel_project_entry_time ON parallel_project_entries(project,created_at);
      CREATE TABLE IF NOT EXISTS parallel_relay (
      conversation text NOT NULL REFERENCES parallel_conversations(id) ON DELETE CASCADE,
      uid text NOT NULL REFERENCES parallel_users(uid),ready_until bigint NOT NULL,PRIMARY KEY(conversation,uid));`);
    await c.query(`CREATE TABLE IF NOT EXISTS parallel_life_threads(uid text NOT NULL REFERENCES parallel_users(uid) ON DELETE CASCADE,id text NOT NULL,status text NOT NULL,record jsonb NOT NULL DEFAULT '{}',created bigint NOT NULL,updated bigint NOT NULL,PRIMARY KEY(uid,id));
      CREATE TABLE IF NOT EXISTS parallel_life_receipts(uid text NOT NULL REFERENCES parallel_users(uid) ON DELETE CASCADE,id text NOT NULL,record jsonb NOT NULL,day date NOT NULL,minutes integer NOT NULL,PRIMARY KEY(uid,id));
      CREATE INDEX IF NOT EXISTS parallel_life_receipt_day ON parallel_life_receipts(uid,day);
      CREATE INDEX IF NOT EXISTS parallel_life_receipt_thread ON parallel_life_receipts(uid,(record->>'threadId'));
      CREATE TABLE IF NOT EXISTS parallel_occasions(id text PRIMARY KEY,host text NOT NULL REFERENCES parallel_users(uid) ON DELETE CASCADE,day date NOT NULL,at bigint NOT NULL,ends bigint NOT NULL,place text NOT NULL,status text NOT NULL,guests text[] NOT NULL DEFAULT '{}',record jsonb NOT NULL DEFAULT '{}',UNIQUE(host,day));
      CREATE INDEX IF NOT EXISTS parallel_occasion_due ON parallel_occasions(status,at);
      CREATE TABLE IF NOT EXISTS parallel_weekly_social(uid text NOT NULL REFERENCES parallel_users(uid) ON DELETE CASCADE,week date NOT NULL,record jsonb NOT NULL DEFAULT '{}',updated bigint NOT NULL,PRIMARY KEY(uid,week));`);
    await c.query(`CREATE TABLE IF NOT EXISTS parallel_feedback(
      id text PRIMARY KEY,uid text NOT NULL REFERENCES parallel_users(uid) ON DELETE CASCADE,
      category text NOT NULL CHECK(category IN ('bug','suggestion','other')),text text NOT NULL,
      request_key text NOT NULL,status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_review','resolved')),
      reply text NOT NULL DEFAULT '',reviewed_by text REFERENCES parallel_users(uid) ON DELETE SET NULL,
      created timestamptz NOT NULL DEFAULT now(),reviewed_at timestamptz,UNIQUE(uid,request_key));
      CREATE INDEX IF NOT EXISTS parallel_feedback_owner ON parallel_feedback(uid,created DESC);
      CREATE INDEX IF NOT EXISTS parallel_feedback_queue ON parallel_feedback(status,created DESC);`);
    await c.query(`CREATE TABLE IF NOT EXISTS parallel_creations(
      uid text NOT NULL REFERENCES parallel_users(uid) ON DELETE CASCADE,id text NOT NULL,
      kind text NOT NULL CHECK(kind IN ('sketch','melody','postcard','room')),title text NOT NULL,
      record jsonb NOT NULL,request_key text NOT NULL,created timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY(uid,id),UNIQUE(uid,request_key));
      CREATE INDEX IF NOT EXISTS parallel_creation_owner ON parallel_creations(uid,created DESC);`);
    if(process.env.PARALLEL_AVATAR_STORE)await c.query(PORTRAIT_SCHEMA);
    await c.query(`CREATE OR REPLACE VIEW parallel_runtime_users AS
      SELECT uid,profile,control,life_enabled,life_since,life_cursor,autopilot,
        avatar - 'image' - 'baseImage' AS avatar,updated,last_seen_at,dormancy,life_state
      FROM parallel_users;`);
    if (!(await c.query("SELECT 1 FROM parallel_meta WHERE key='explicit_ai_consent_v22'")).rowCount) {
      // Retire pre-consent workers immediately, even during a claimed dialogue. Never infer permission from an old toggle.
      await c.query("UPDATE parallel_dialogues SET status='interrupted',claim_until=0,ended_at=$1 WHERE status='active'",[Date.now()]);
      await c.query("UPDATE parallel_users SET autopilot=autopilot||'{\"generation\":\"\",\"engineVersion\":0,\"nextTickAt\":0}'::jsonb WHERE autopilot->>'enabled'='true' AND COALESCE((autopilot->>'engineVersion')::numeric,0)<22");
      await c.query("INSERT INTO parallel_meta VALUES('explicit_ai_consent_v22','applied')");
    }
    if (!(await c.query("SELECT 1 FROM parallel_meta WHERE key='encounter_evidence_v13'")).rowCount) {
      // A legacy empty thread is not proof of meeting. Preserve actual two-sided historical exchanges.
      await c.query(`INSERT INTO parallel_encounters(a,b,place,first_met,last_met)
        SELECT c.a,c.b,c.place,min(m.created),max(m.created) FROM parallel_conversations c
        JOIN parallel_messages m ON m.conversation=c.id AND m.sender IN (c.a,c.b)
        GROUP BY c.a,c.b,c.place HAVING count(DISTINCT m.sender)=2 ON CONFLICT(a,b) DO NOTHING`);
      await c.query("INSERT INTO parallel_meta VALUES('encounter_evidence_v13','applied')");
    }
    // Keep the earliest active encounter when a previous engine created overlapping pairs.
    if (!(await c.query("SELECT 1 FROM parallel_meta WHERE key='social_serial_v11_1'")).rowCount) {
      const used=new Set(),sessions=(await c.query("SELECT d.conversation,c.a,c.b FROM parallel_dialogues d JOIN parallel_conversations c ON c.id=d.conversation WHERE d.status='active' ORDER BY d.started_at,d.conversation FOR UPDATE OF d")).rows;
      for(const d of sessions){if(used.has(d.a)||used.has(d.b))await c.query("UPDATE parallel_dialogues SET status='interrupted',claim_until=0,ended_at=$2 WHERE conversation=$1",[d.conversation,Date.now()]);else{used.add(d.a);used.add(d.b);}}
      await c.query("INSERT INTO parallel_meta VALUES('social_serial_v11_1','applied')");
    }
    if (!(await c.query("SELECT 1 FROM parallel_meta WHERE key='local_ledger_v1'")).rowCount) {
      for (const x of seed) await c.query(`INSERT INTO parallel_charges VALUES($1,'local-migration',$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING`, [x.id,x.request_day,x.charged_day,x.status,x.reserve_nano,x.accounted_nano,x.estimate_nano,x.input_tokens,x.output_tokens,x.kind]);
      await c.query("INSERT INTO parallel_meta VALUES('local_ledger_v1','imported')");
    }
    await migrateAutonomyDefaults(c);
    await c.query("INSERT INTO parallel_meta(key,value) VALUES('schema_version',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[SCHEMA_VERSION]);
  });})().catch(e => { ready = null; throw e; });
  return ready;
}
export async function user(uid,{create=false}={}) {
  await initialize();
  if(create){const erased=(await database().query("SELECT 1 FROM parallel_deletions WHERE key=$1",[createHash('sha256').update(uid).digest('hex')])).rowCount;if(erased)throw Object.assign(new Error('此账号已申请注销，后台不会恢复资料。'),{status:410,code:'ACCOUNT_DELETED'});await database().query('INSERT INTO parallel_users(uid,profile) VALUES($1,$2) ON CONFLICT DO NOTHING',[uid,autonomyPreferences()]);}
  const u=(await database().query('SELECT * FROM parallel_runtime_users WHERE uid=$1',[uid])).rows[0];if(!u)throw Object.assign(new Error('账号不存在。'),{status:404});return u;
}
export async function addStory(uid, record) {
  await database().query('INSERT INTO parallel_stories(uid,id,record) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[uid,record.id,record]);
}
export async function stories(uid) { return (await database().query("SELECT record - 'coverImage' - 'footprints' AS record, (record ? 'coverImage') AS has_cover FROM parallel_stories WHERE uid=$1 ORDER BY created DESC LIMIT 60",[uid])).rows.map(x=>({...x.record,...(x.has_cover?{coverImage:'/api/story/image/'+encodeURIComponent(x.record.id)}:{})})); }
