-- Migration: Add 'storage' scope to all existing API keys
-- Reason: The desktop app's cloud sync requires the 'storage' scope
-- for /storage/* and /media/* routes. This scope was missing from
-- VALID_SCOPES when API keys were originally created.

-- Backfill: Append 'storage' to any api_key row that doesn't have it.
-- scopes is text[], not jsonb — use PostgreSQL array operators.
UPDATE public.api_keys
SET scopes = array_append(scopes, 'storage')
WHERE NOT ('storage' = ANY(scopes));

-- Verify (run in a separate query after applying):
-- SELECT id, tenant, scopes FROM public.api_keys
-- WHERE NOT ('storage' = ANY(scopes));
-- (Should return zero rows)
