ALTER TABLE public.subscriptions
ALTER COLUMN current_period_start DROP NOT NULL,
ALTER COLUMN current_period_end DROP NOT NULL; 