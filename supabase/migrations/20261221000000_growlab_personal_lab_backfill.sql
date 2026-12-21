-- =============================================================================
-- GROWLAB PERSONAL LAB NAME BACKFILL (one-time, cosmetic, user-visible)
-- =============================================================================
-- ⚠️ GATED — DO NOT APPLY until Phase 0 trademark clearance passes
--    (Track B, see docs/rebrand-growlab-biofarmer/PLAN.md §6).
--    Pushing this file to main auto-fires db-migrate.yml, which applies it
--    immediately. Keep it uncommitted/unpushed until clearance.
--
-- Renames existing personal labs named exactly 'FarmLab' -> 'GrowLab'.
-- Exact match is complete and correct: migration 20261209150000 normalized
-- older provisioning defaults ("<email>'s FarmLab", "My Home Lab") to exactly
-- 'FarmLab'. The platform lab 'MBG-DSAI Labs' is a different row — unaffected.
--
-- Order-safe: personal-lab lookup (custodyService.getPersonalLabId /
-- ensurePersonalLab) is by owner_user_id + lab_kind='personal', never by name.
-- Idempotent: re-running is a no-op (no rows match after the first run).
--
-- Rollback (reverse):
--   UPDATE labs SET name = 'FarmLab',
--        description = replace(description, 'Personal GrowLab', 'Personal FarmLab')
--   WHERE name = 'GrowLab' AND lab_kind = 'personal';
--
-- Snapshot before applying (for rollback reference):
--   SELECT id, owner_user_id, name, description FROM labs WHERE name = 'FarmLab';

UPDATE labs
SET name = 'GrowLab',
    description = replace(description, 'Personal FarmLab', 'Personal GrowLab')
WHERE name = 'FarmLab';