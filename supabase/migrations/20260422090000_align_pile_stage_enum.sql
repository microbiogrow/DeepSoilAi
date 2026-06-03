-- Migration: Align pile_stage enum with the canonical codebase definition.
-- Date: 2026-04-22 (timestamped before 20260422100000 so the new values are
--                  available when subsequent migrations / indexes reference them)
--
-- Background:
--   The live database enum was created by 20250612102800_baseline.sql with:
--     'New', 'Prep', 'Active', 'Mature', 'Finished', 'Deleted'
--   The backend code (DSAI_backend/src/types/supabase.ts) and several already-
--   applied PL/pgSQL functions reference values that never existed in the live
--   enum: 'Thermophilic', 'Mesophilic', 'Maturation'. Those functions did not
--   fail at CREATE FUNCTION time (PL/pgSQL bodies are not parsed eagerly), but
--   they would throw 22P02 at runtime, and a later migration tried to use them
--   in an index predicate, breaking `supabase db push`.
--
-- This migration is additive only — it does not rename or drop existing values.
-- 'Mature' and 'Deleted' remain in the enum to avoid breaking any historical
-- rows; the application simply no longer produces those values for new piles.
--
-- NOTE: ALTER TYPE ... ADD VALUE works inside a transaction on PG12+ but the
-- new value cannot be referenced in the same transaction. Supabase wraps each
-- migration file in its own transaction, so the values become usable in any
-- migration with a later timestamp.

ALTER TYPE public.pile_stage ADD VALUE IF NOT EXISTS 'Thermophilic';
ALTER TYPE public.pile_stage ADD VALUE IF NOT EXISTS 'Mesophilic';
ALTER TYPE public.pile_stage ADD VALUE IF NOT EXISTS 'Maturation';
