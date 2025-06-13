-- Enable RLS for the new table if not already enabled globally
-- (Supabase typically enables RLS on new tables by default if the global setting is on)

-- 1. Create the 'subscriptions' table
CREATE TABLE IF NOT EXISTS public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    stripe_subscription_id TEXT UNIQUE NOT NULL, -- From Stripe subscription object
    stripe_customer_id TEXT NOT NULL,          -- From Stripe customer object
    plan_id TEXT NOT NULL,                     -- 'free', 'base', 'pro', 'enterprise'
    price_id TEXT NOT NULL,                    -- Stripe Price ID (e.g., price_1RVH3VEhxGZwkYUhHSJlMrcm)
    status TEXT NOT NULL,                      -- e.g., 'active', 'canceled', 'past_due', 'trialing', 'incomplete'
    interval TEXT NOT NULL,                    -- 'month' or 'year'
    current_period_start TIMESTAMPTZ NOT NULL, -- From Stripe subscription object
    current_period_end TIMESTAMPTZ NOT NULL,   -- From Stripe subscription object
    cancel_at_period_end BOOLEAN DEFAULT FALSE, -- From Stripe subscription object
    canceled_at TIMESTAMPTZ,                   -- From Stripe subscription object (when status becomes 'canceled')
    ended_at TIMESTAMPTZ,                      -- From Stripe subscription object (when subscription ends completely)
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Add comments to the table and columns for clarity
COMMENT ON TABLE public.subscriptions IS 'Stores detailed user subscription information from Stripe.';
COMMENT ON COLUMN public.subscriptions.user_id IS 'References the authenticated user.';
COMMENT ON COLUMN public.subscriptions.stripe_subscription_id IS 'Unique Stripe ID for the subscription.';
COMMENT ON COLUMN public.subscriptions.stripe_customer_id IS 'Stripe Customer ID.';
COMMENT ON COLUMN public.subscriptions.plan_id IS 'Internal plan identifier (e.g., free, base, pro, enterprise).';
COMMENT ON COLUMN public.subscriptions.price_id IS 'Specific Stripe Price ID for the subscribed plan and interval.';
COMMENT ON COLUMN public.subscriptions.status IS 'Current status of the subscription from Stripe (e.g., active, past_due, canceled).';
COMMENT ON COLUMN public.subscriptions.interval IS 'Billing interval (month or year).';
COMMENT ON COLUMN public.subscriptions.current_period_start IS 'Start of the current billing period.';
COMMENT ON COLUMN public.subscriptions.current_period_end IS 'End of the current billing period.';
COMMENT ON COLUMN public.subscriptions.cancel_at_period_end IS 'True if the subscription is set to cancel at the end of the current period.';
COMMENT ON COLUMN public.subscriptions.canceled_at IS 'Timestamp when the subscription was actually canceled.';
COMMENT ON COLUMN public.subscriptions.ended_at IS 'Timestamp when the subscription ended (if applicable).';

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON public.subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_customer_id ON public.subscriptions(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON public.subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan_id ON public.subscriptions(plan_id);


-- Enable Row Level Security (RLS) for the subscriptions table
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for 'subscriptions' table:
-- Policy 1: Users can select their own subscriptions.
CREATE POLICY "Allow users to select their own subscriptions"
ON public.subscriptions
FOR SELECT
USING (auth.uid() = user_id);

-- Policy 2: Users can (optionally) update limited fields of their own subscriptions if needed for self-serve cancellation flags
-- This is typically handled via Stripe's portal or backend logic, but as an example:
-- CREATE POLICY "Allow users to update their own cancellation status"
-- ON public.subscriptions
-- FOR UPDATE
-- USING (auth.uid() = user_id)
-- WITH CHECK (auth.uid() = user_id); -- Only allow updating cancel_at_period_end for example

-- Note: INSERT, UPDATE, DELETE operations on 'subscriptions' should primarily be handled by backend service roles
-- triggered by Stripe webhooks to maintain data integrity with Stripe as the source of truth.
-- For now, we'll restrict direct modification by users via RLS and rely on service role for writes.

-- Policy 3: Service role can perform any action (Supabase backend functions or admin operations)
-- This is implicitly handled if you use the service_role key for backend operations.
-- If you need an explicit policy for a specific role used by your backend:
-- CREATE POLICY "Allow service role full access"
-- ON public.subscriptions
-- FOR ALL
-- USING (auth.role() = 'service_role') -- or your specific backend role
-- WITH CHECK (auth.role() = 'service_role');


-- 2. Add AI credit columns to the 'profiles' table (assuming it exists)
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS ai_credits_monthly_allowance INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS ai_credits_remaining_monthly INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS ai_credits_banked INTEGER DEFAULT 0;
-- ADD COLUMN IF NOT EXISTS enable_ai_credit_auto_recharge BOOLEAN DEFAULT FALSE; -- For future auto-recharge feature

-- Add comments for new columns in 'profiles'
COMMENT ON COLUMN public.profiles.ai_credits_monthly_allowance IS 'Monthly allowance of AI credits based on the subscription plan.';
COMMENT ON COLUMN public.profiles.ai_credits_remaining_monthly IS 'Remaining AI credits from the current month''s allowance.';
COMMENT ON COLUMN public.profiles.ai_credits_banked IS 'Purchased, non-expiring AI credits.';
-- COMMENT ON COLUMN public.profiles.enable_ai_credit_auto_recharge IS 'User setting for enabling auto-recharge of AI credits.';

-- Note: Ensure your 'profiles' table also has appropriate RLS policies.
-- Typically, users can update their own profile and select their own profile.
-- The RLS for profiles to allow users to read their own credit balance would be:
-- CREATE POLICY "Users can read their own profile data"
-- ON public.profiles
-- FOR SELECT
-- USING (auth.uid() = id);
--
-- CREATE POLICY "Users can update their own profile data"
-- ON public.profiles
-- FOR UPDATE
-- USING (auth.uid() = id)
-- WITH CHECK (auth.uid() = id);

-- Grant usage on schema and select on tables to authenticated role if not already present
-- (Often handled by Supabase defaults, but good to be explicit for 'authenticated')
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
-- Grant other permissions as needed for specific backend roles (e.g., service_role for all operations)
GRANT INSERT, UPDATE, DELETE ON public.subscriptions TO service_role;
GRANT INSERT, UPDATE, DELETE ON public.profiles TO service_role;

SELECT 'Database schema changes for subscriptions and AI credits applied.'; 