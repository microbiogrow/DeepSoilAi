-- Migration: Fix pile turn numbering
-- Problem: First turn was numbered 1, but it should be 0 (the "Build" step).
--          Also, turn_count on the piles table was never updated by the RPC.
-- Strategy: Forward-only — new turns use corrected numbering, existing data unchanged.

CREATE OR REPLACE FUNCTION "public"."log_pile_turn_and_update_pile"(
    "target_pile_id" "uuid",
    "turner_user_id" "uuid",
    "temperature_reading" numeric,
    "p_turn_date" timestamp with time zone DEFAULT NULL::timestamp with time zone
) RETURNS "json"
    LANGUAGE "plpgsql" SECURITY DEFINER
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

    IF pile_record IS NULL THEN
        RAISE EXCEPTION 'Pile not found: %', target_pile_id;
    END IF;

    IF pile_record.user_id <> turner_user_id THEN
        RAISE EXCEPTION 'User does not own pile: User %, Pile %', turner_user_id, target_pile_id;
    END IF;

    IF pile_record.current_stage NOT IN ('Active', 'Thermophilic', 'Mesophilic') THEN
        RAISE EXCEPTION 'Invalid pile stage for turning: Pile % is in stage ''%''', target_pile_id, pile_record.current_stage;
    END IF;

    IF pile_record.buildout_timestamp IS NULL THEN
        RAISE EXCEPTION 'Pile buildout must be logged before logging turns.';
    END IF;

    IF current_turn_timestamp < pile_record.buildout_timestamp THEN
        RAISE EXCEPTION 'Turn date cannot be before the pile buildout date.';
    END IF;

    -- Calculate the next pile_turn_number
    -- First turn is 0 (the "Build" step), subsequent turns are 1, 2, 3, ...
    SELECT MAX(pt.pile_turn_number)
    INTO v_max_turn_number
    FROM public.pile_turns pt
    WHERE pt.pile_id = target_pile_id;

    IF v_max_turn_number IS NULL THEN
        v_next_turn_number := 0;  -- First turn = Build step
    ELSE
        v_next_turn_number := v_max_turn_number + 1;
    END IF;

    -- 2. Insert the new turn record
    INSERT INTO public.pile_turns (
        pile_id,
        user_id,
        turn_timestamp,
        temperature_at_turn,
        stage_at_turn,
        pile_turn_number
    )
    VALUES (
        target_pile_id,
        turner_user_id,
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
        turn_count = COALESCE(turn_count, 0) + 1,
        thermophilic_turn_count = CASE
                                      WHEN increment_thermophilic_count THEN COALESCE(thermophilic_turn_count, 0) + 1
                                      ELSE thermophilic_turn_count
                                  END
    WHERE id = target_pile_id
    RETURNING json_build_object(
        'id', id,
        'last_turn_timestamp', last_turn_timestamp,
        'turn_count', turn_count,
        'thermophilic_turn_count', thermophilic_turn_count
    ) INTO updated_pile_fields;

    -- 4. Return the result
    RETURN json_build_object(
        'new_turn', row_to_json(new_turn_record),
        'updated_pile_fields', updated_pile_fields
    );

EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error in log_pile_turn_and_update_pile (target_pile_id: %, turner_user_id: %): %',
            target_pile_id, turner_user_id, SQLERRM;
        RAISE;
END;
$$;

COMMENT ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" numeric, "p_turn_date" timestamp with time zone)
IS 'Logs a pile turn with corrected numbering (first turn = 0 / Build step), updates pile turn_count and statistics, and returns the new turn and updated pile fields.';
