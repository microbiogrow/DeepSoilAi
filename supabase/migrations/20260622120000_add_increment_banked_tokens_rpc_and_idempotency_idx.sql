-- Migration: Add atomic increment_banked_tokens RPC + idempotency index
-- Purpose: Fix race condition in addTokens() and prevent double-crediting from Stripe webhook retries

-- ============================================================================
-- RPC: increment_banked_tokens
-- Atomic update that returns the new balance, eliminating read-then-write races
-- ============================================================================
CREATE OR REPLACE FUNCTION public.increment_banked_tokens(
    p_user_id UUID,
    p_amount INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_new_balance INTEGER;
BEGIN
    UPDATE public.tokens
    SET
        banked_tokens = banked_tokens + p_amount,
        updated_at = NOW()
    WHERE user_id = p_user_id
    RETURNING banked_tokens INTO v_new_balance;

    IF NOT FOUND THEN
        -- Create default token row for new user if it doesn't exist
        INSERT INTO public.tokens (user_id, banked_tokens, monthly_allowance, remaining_monthly)
        VALUES (p_user_id, GREATEST(p_amount, 0), 0, 0)
        RETURNING banked_tokens INTO v_new_balance;
    END IF;

    RETURN v_new_balance;
END;
$$;

-- ============================================================================
-- INDEX: Unique partial index for Stripe session idempotency
-- Ensures the same Stripe checkout session can't credit tokens twice
-- ============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS idx_token_transactions_stripe_session
    ON public.token_transactions ((metadata->>'stripe_session_id'))
    WHERE metadata->>'stripe_session_id' IS NOT NULL
      AND transaction_type IN ('purchase', 'bundle_purchase', 'auto_recharge');

COMMENT ON INDEX public.idx_token_transactions_stripe_session
    IS 'Prevents duplicate token credits from Stripe webhook retries. Unique on (metadata->>stripe_session_id) for purchase-type transactions only.';
