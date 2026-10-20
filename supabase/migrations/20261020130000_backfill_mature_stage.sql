-- Phase 3: Stage machine alignment — backfill legacy 'Mature' stage.
--
-- The pile_stage enum historically contained both 'Mature' and 'Maturation'
-- (baseline + 20260422090000_align_pile_stage_enum.sql). That earlier migration
-- already removed 'Mature' from the enum type, so the cast to text is required:
-- comparing the enum column to the bare literal 'Mature' would fail with
-- 22P02 (invalid input value for enum) at parse time.
--
-- Any rows still carrying 'Mature' (e.g. pre-enum-rewrite stragglers) are moved
-- to 'Maturation'. The WHERE clause is a no-op on current prod data (no rows
-- match) but keeps the migration correct for any environment that still has
-- the legacy value.

UPDATE public.piles
SET current_stage = 'Maturation'
WHERE current_stage::text = 'Mature';
