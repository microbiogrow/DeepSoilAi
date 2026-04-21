ALTER TABLE public.pile_turns
ADD COLUMN IF NOT EXISTS turn_started_at TIMESTAMPTZ NULL,
ADD COLUMN IF NOT EXISTS turn_completed_at TIMESTAMPTZ NULL,
ADD COLUMN IF NOT EXISTS turn_duration_seconds INTEGER NULL;

COMMENT ON COLUMN public.pile_turns.turn_started_at IS 'Timestamp when the user started turning the pile.';
COMMENT ON COLUMN public.pile_turns.turn_completed_at IS 'Timestamp when the user finished turning the pile.';
COMMENT ON COLUMN public.pile_turns.turn_duration_seconds IS 'Elapsed turn duration in seconds between turn_started_at and turn_completed_at.';

CREATE OR REPLACE FUNCTION public.log_pile_turn_and_update_pile(
    target_pile_id uuid,
    turner_user_id uuid,
    temperature_reading numeric,
    p_turn_date timestamp with time zone DEFAULT NULL::timestamp with time zone,
    p_turn_started_at timestamp with time zone DEFAULT NULL::timestamp with time zone,
    p_notes text DEFAULT NULL::text
) RETURNS json
    LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
    pile_record RECORD;
    new_turn_record RECORD;
    updated_pile_fields JSON;
    increment_thermophilic_count BOOLEAN := FALSE;
    current_turn_completed_at TIMESTAMPTZ := COALESCE(p_turn_date, NOW());
    current_turn_started_at TIMESTAMPTZ;
    computed_turn_duration_seconds INTEGER := NULL;
    v_max_turn_number INT;
    v_next_turn_number INT;
BEGIN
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

    IF current_turn_completed_at < pile_record.buildout_timestamp THEN
        RAISE EXCEPTION 'Turn date cannot be before the pile buildout date.';
    END IF;

    current_turn_started_at := COALESCE(p_turn_started_at, current_turn_completed_at);

    IF current_turn_started_at > current_turn_completed_at THEN
        RAISE EXCEPTION 'Turn start date cannot be after turn completion date.';
    END IF;

    IF current_turn_started_at < pile_record.buildout_timestamp THEN
        RAISE EXCEPTION 'Turn date cannot be before the pile buildout date.';
    END IF;

    IF p_turn_started_at IS NOT NULL THEN
        computed_turn_duration_seconds := GREATEST(
            FLOOR(EXTRACT(EPOCH FROM (current_turn_completed_at - current_turn_started_at)))::INTEGER,
            0
        );
    END IF;

    SELECT MAX(pt.pile_turn_number)
    INTO v_max_turn_number
    FROM public.pile_turns pt
    WHERE pt.pile_id = target_pile_id;

    IF v_max_turn_number IS NULL THEN
        v_next_turn_number := 0;
    ELSE
        v_next_turn_number := v_max_turn_number + 1;
    END IF;

    INSERT INTO public.pile_turns (
        pile_id,
        user_id,
        turn_timestamp,
        turn_started_at,
        turn_completed_at,
        turn_duration_seconds,
        temperature_at_turn,
        stage_at_turn,
        pile_turn_number,
        notes
    )
    VALUES (
        target_pile_id,
        turner_user_id,
        current_turn_completed_at,
        current_turn_started_at,
        current_turn_completed_at,
        computed_turn_duration_seconds,
        temperature_reading,
        pile_record.current_stage,
        v_next_turn_number,
        p_notes
    )
    RETURNING * INTO new_turn_record;

    IF pile_record.current_stage = 'Thermophilic' THEN
        increment_thermophilic_count := TRUE;
    END IF;

    UPDATE public.piles
    SET
        last_turn_timestamp = current_turn_completed_at,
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

COMMENT ON FUNCTION public.log_pile_turn_and_update_pile(uuid, uuid, numeric, timestamp with time zone, timestamp with time zone, text)
IS 'Logs a pile turn with optional start and completion timestamps, persists turn duration in seconds, updates pile turn statistics, and returns the new turn and updated pile fields.';