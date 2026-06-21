-- ============================================================================
-- Migration: Add user_id, label, updated_at to api_keys + RLS policies
-- Purpose: Enable user-facing API key self-service for desktop ↔ lab connections
-- Prerequisites: api_keys table exists (20260204121100), pgcrypto extension
-- Safe to run: additive (ADD COLUMNs use IF NOT EXISTS, policies use IF NOT EXISTS)
-- ============================================================================

-- 1. Add user_id foreign key (nullable initially; backfill for existing keys can follow)
DO $$ BEGIN
  ALTER TABLE public.api_keys
    ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 2. Add label for user-friendly key naming (e.g. "Lab connection for Green Acres Farm")
DO $$ BEGIN
  ALTER TABLE public.api_keys
    ADD COLUMN IF NOT EXISTS label text;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 3. Add updated_at column (missing from original DDL but referenced in admin CRUD)
DO $$ BEGIN
  ALTER TABLE public.api_keys
    ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 4. Create updated_at trigger if not already on this table
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.triggers
    WHERE event_object_table = 'api_keys' AND trigger_name = 'update_api_keys_updated_at'
  ) THEN
    CREATE TRIGGER update_api_keys_updated_at
      BEFORE UPDATE ON public.api_keys
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- 5. Update existing rows: set updated_at = created_at where still at default
UPDATE public.api_keys SET updated_at = created_at WHERE updated_at IS NULL;

-- ============================================================================
-- RLS Policies — enables users to manage their own keys
-- Previously: zero RLS policies (all access via service_role only)
-- Now: authenticated users can CRUD their own keys; service_role can still do everything
-- ============================================================================

-- 5a. Users can view their own (non-revoked) keys
DO $$ BEGIN
  CREATE POLICY "Users can view own api_keys"
    ON public.api_keys
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 5b. Users can create keys for themselves
DO $$ BEGIN
  CREATE POLICY "Users can create own api_keys"
    ON public.api_keys
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 5c. Users can update their own keys (e.g. revoke by setting revoked_at)
DO $$ BEGIN
  CREATE POLICY "Users can update own api_keys"
    ON public.api_keys
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 5d. Users can delete their own keys
DO $$ BEGIN
  CREATE POLICY "Users can delete own api_keys"
    ON public.api_keys
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 6. Create index on user_id for fast user-level queries
CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON public.api_keys(user_id);

-- ============================================================================
-- Verification (run after applying)
-- ============================================================================
-- SELECT column_name, is_nullable, data_type FROM information_schema.columns WHERE table_name = 'api_keys' ORDER BY ordinal_position;
-- SELECT tablename, policyname, cmd FROM pg_policies WHERE tablename = 'api_keys';
