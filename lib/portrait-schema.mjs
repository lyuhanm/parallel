// Additive module migration. Provision before enabling the private store.
// The consent record is separate from editable profiles and AI permissions.
export const PORTRAIT_SCHEMA=`
CREATE TABLE IF NOT EXISTS parallel_avatar_models (
 uid text PRIMARY KEY REFERENCES parallel_users(uid) ON DELETE CASCADE,
 enabled boolean NOT NULL DEFAULT false,
 source text NOT NULL CHECK(source IN ('owner','external')),
 consent_at timestamptz NOT NULL DEFAULT now(),
 image_sha text CHECK (image_sha ~ '^[0-9a-f]{64}$'),
 object_key text UNIQUE CHECK (object_key ~ '^v1/[0-9a-f]{48}[.]gz$'),
 object_sha text CHECK (object_sha ~ '^[0-9a-f]{64}$'),
 CHECK ((object_key IS NULL AND image_sha IS NULL AND object_sha IS NULL) OR
        (enabled AND object_key IS NOT NULL AND image_sha IS NOT NULL AND object_sha IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS parallel_avatar_cleanup (
 object_key text PRIMARY KEY CHECK (object_key ~ '^v1/[0-9a-f]{48}[.]gz$'),
 due timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON parallel_avatar_models,parallel_avatar_cleanup FROM PUBLIC;
CREATE OR REPLACE FUNCTION parallel_retire_avatar_model() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $fn$
BEGIN
 IF OLD.object_key IS NOT NULL AND (TG_OP='DELETE' OR OLD.object_key IS DISTINCT FROM NEW.object_key) THEN
   INSERT INTO public.parallel_avatar_cleanup(object_key) VALUES(OLD.object_key) ON CONFLICT DO NOTHING;
 END IF;
 RETURN NULL;
END;
$fn$;
CREATE OR REPLACE TRIGGER parallel_avatar_object_retired AFTER UPDATE OR DELETE ON parallel_avatar_models
 FOR EACH ROW EXECUTE FUNCTION parallel_retire_avatar_model();
CREATE OR REPLACE FUNCTION parallel_invalidate_avatar_model() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $fn$
BEGIN
 UPDATE public.parallel_avatar_models SET object_key=NULL,object_sha=NULL,image_sha=NULL
 WHERE uid=NEW.uid AND object_key IS NOT NULL;
 RETURN NULL;
END;
$fn$;
CREATE OR REPLACE TRIGGER parallel_avatar_image_changed AFTER UPDATE OF avatar ON parallel_users
 FOR EACH ROW WHEN ((OLD.avatar->>'image') IS DISTINCT FROM (NEW.avatar->>'image'))
 EXECUTE FUNCTION parallel_invalidate_avatar_model();
`;
