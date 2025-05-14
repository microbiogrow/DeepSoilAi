-- Migration to create or replace the function log_temperature_reading_and_update_stage
-- This function logs temperature readings, calculates an average,
-- updates the pile stage to 'Cook' if conditions are met,
-- and logs relevant events to the calendar_events table.

CREATE OR REPLACE FUNCTION "public"."log_temperature_reading_and_update_stage"(
    "p_pile_id" "uuid",
    "p_user_id" "uuid",
    "p_temp1" numeric,
    "p_temp2" numeric,
    "p_temp3" numeric,
    "p_date" "date",
    "p_notes" "text"
) RETURNS "public"."temperature_readings"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
AS $$
DECLARE
    v_current_pile_stage pile_stage;
    v_new_pile_stage pile_stage;
    v_avg_temp NUMERIC;
    v_created_reading temperature_readings%ROWTYPE;
    v_pile_name TEXT;
BEGIN
    -- 1. Verify ownership and get current stage & name
    SELECT current_stage, name INTO v_current_pile_stage, v_pile_name
    FROM piles
    WHERE id = p_pile_id AND user_id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pile not found or user does not own pile (pile_id: %, user_id: %)', p_pile_id, p_user_id;
    END IF;

    -- 2. Calculate average temperature
    v_avg_temp := (COALESCE(p_temp1, 0) + COALESCE(p_temp2, 0) + COALESCE(p_temp3, 0)) / 3.0;
    IF p_temp1 IS NULL AND p_temp2 IS NULL AND p_temp3 IS NULL THEN
        v_avg_temp := NULL; -- Or handle as an error if at least one temp is required
    END IF;


    -- 3. Insert the temperature reading
    INSERT INTO temperature_readings (pile_id, user_id, temperature_1, temperature_2, temperature_3, temperature_avg, date, notes)
    VALUES (p_pile_id, p_user_id, p_temp1, p_temp2, p_temp3, v_avg_temp, p_date, p_notes)
    RETURNING * INTO v_created_reading;

    -- Log TEMPERATURE_READING_LOGGED to calendar_events
    INSERT INTO public.calendar_events (user_id, title, event_date, event_type, related_entity_id, related_entity_type, metadata, source)
    VALUES (
        p_user_id,
        'Temperature reading logged for pile ''' || COALESCE(v_pile_name, p_pile_id::text) || ''''',
        p_date, -- Assuming p_date is the primary date for the event
        'TEMPERATURE_READING_LOGGED',
        v_created_reading.id, -- Link to the temperature reading itself
        'TEMPERATURE_READING',
        jsonb_build_object(
            'pile_id', p_pile_id,
            'pile_name', COALESCE(v_pile_name, 'N/A'),
            'average_temperature', v_avg_temp,
            'temperature_reading_id', v_created_reading.id
        ),
        'temperature_logging'
    );

    -- 4. Check condition and potentially update pile stage
    v_new_pile_stage := v_current_pile_stage; -- Initialize with current stage

    IF v_current_pile_stage = 'Active' AND v_avg_temp IS NOT NULL AND v_avg_temp > 131 THEN
        v_new_pile_stage := 'Cook'; -- CORRECTED: Use 'Cook' from the defined ENUM
        UPDATE piles
        SET 
            current_stage = v_new_pile_stage,
            last_high_temp_at = NOW() -- Assuming you have/want such a column from your migration
        WHERE id = p_pile_id;

        -- Log PILE_STAGE_CHANGED to calendar_events
        INSERT INTO public.calendar_events (user_id, title, event_date, event_type, related_entity_id, related_entity_type, metadata, source)
        VALUES (
            p_user_id,
            'Pile ''' || COALESCE(v_pile_name, p_pile_id::text) || ''' stage changed to ' || v_new_pile_stage::text,
            p_date, -- Or NOW()::date if more appropriate for stage change event
            'PILE_STAGE_CHANGED',
            p_pile_id,
            'PILE',
            jsonb_build_object(
                'pile_name', COALESCE(v_pile_name, 'N/A'),
                'old_stage', v_current_pile_stage::text,
                'new_stage', v_new_pile_stage::text,
                'triggering_temperature', v_avg_temp
            ),
            'temperature_monitoring'
        );
    END IF;

    -- 5. Return the newly created temperature reading record
    RETURN v_created_reading;

EXCEPTION
    WHEN others THEN
        DECLARE
            v_error_message TEXT;
        BEGIN
            v_error_message := FORMAT('Error in log_temperature_reading_and_update_stage: SQLSTATE: %s, SQLERRM: %s', SQLSTATE, SQLERRM);
            RAISE WARNING '%', v_error_message;
            RAISE; -- Re-raise the original exception
        END;
END;
$$; 