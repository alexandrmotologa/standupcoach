-- Standalone idempotent migration for standupcoach tables.
-- Safe to apply on a shared Postgres / Supabase instance alongside other apps.
-- Required server environment variables:
--   SUPABASE_URL
--   SUPABASE_API_KEY (publishable or anon key; service_role is not required)
--   STANDUPCOACH_SERVER_DB_SECRET

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE SCHEMA IF NOT EXISTS standupcoach_internal;
REVOKE ALL ON SCHEMA standupcoach_internal FROM PUBLIC;
GRANT USAGE ON SCHEMA standupcoach_internal TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS standupcoach_internal.app_config (
  key text PRIMARY KEY,
  secret_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE standupcoach_internal.app_config FROM PUBLIC, anon, authenticated;
ALTER TABLE standupcoach_internal.app_config ENABLE ROW LEVEL SECURITY;

-- Register SHA-256 hex digest of STANDUPCOACH_SERVER_DB_SECRET:
-- INSERT INTO standupcoach_internal.app_config (key, secret_hash)
-- VALUES ('server_secret', '<SHA256_HEX_OF_STANDUPCOACH_SERVER_DB_SECRET>')
-- ON CONFLICT (key) DO UPDATE
--   SET secret_hash = EXCLUDED.secret_hash,
--       updated_at = now();

CREATE OR REPLACE FUNCTION standupcoach_internal.verify_server_secret()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  provided text;
  expected_hash text;
BEGIN
  provided := coalesce(current_setting('request.headers', true)::jsonb ->> 'x-standupcoach-server-secret', '');
  IF provided = '' THEN
    RETURN false;
  END IF;
  SELECT secret_hash INTO expected_hash
  FROM standupcoach_internal.app_config
  WHERE key = 'server_secret'
  LIMIT 1;
  IF expected_hash IS NULL THEN
    RETURN false;
  END IF;
  RETURN encode(extensions.digest(convert_to(provided, 'UTF8'), 'sha256'), 'hex') = expected_hash;
END;
$$;

REVOKE ALL ON FUNCTION standupcoach_internal.verify_server_secret() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION standupcoach_internal.verify_server_secret() TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.standupcoach_scenarios (
  id text PRIMARY KEY,
  category text NOT NULL CHECK (category IN ('standup', 'hr', 'cto', 'small_talk')),
  level text NOT NULL CHECK (level IN ('B1', 'B2', 'C1')),
  title text NOT NULL,
  prompt_text text NOT NULL,
  target_concepts jsonb NOT NULL DEFAULT '[]'::jsonb,
  model_answer text NOT NULL,
  sample_answer text NOT NULL,
  follow_up_question text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.standupcoach_attempts (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  scenario_id text NOT NULL,
  scenario_title text NOT NULL,
  category text NOT NULL,
  transcript text NOT NULL,
  duration_seconds numeric(8, 2),
  wpm int,
  word_count int NOT NULL DEFAULT 0,
  filler_count int NOT NULL DEFAULT 0,
  filler_rate numeric(6, 2) NOT NULL DEFAULT 0,
  avg_sentence_words numeric(6, 2) NOT NULL DEFAULT 0,
  sentence_count int NOT NULL DEFAULT 0,
  coverage_pct numeric(6, 2) NOT NULL DEFAULT 0,
  overall_score int NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
  matched_concepts jsonb NOT NULL DEFAULT '[]'::jsonb,
  missed_concepts jsonb NOT NULL DEFAULT '[]'::jsonb,
  rewrite_text text NOT NULL DEFAULT '',
  rewrite_engine text NOT NULL DEFAULT 'deterministic',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_standupcoach_attempts_workspace_created
  ON public.standupcoach_attempts (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.standupcoach_phrases (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  phrase_text text NOT NULL,
  context_tag text NOT NULL DEFAULT 'general',
  source_scenario_id text,
  ease_factor numeric(4, 2) NOT NULL DEFAULT 2.50,
  interval_days int NOT NULL DEFAULT 1,
  repetitions int NOT NULL DEFAULT 0,
  next_review_date date NOT NULL DEFAULT CURRENT_DATE,
  last_reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_standupcoach_phrases_workspace_due
  ON public.standupcoach_phrases (workspace_id, next_review_date ASC);

CREATE TABLE IF NOT EXISTS public.standupcoach_daily_steps (
  workspace_id uuid NOT NULL,
  activity_date date NOT NULL,
  shadow_done boolean NOT NULL DEFAULT false,
  voice_done boolean NOT NULL DEFAULT false,
  phrases_done boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, activity_date)
);

CREATE TABLE IF NOT EXISTS public.standupcoach_rate_limits (
  key text PRIMARY KEY,
  window_hits bigint[] NOT NULL DEFAULT '{}'::bigint[],
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Expose tables to PostgREST roles while enforcing RLS strictly via the server secret header.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.standupcoach_scenarios,
  public.standupcoach_attempts,
  public.standupcoach_phrases,
  public.standupcoach_daily_steps,
  public.standupcoach_rate_limits
TO anon, authenticated, service_role;

ALTER TABLE public.standupcoach_scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.standupcoach_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.standupcoach_phrases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.standupcoach_daily_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.standupcoach_rate_limits ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'standupcoach_scenarios' AND policyname = 'standupcoach_scenarios_server_policy'
  ) THEN
    CREATE POLICY standupcoach_scenarios_server_policy ON public.standupcoach_scenarios
      FOR ALL TO anon, authenticated, service_role
      USING (standupcoach_internal.verify_server_secret())
      WITH CHECK (standupcoach_internal.verify_server_secret());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'standupcoach_attempts' AND policyname = 'standupcoach_attempts_server_policy'
  ) THEN
    CREATE POLICY standupcoach_attempts_server_policy ON public.standupcoach_attempts
      FOR ALL TO anon, authenticated, service_role
      USING (standupcoach_internal.verify_server_secret())
      WITH CHECK (standupcoach_internal.verify_server_secret());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'standupcoach_phrases' AND policyname = 'standupcoach_phrases_server_policy'
  ) THEN
    CREATE POLICY standupcoach_phrases_server_policy ON public.standupcoach_phrases
      FOR ALL TO anon, authenticated, service_role
      USING (standupcoach_internal.verify_server_secret())
      WITH CHECK (standupcoach_internal.verify_server_secret());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'standupcoach_daily_steps' AND policyname = 'standupcoach_daily_steps_server_policy'
  ) THEN
    CREATE POLICY standupcoach_daily_steps_server_policy ON public.standupcoach_daily_steps
      FOR ALL TO anon, authenticated, service_role
      USING (standupcoach_internal.verify_server_secret())
      WITH CHECK (standupcoach_internal.verify_server_secret());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'standupcoach_rate_limits' AND policyname = 'standupcoach_rate_limits_server_policy'
  ) THEN
    CREATE POLICY standupcoach_rate_limits_server_policy ON public.standupcoach_rate_limits
      FOR ALL TO anon, authenticated, service_role
      USING (standupcoach_internal.verify_server_secret())
      WITH CHECK (standupcoach_internal.verify_server_secret());
  END IF;
