-- Phase 2 / D4 of the compost fix plan (docs/compost-fix-plan/PLAN.md).
--
-- Defense-in-depth RLS for the compost write tables:
--   public.piles, public.temperature_readings,
--   public.moisture_readings, public.pile_turns
--
-- Context:
--   * The ACTIVE migration chain (supabase/migrations/) contains NO policies
--     for these four tables — they exist in prod only because prod was
--     initialized from the archived remote-schema snapshot
--     (migrations/archive/20250512131532_remote_schema.sql and
--     migrations/archive/20250512140509_setup_rls_policies_facilities_moisture_plantsets.sql).
--     A FRESH database built from the active chain alone would have these
--     tables wide open (or closed, if a future hardening step enables RLS
--     without policies). This migration restores the own-row policy set as
--     an ACTIVE migration so staging and any rebuild get the same posture
--     as prod.
--   * Idempotent: every statement is guarded (policy existence is checked by
--     NAME, mirroring the archived names exactly — including two names that
--     PostgREST historically truncated at 63 chars). Running this against
--     prod (which already has equivalent policies) is a no-op or adds only
--     same-semantics duplicates that permissive policies OR together.
--   * Safe for the backend: the service-role key bypasses RLS.
--   * Safe for the frontend: after Phase 2 the only remaining direct browser
--     access is the buildout-timestamp UPDATE on own piles
--     (app/compost/[pileId]/page.tsx); temperature logging goes through the
--     backend API. Service-role writes (MCP, API) are unaffected.
--
-- Status: FILE ONLY — not yet applied to any environment.

BEGIN;

ALTER TABLE public.piles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.temperature_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moisture_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pile_turns ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- public.piles (own-row CRUD)
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'piles'
      AND policyname = 'Allow authenticated users to insert their own piles'
  ) THEN
    CREATE POLICY "Allow authenticated users to insert their own piles"
      ON public.piles FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  -- NOTE: trailing space in the policy name is intentional — it matches the
  -- name created by the archived remote-schema snapshot in prod.
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'piles'
      AND policyname = 'Allow authenticated users to read their own piles '
  ) THEN
    CREATE POLICY "Allow authenticated users to read their own piles "
      ON public.piles FOR SELECT TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'piles'
      AND policyname = 'Allow authenticated users to update their own piles'
  ) THEN
    CREATE POLICY "Allow authenticated users to update their own piles"
      ON public.piles FOR UPDATE TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'piles'
      AND policyname = 'Enable authenticated users to delete their own piles'
  ) THEN
    CREATE POLICY "Enable authenticated users to delete their own piles"
      ON public.piles FOR DELETE TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- public.temperature_readings (own-row CRUD; names mirror the archived
-- remote-schema snapshot's 63-char-truncated names)
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'temperature_readings'
      AND policyname = 'Enable insert temperature readings for authenticated users only'
  ) THEN
    CREATE POLICY "Enable insert temperature readings for authenticated users only"
      ON public.temperature_readings FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'temperature_readings'
      AND policyname = 'Allow authenticated users to read their own temperature reading'
  ) THEN
    CREATE POLICY "Allow authenticated users to read their own temperature reading"
      ON public.temperature_readings FOR SELECT TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'temperature_readings'
      AND policyname = 'Allow authenticated users to update their own temperature readi'
  ) THEN
    CREATE POLICY "Allow authenticated users to update their own temperature readi"
      ON public.temperature_readings FOR UPDATE TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'temperature_readings'
      AND policyname = 'Enable delete of temperature readings for authenticated users b'
  ) THEN
    CREATE POLICY "Enable delete of temperature readings for authenticated users b"
      ON public.temperature_readings FOR DELETE TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- public.moisture_readings (own-row CRUD; INSERT/UPDATE additionally require
-- the reading's pile to belong to the caller — from archive/20250512140509)
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'moisture_readings'
      AND policyname = 'Allow authenticated SELECT on own moisture_readings'
  ) THEN
    CREATE POLICY "Allow authenticated SELECT on own moisture_readings"
      ON public.moisture_readings FOR SELECT TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'moisture_readings'
      AND policyname = 'Allow authenticated INSERT on own moisture_readings'
  ) THEN
    CREATE POLICY "Allow authenticated INSERT on own moisture_readings"
      ON public.moisture_readings FOR INSERT TO authenticated
      WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
          SELECT 1 FROM public.piles p
          WHERE p.id = moisture_readings.pile_id AND p.user_id = auth.uid()
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'moisture_readings'
      AND policyname = 'Allow authenticated UPDATE on own moisture_readings'
  ) THEN
    CREATE POLICY "Allow authenticated UPDATE on own moisture_readings"
      ON public.moisture_readings FOR UPDATE TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
          SELECT 1 FROM public.piles p
          WHERE p.id = moisture_readings.pile_id AND p.user_id = auth.uid()
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'moisture_readings'
      AND policyname = 'Allow authenticated DELETE on own moisture_readings'
  ) THEN
    CREATE POLICY "Allow authenticated DELETE on own moisture_readings"
      ON public.moisture_readings FOR DELETE TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- public.pile_turns (owner-scoped via the parent pile — from archive
-- /20250512131532_remote_schema.sql; no TO clause, matching the original)
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'pile_turns'
      AND policyname = 'Allow insert for pile owners'
  ) THEN
    CREATE POLICY "Allow insert for pile owners"
      ON public.pile_turns FOR INSERT
      WITH CHECK (
        (SELECT p.user_id FROM public.piles p WHERE p.id = pile_turns.pile_id)
          = auth.uid()
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'pile_turns'
      AND policyname = 'Allow select for pile owners'
  ) THEN
    CREATE POLICY "Allow select for pile owners"
      ON public.pile_turns FOR SELECT
      USING (
        (SELECT p.user_id FROM public.piles p WHERE p.id = pile_turns.pile_id)
          = auth.uid()
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'pile_turns'
      AND policyname = 'Allow update for pile owners'
  ) THEN
    CREATE POLICY "Allow update for pile owners"
      ON public.pile_turns FOR UPDATE
      USING (
        (SELECT p.user_id FROM public.piles p WHERE p.id = pile_turns.pile_id)
          = auth.uid()
      )
      WITH CHECK (
        (SELECT p.user_id FROM public.piles p WHERE p.id = pile_turns.pile_id)
          = auth.uid()
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'pile_turns'
      AND policyname = 'Allow delete for pile owners'
  ) THEN
    CREATE POLICY "Allow delete for pile owners"
      ON public.pile_turns FOR DELETE
      USING (
        (SELECT p.user_id FROM public.piles p WHERE p.id = pile_turns.pile_id)
          = auth.uid()
      );
  END IF;
END $$;

COMMIT;
