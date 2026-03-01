-- Add first-class feature attribution for token deductions
-- Enables server-side billing breakdown by feature/action type

ALTER TABLE public.token_transactions
ADD COLUMN IF NOT EXISTS feature VARCHAR(50);

CREATE INDEX IF NOT EXISTS idx_token_transactions_feature
ON public.token_transactions(feature);
