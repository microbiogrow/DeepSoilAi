CREATE OR REPLACE FUNCTION public.log_temperature_reading_and_update_stage(
    p_pile_id UUID,
    p_user_id UUID,
    p_date TEXT, -- Or TIMESTAMPTZ if you prefer to cast in client
    p_unit TEXT, -- New parameter, moved before parameters with defaults
    p_temp1 NUMERIC DEFAULT NULL,
    p_temp2 NUMERIC DEFAULT NULL,
    p_temp3 NUMERIC DEFAULT NULL,
    p_notes TEXT DEFAULT NULL
)
RETURNS TABLE (
    reading_id UUID,
    stage_updated BOOLEAN,
    message TEXT,
    success BOOLEAN
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_current_pile_stage pile_stage; -- Assuming 'pile_stage' is your enum type
    v_avg_temp NUMERIC;
    v_avg_temp_fahrenheit NUMERIC; -- For consistent comparison
    v_new_reading_id UUID;
    v_stage_was_updated BOOLEAN := FALSE;
    v_message TEXT;
    v_success BOOLEAN := TRUE;
BEGIN
    -- 0. Validate p_unit
    IF p_unit IS NULL OR p_unit NOT IN ('C', 'F') THEN
        v_success := FALSE;
        v_message := 'Invalid or missing temperature unit. Must be ''C'' or ''F'';
        -- Populate return table variables for error case
        reading_id := NULL;
        stage_updated := FALSE;
        message := v_message;
        success := v_success;
        RETURN NEXT;
        RETURN;
    END IF;

    -- 1. Verify ownership and get current stage
    SELECT current_stage INTO v_current_pile_stage
    FROM public.piles
    WHERE id = p_pile_id AND user_id = p_user_id;

    -- Check if the pile was found and an owner was matched
    IF NOT FOUND THEN
        v_success := FALSE;
        -- Constructing the message carefully to avoid any hidden characters
        v_message := 'Pile not found or user does not own pile (pile_id: ' || p_pile_id::TEXT || ', user_id: ' || p_user_id::TEXT || ')';
        reading_id := NULL;
        stage_updated := FALSE;
        message := v_message; -- Assign the constructed message
        success := v_success; -- Assign the success status
        RETURN NEXT;
        RETURN;
    END IF;

    -- 2. Calculate average temperature
    -- Ensure at least one temp is provided for average calculation, otherwise handle as null or error
    IF p_temp1 IS NULL AND p_temp2 IS NULL AND p_temp3 IS NULL THEN
        v_avg_temp := NULL; -- Or handle as an error if an average is strictly required
    ELSE
        v_avg_temp := (COALESCE(p_temp1, 0) + COALESCE(p_temp2, 0) + COALESCE(p_temp3, 0)) /
                      (CASE WHEN p_temp1 IS NOT NULL THEN 1 ELSE 0 END +
                       CASE WHEN p_temp2 IS NOT NULL THEN 1 ELSE 0 END +
                       CASE WHEN p_temp3 IS NOT NULL THEN 1 ELSE 0 END);
    END IF;

    -- 3. Insert the temperature reading
    INSERT INTO public.temperature_readings (pile_id, user_id, temperature_1, temperature_2, temperature_3, temperature_avg, unit, date, notes)
    VALUES (p_pile_id, p_user_id, p_temp1, p_temp2, p_temp3, v_avg_temp, p_unit, p_date::TIMESTAMPTZ, p_notes)
    RETURNING id INTO v_new_reading_id;

    IF NOT FOUND THEN
        v_success := FALSE;
        v_message := 'Failed to insert temperature reading.';
        reading_id := NULL;
        stage_updated := FALSE;
        message := v_message;
        success := v_success;
        RETURN NEXT;
        RETURN;
    END IF;

    -- 4. Check condition and potentially update pile stage
    IF v_avg_temp IS NOT NULL THEN
        -- Convert average temperature to Fahrenheit for consistent comparison if it's in Celsius
        IF p_unit = 'C' THEN
            v_avg_temp_fahrenheit := (v_avg_temp * 9.0/5.0) + 32.0;
        ELSE
            v_avg_temp_fahrenheit := v_avg_temp;
        END IF;

        -- Your existing stage update logic, using v_avg_temp_fahrenheit
        IF v_current_pile_stage = 'Active' AND v_avg_temp_fahrenheit > 131 THEN
            UPDATE public.piles
            SET current_stage = 'Thermophilic', updated_at = NOW() -- Assuming 'Thermophilic' is a valid 'pile_stage'
            WHERE id = p_pile_id;
            v_stage_was_updated := TRUE;
        END IF;
    END IF;

    -- 5. Prepare successful return message
    IF v_stage_was_updated THEN
        v_message := 'Temperature logged and pile stage updated to Thermophilic.';
    ELSE
        v_message := 'Temperature logged successfully. Pile stage not changed.';
    END IF;
    
    -- Populate return table variables for success case
    reading_id := v_new_reading_id;
    stage_updated := v_stage_was_updated;
    message := v_message;
    success := v_success; -- Should be TRUE at this point if no prior error
    RETURN NEXT;

EXCEPTION
    WHEN OTHERS THEN
        -- Log the error
        RAISE WARNING 'Error in log_temperature_reading_and_update_stage: %', SQLERRM;
        -- Populate return table variables for exception case
        reading_id := NULL;
        stage_updated := FALSE;
        message := 'An unexpected error occurred: ' || SQLERRM;
        success := FALSE;
        RETURN NEXT;
END;
$$; 