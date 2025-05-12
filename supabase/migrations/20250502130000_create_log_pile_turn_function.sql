-- Function to log a pile turn and update the corresponding pile record within a transaction.
CREATE OR REPLACE FUNCTION public.log_pile_turn_and_update_pile(
    target_pile_id UUID,         -- The ID of the pile being turned
    turner_user_id UUID,         -- The ID of the user performing the turn (for ownership check)
    temperature_reading REAL DEFAULT NULL -- Optional temperature reading at the time of turn
)
RETURNS JSON -- Returns a JSON object containing the new turn record and updated pile fields
LANGUAGE plpgsql
AS $$
DECLARE
    pile_record RECORD;           -- Variable to hold the fetched pile data
    new_turn_record RECORD;       -- Variable to hold the newly inserted turn record
    updated_pile_fields JSON;     -- JSON object for the updated pile fields response
    increment_thermophilic_count BOOLEAN := FALSE; -- Flag to check if thermophilic count should be incremented
    current_turn_timestamp TIMESTAMPTZ := NOW(); -- Timestamp for this turn
BEGIN
    -- 1. Fetch the pile record and verify ownership and stage validity.
    -- Use security definer context to check ownership against the provided turner_user_id
    -- Ensures the function respects RLS if called directly, but the explicit check is primary here.
    SELECT * INTO pile_record
    FROM public.piles
    WHERE id = target_pile_id;

    -- Check if pile exists
    IF pile_record IS NULL THEN
        RAISE EXCEPTION 'Pile not found: %', target_pile_id;
    END IF;

    -- Check ownership (crucial check before proceeding)
    IF pile_record.user_id <> turner_user_id THEN
        RAISE EXCEPTION 'User does not own pile: User %, Pile %', turner_user_id, target_pile_id;
    END IF;

    -- Check if the pile is in a valid stage for turning
    -- Allow turning in 'Active', 'Thermophilic', 'Mesophilic' stages.
    IF pile_record.current_stage NOT IN ('Active', 'Thermophilic', 'Mesophilic') THEN
        RAISE EXCEPTION 'Invalid pile stage for turning: Pile % is in stage ''%''', target_pile_id, pile_record.current_stage;
    END IF;

    -- 2. Insert the new turn record into pile_turns.
    --    RLS policy on pile_turns should also enforce ownership, but we checked explicitly above.
    --    user_id is automatically set by the default value (auth.uid()) via RLS policy/trigger,
    --    so we don't explicitly insert turner_user_id here. It acts as an authorization check parameter.
    INSERT INTO public.pile_turns (pile_id, turn_timestamp, temperature_at_turn, stage_at_turn)
    VALUES (target_pile_id, current_turn_timestamp, temperature_reading, pile_record.current_stage)
    RETURNING * INTO new_turn_record;

    -- 3. Update the corresponding pile record in the piles table.
    -- Check if the turn occurred during the 'Thermophilic' stage to increment the counter.
    IF pile_record.current_stage = 'Thermophilic' THEN
        increment_thermophilic_count := TRUE;
    END IF;

    -- Perform the update on the piles table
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
    ) INTO updated_pile_fields; -- Capture specific updated fields for the response

    -- 4. Return the result containing the new turn record and updated pile fields.
    RETURN json_build_object(
        'new_turn', row_to_json(new_turn_record),
        'updated_pile_fields', updated_pile_fields
    );

EXCEPTION
    -- Catch any exceptions (like the ones raised above or others)
    -- and re-raise them so the calling backend code receives the error.
    WHEN OTHERS THEN
        RAISE NOTICE 'Error in log_pile_turn_and_update_pile: %', SQLERRM;
        RAISE; -- Re-raise the current exception
END;
$$; 