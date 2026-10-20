-- Phase 3: Stage machine alignment — backfill legacy 'Mature' stage.
--
-- The pile_stage enum historically contained both 'Mature' and 'Maturation'
-- (baseline + 20260422090000_align_pile_stage_enum.sql). The product canonical
-- lifecycle is New → Prep → Active → Thermophilic → Mesophilic → Maturation →
-- Finished (+ Deleted). Any rows still on the legacy 'Mature' value are moved
-- to 'Maturation'.
--
-- Note: the enum value 'Mature' itself is intentionally NOT dropped here —
-- dropping it would require an enum type rebuild (ALTER TYPE ... RENAME +
-- ADD VALUE dance) and would break any straggling writers mid-deploy.
-- Keeping the value is harmless once no rows reference it.

UPDATE public.piles
SET current_stage = 'Maturation'
WHERE current_stage = 'Mature';
