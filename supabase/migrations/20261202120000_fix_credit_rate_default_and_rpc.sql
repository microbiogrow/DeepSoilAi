-- Migration: Make the canonical 2,000 credits/$ rate the default and enforce it in the RPC
-- New token rows were inheriting the legacy 1,200 default even though all existing rows
-- were backfilled to 2,000.

ALTER TABLE public.tokens
  ALTER COLUMN credit_rate_tokens_per_dollar SET DEFAULT 2000;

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
        INSERT INTO public.tokens (
            user_id,
            banked_tokens,
            monthly_allowance,
            remaining_monthly,
            credit_rate_tokens_per_dollar
        )
        VALUES (p_user_id, GREATEST(p_amount, 0), 0, 0, 2000)
        RETURNING banked_tokens INTO v_new_balance;
    END IF;

    RETURN v_new_balance;
END;
$$;
