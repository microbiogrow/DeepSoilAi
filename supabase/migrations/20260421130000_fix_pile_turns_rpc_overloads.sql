-- Migration: Fix pile_turns user_id backfill and remove ambiguous RPC overloads
--
-- Root cause analysis:
--   1. The very first version of log_pile_turn_and_update_pile used `real` for
--      temperature_reading and did NOT store user_id in the INSERT. Any turns
--      logged by that version have user_id = NULL.
--   2. Multiple overloads of the function exist (real param, 4-param numeric,
--      6-param numeric). When the backend calls with 4 params, PostgreSQL may
--      raise "ambiguous function" if both 4-param and 6-param match.
--
-- Fixes:
--   A. Backfill user_id on pile_turns rows where user_id IS NULL
--      (derive the owner from the parent pile record).
--   B. Drop the legacy `real`-parameter overload (no user_id, no pile_turn_number).
--   C. Drop the 4-param `numeric` overload so only the canonical 6-param version remains.

-- ─────────────────────────────────────────────────────────────────
-- A. Backfill user_id from the parent pile's owner
-- ─────────────────────────────────────────────────────────────────
UPDATE public.pile_turns pt
SET user_id = p.user_id
FROM public.piles p
WHERE pt.pile_id = p.id
  AND pt.user_id IS NULL;

-- ─────────────────────────────────────────────────────────────────
-- B. Drop the old `real`-parameter overload (legacy, pre-user_id)
-- ─────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.log_pile_turn_and_update_pile(
    uuid, uuid, real, timestamp with time zone
);

-- ─────────────────────────────────────────────────────────────────
-- C. Drop the 4-param `numeric` overload to prevent ambiguity with
--    the canonical 6-param version (which has defaults for params 5&6)
-- ─────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.log_pile_turn_and_update_pile(
    uuid, uuid, numeric, timestamp with time zone
);

-- ─────────────────────────────────────────────────────────────────
-- Confirm: only the 6-param version should remain after this migration.
-- It handles all cases:
--   - temperature_reading can be NULL
--   - p_turn_date defaults to NULL (uses NOW() inside the function)
--   - p_turn_started_at defaults to NULL (timed turns)
--   - p_notes defaults to NULL
-- ─────────────────────────────────────────────────────────────────
