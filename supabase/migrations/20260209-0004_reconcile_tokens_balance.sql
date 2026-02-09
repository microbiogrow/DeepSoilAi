-- Migration: Recompute tokens.banked_tokens from token_transactions
-- Date: 2026-02-09

-- Note: Using existing schema assumption where tokens table has column `banked_tokens`.
-- This updates the cached balance from the immutable ledger.

WITH sums AS (
  SELECT user_id, COALESCE(SUM(amount), 0) AS total
  FROM token_transactions
  GROUP BY user_id
)
UPDATE tokens t
SET banked_tokens = s.total
FROM sums s
WHERE t.user_id = s.user_id;
