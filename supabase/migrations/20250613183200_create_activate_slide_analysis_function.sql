CREATE OR REPLACE FUNCTION activate_slide_analysis(p_slide_id UUID, p_user_id UUID, p_token_cost INT)
RETURNS void AS $$
DECLARE
  current_balance INT;
  current_status TEXT;
BEGIN
  -- Get current slide status and lock the row for update
  SELECT status INTO current_status FROM public.slides WHERE id = p_slide_id FOR UPDATE;

  -- Check if analysis is already active
  IF current_status != 'draft' THEN
    RAISE EXCEPTION 'AnalysisAlreadyActive';
  END IF;

  -- Get current token balance and lock the row
  SELECT balance INTO current_balance FROM public.token_balance WHERE user_id = p_user_id FOR UPDATE;

  -- Check for sufficient tokens
  IF current_balance < p_token_cost THEN
    RAISE EXCEPTION 'InsufficientTokens';
  END IF;

  -- Deduct tokens
  UPDATE public.token_balance
  SET balance = balance - p_token_cost
  WHERE user_id = p_user_id;

  -- Log the transaction
  INSERT INTO public.token_transactions (user_id, amount, transaction_type, description)
  VALUES (p_user_id, -p_token_cost, 'analysis', 'Slide analysis activation for slide ' || p_slide_id);

  -- Update the slide status
  UPDATE public.slides
  SET status = 'awaiting_analysis'
  WHERE id = p_slide_id;

END;
$$ LANGUAGE plpgsql; 