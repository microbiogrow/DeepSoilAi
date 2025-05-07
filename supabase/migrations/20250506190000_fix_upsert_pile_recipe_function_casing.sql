LANGUAGE plpgsql
AS $$
DECLARE
    v_user_id UUID := auth.uid(); -- Get the ID of the user calling the function
    v_recipe_id UUID;
    ingredient_row RECORD; 
BEGIN
    -- ADD THESE LINES FOR DEBUGGING --
    RAISE NOTICE 'Inside RPC: auth.uid() is: %', auth.uid();
    RAISE NOTICE 'Inside RPC: v_user_id is: %', v_user_id;
    -- END DEBUGGING LINES --

    -- 1. Verify user owns the pile.
-- ... (rest of the SQL function body) ... 