-- Persist payment failure diagnostics for billing reliability and support workflows

CREATE TABLE IF NOT EXISTS public.payment_failures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  failure_type VARCHAR(30) NOT NULL,
  stripe_error_code VARCHAR(100),
  stripe_error_message TEXT,
  amount_cents INTEGER,
  currency VARCHAR(3) DEFAULT 'usd',
  payment_method_id VARCHAR(100),
  retry_count INTEGER DEFAULT 0,
  resolved_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_failures_user_created
  ON public.payment_failures(user_id, created_at DESC);

ALTER TABLE public.payment_failures ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'payment_failures'
      AND policyname = 'Users can view own payment failures'
  ) THEN
    CREATE POLICY "Users can view own payment failures"
      ON public.payment_failures
      FOR SELECT
      USING (auth.uid() = user_id);
  END IF;
END $$;
