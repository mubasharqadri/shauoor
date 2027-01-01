-- Additive; safe to rerun. Apply with a backup before deploying the new application.
BEGIN;
CREATE TABLE IF NOT EXISTS public.auth_sessions (
  id text PRIMARY KEY, kind text NOT NULL, subject_id integer NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_expiry_idx ON public.auth_sessions(expires_at);
CREATE TABLE IF NOT EXISTS public.auth_attempts (
  key text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_attempts_expiry_idx ON public.auth_attempts(expires_at);
CREATE TABLE IF NOT EXISTS public.financial_import_refs (
 id serial PRIMARY KEY, kind text NOT NULL, external_ref text NOT NULL,
 fingerprint text NOT NULL, local_id integer NOT NULL, local_no text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS financial_import_refs_key_uq ON public.financial_import_refs(kind,external_ref);
COMMIT;
