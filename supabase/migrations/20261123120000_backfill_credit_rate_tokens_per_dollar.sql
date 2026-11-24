-- Backfill legacy credit-rate rows to the canonical 2,000 credits per $1.
-- Canonical policy: CREDIT_USD_VALUE = 0.0005, i.e. 2,000 credits/$.
UPDATE public.tokens
SET credit_rate_tokens_per_dollar = 2000
WHERE credit_rate_tokens_per_dollar IS DISTINCT FROM 2000;
