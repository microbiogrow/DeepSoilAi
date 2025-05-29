-- Migration to update the log_pile_turn_and_update_pile function
-- Adds logic to auto-increment pile_turn_number for each pile.

-- Drop the old function if it exists, to ensure a clean replacement
-- This is generally safe with CREATE OR REPLACE, but can be explicit.
-- Adjust schema if not 'public'
DROP FUNCTION IF EXISTS public.log_pile_turn_and_update_pile(UUID, UUID, NUMERIC, TIMESTAMPTZ);

-- Recreate the function with updated logic
CREATE OR REPLACE FUNCTION public.log_pile_turn_and_update_pile(
    target_pile_id UUID,
    turner_user_id UUID,
    temperature_reading NUMERIC,
    p_turn_date TIMESTAMPTZ DEFAULT NULL -- Allows calling without p_turn_date, defaulting to NULL then COALESCE to NOW()
)
RETURNS JSON -- The function was returning JSON previously
LANGUAGE plpgsql
SECURITY DEFINER -- Or SECURITY INVOKER, depending on your RLS needs. DEFINER is common for functions that need broader access.
AS $$
DECLARE
    pile_record RECORD;
    new_turn_record RECORD;
    updated_pile_fields JSON;
    increment_thermophilic_count BOOLEAN := FALSE;
    current_turn_timestamp TIMESTAMPTZ := COALESCE(p_turn_date, NOW());
    
    -- Variables for pile_turn_number calculation
    v_max_turn_number INT;
    v_next_turn_number INT;
BEGIN
    -- 1. Fetch the pile record
    SELECT * INTO pile_record
    FROM public.piles
    WHERE id = target_pile_id;

    -- Check if pile exists
    IF pile_record IS NULL THEN
        RAISE EXCEPTION 'Pile not found: %', target_pile_id;
    END IF;

    -- Check ownership
    IF pile_record.user_id <> turner_user_id THEN
        RAISE EXCEPTION 'User does not own pile: User %, Pile %', turner_user_id, target_pile_id;
    END IF;

    -- Check if the pile is in a valid stage for turning
    IF pile_record.current_stage NOT IN ('Active', 'Thermophilic', 'Mesophilic') THEN
        RAISE EXCEPTION 'Invalid pile stage for turning: Pile % is in stage ''%''', target_pile_id, pile_record.current_stage;
    END IF;

    -- Check if buildout has been logged
    IF pile_record.buildout_timestamp IS NULL THEN
        RAISE EXCEPTION 'Pile buildout must be logged before logging turns.';
    END IF;

    -- Check if turn date is before buildout date
    IF current_turn_timestamp < pile_record.buildout_timestamp THEN
        RAISE EXCEPTION 'Turn date cannot be before the pile buildout date.';
    END IF;

    -- Calculate the next pile_turn_number
    SELECT MAX(pt.pile_turn_number)
    INTO v_max_turn_number
    FROM public.pile_turns pt
    WHERE pt.pile_id = target_pile_id;

    IF v_max_turn_number IS NULL THEN
        v_next_turn_number := 1;
    ELSE
        v_next_turn_number := v_max_turn_number + 1;
    END IF;

    -- 2. Insert the new turn record
    INSERT INTO public.pile_turns (
        pile_id,
        user_id, -- Added user_id to pile_turns insert for completeness, assuming it exists and is desired.
        turn_timestamp,
        temperature_at_turn,
        stage_at_turn,
        pile_turn_number -- Ensure this column exists in your pile_turns table
    )
    VALUES (
        target_pile_id,
        turner_user_id, -- Storing who logged the turn
        current_turn_timestamp,
        temperature_reading,
        pile_record.current_stage,
        v_next_turn_number
    )
    RETURNING * INTO new_turn_record;

    -- 3. Update the corresponding pile record
    IF pile_record.current_stage = 'Thermophilic' THEN
        increment_thermophilic_count := TRUE;
    END IF;

    UPDATE public.piles
    SET
        last_turn_timestamp = current_turn_timestamp,
        thermophilic_turn_count = CASE
                                      WHEN increment_thermophilic_count THEN COALESCE(thermophilic_turn_count, 0) + 1
                                      ELSE thermophilic_turn_count
                                  END
    WHERE id = target_pile_id
    RETURNING json_build_object(
        'id', id,
        'last_turn_timestamp', last_turn_timestamp,
        'thermophilic_turn_count', thermophilic_turn_count
    ) INTO updated_pile_fields;

    -- 4. Return the result
    RETURN json_build_object(
        'new_turn', row_to_json(new_turn_record),
        'updated_pile_fields', updated_pile_fields
    );

EXCEPTION
    WHEN OTHERS THEN
        -- It's good practice to log the specific error if possible,
        -- but RAISE NOTICE is a simple way to get info to server logs.
        RAISE NOTICE 'Error in log_pile_turn_and_update_pile (target_pile_id: %, turner_user_id: %): %',
            target_pile_id, turner_user_id, SQLERRM;
        RAISE; -- Re-raise the current exception to ensure the transaction rolls back
END;
$$;

COMMENT ON FUNCTION public.log_pile_turn_and_update_pile(UUID, UUID, NUMERIC, TIMESTAMPTZ)
IS 'Logs a pile turn, calculates the sequential pile_turn_number for that pile, updates pile statistics, and returns the new turn and updated pile fields. Parameters: target_pile_id, turner_user_id, temperature_reading, p_turn_date (optional, defaults to NOW()).'; 