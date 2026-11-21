-- Drop stale credit RPCs that reference missing tables (`credit_transactions`, `user_credits`)
-- and the duplicate SECURITY INVOKER temperature-reminder stub.

DROP FUNCTION IF EXISTS public.add_credit_transaction(
  uuid, numeric, character varying, character varying, character varying, jsonb, text, uuid
);

DROP FUNCTION IF EXISTS public.get_user_credit_balance(uuid);

DROP FUNCTION IF EXISTS public.get_user_transaction_history(uuid, integer, integer);

DROP FUNCTION IF EXISTS public.log_temperature_reading_and_update_stage(
  uuid, uuid, text, text, numeric, numeric, numeric, text
);