END;
$$;

-- Sliding-window rate limit RPC invoked with SECURITY INVOKER so RLS remains enforced.
CREATE OR REPLACE FUNCTION public.standupcoach_consume_rate_limit(
  p_key text,
  p_max_hits int,
  p_window_ms bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_now_ms bigint;
  v_cutoff_ms bigint;
  v_hits bigint[];
BEGIN
  v_now_ms := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  v_cutoff_ms := v_now_ms - p_window_ms;

  INSERT INTO public.standupcoach_rate_limits (key, window_hits, updated_at)
  VALUES (p_key, ARRAY[]::bigint[], now())
  ON CONFLICT (key) DO NOTHING;

  SELECT coalesce(array_agg(h), ARRAY[]::bigint[])
    INTO v_hits
  FROM public.standupcoach_rate_limits rl,
       unnest(rl.window_hits) AS h
  WHERE rl.key = p_key
    AND h >= v_cutoff_ms;

  IF coalesce(array_length(v_hits, 1), 0) >= p_max_hits THEN
    UPDATE public.standupcoach_rate_limits
      SET window_hits = v_hits,
          updated_at = now()
      WHERE key = p_key;
    RETURN false;
  END IF;

  v_hits := array_append(v_hits, v_now_ms);
  UPDATE public.standupcoach_rate_limits
    SET window_hits = v_hits,
        updated_at = now()
    WHERE key = p_key;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.standupcoach_consume_rate_limit(text, int, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.standupcoach_consume_rate_limit(text, int, bigint) TO anon, authenticated, service_role;
