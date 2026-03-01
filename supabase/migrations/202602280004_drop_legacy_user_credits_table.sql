-- Legacy cleanup: user_credits table was superseded by tokens/token_transactions

DROP TABLE IF EXISTS public.user_credits;
