-- Modify function to accept turn_date and validate against buildout_timestamp
CREATE OR REPLACE FUNCTION public.log_pile_turn_and_update_pile(
    target_pile_id UUID,
    turner_user_id UUID,
    temperature_reading REAL DEFAULT NULL,
    p_turn_date TIMESTAMPTZ DEFAULT NULL -- NEW: Optional specific turn timestamp
)
RETURNS JSON
LANGUAGE plpgsql
AS $$
DECLARE
    pile_record RECORD;
    new_turn_record RECORD;
    updated_pile_fields JSON;
    increment_thermophilic_count BOOLEAN := FALSE;
    -- Use provided date or default to NOW()
    current_turn_timestamp TIMESTAMPTZ := COALESCE(p_turn_date, NOW());
BEGIN
    -- 1. Fetch the pile record (include buildout_timestamp)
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

    -- *** NEW VALIDATION ***
    -- Check if buildout has been logged
    IF pile_record.buildout_timestamp IS NULL THEN
        RAISE EXCEPTION 'Pile buildout must be logged before logging turns.';
    END IF;

    -- Check if turn date is before buildout date
    IF current_turn_timestamp < pile_record.buildout_timestamp THEN
        RAISE EXCEPTION 'Turn date cannot be before the pile buildout date.';
    END IF;
    -- *** END NEW VALIDATION ***

    -- 2. Insert the new turn record using the determined timestamp
    INSERT INTO public.pile_turns (pile_id, turn_timestamp, temperature_at_turn, stage_at_turn)
    VALUES (target_pile_id, current_turn_timestamp, temperature_reading, pile_record.current_stage)
    RETURNING * INTO new_turn_record;

    -- 3. Update the corresponding pile record
    IF pile_record.current_stage = 'Thermophilic' THEN
        increment_thermophilic_count := TRUE;
    END IF;

    UPDATE public.piles
    SET
        last_turn_timestamp = current_turn_timestamp, -- Use the determined timestamp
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
        RAISE NOTICE 'Error in log_pile_turn_and_update_pile: %', SQLERRM;
        RAISE; -- Re-raise the current exception
END;
$$; 