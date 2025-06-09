CREATE OR REPLACE FUNCTION create_plantings_batch_with_set(
    p_plant_set_id UUID,
    p_plantings_data JSONB
)
RETURNS SETOF public.plantings -- Returns a set of the newly created planting records
LANGUAGE plpgsql
SECURITY DEFINER -- Executes with the permissions of the function owner
AS $function_body$
DECLARE
    v_garden_bed_id UUID;
    v_facility_id UUID;
    v_user_id UUID;
    planting_item JSONB;         -- To hold each item from the p_plantings_data array
    new_planting_id UUID;        -- To hold the ID of each newly inserted planting
    created_planting_ids UUID[] := ARRAY[]::UUID[]; -- Array to store IDs of all created plantings
BEGIN
    -- Step 1: Retrieve garden_bed_id and user_id from the parent plant_set.
    -- These are considered essential for creating any plantings.
    -- We use public.plant_sets to explicitly specify the schema.
    SELECT ps.garden_bed_id, ps.user_id
    INTO v_garden_bed_id, v_user_id
    FROM public.plant_sets ps
    WHERE ps.id = p_plant_set_id;

    -- Error handling: If the plant_set is not found, we cannot proceed.
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent plant_set with ID % not found.', p_plant_set_id;
    END IF;

    -- Error handling: If garden_bed_id is NULL on the plant_set, it's a data integrity issue.
    IF v_garden_bed_id IS NULL THEN
        RAISE EXCEPTION 'Parent plant_set with ID % does not have a garden_bed_id.', p_plant_set_id;
    END IF;

    -- Error handling: If user_id is NULL on the plant_set, it's a data integrity issue.
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Parent plant_set with ID % does not have a user_id.', p_plant_set_id;
    END IF;

    -- Step 2: Retrieve facility_id from the garden_bed.
    -- facility_id is nullable on garden_beds and plantings, so if it's NULL here,
    -- the planting's facility_id will also be NULL.
    -- We use public.garden_beds to explicitly specify the schema.
    SELECT gb.facility_id
    INTO v_facility_id
    FROM public.garden_beds gb
    WHERE gb.id = v_garden_bed_id;
    -- No explicit "NOT FOUND" check here for garden_bed, as a valid v_garden_bed_id 
    -- (enforced by FK from plant_sets) should always find a garden_bed.
    -- If v_garden_bed_id was somehow invalid, the query would return NULL for v_facility_id.

    -- Step 3: Iterate over each planting definition provided in the JSONB array.
    FOR planting_item IN SELECT * FROM jsonb_array_elements(p_plantings_data)
    LOOP
        -- Step 3a: Insert the new planting record into public.plantings.
        -- Data is sourced from the current planting_item in the loop,
        -- and the derived v_garden_bed_id, v_facility_id, and v_user_id.
        INSERT INTO public.plantings (
            plant_set_id,       -- From the function parameter
            plant_species_id,   -- From JSON item
            date_planted,       -- From JSON item
            status,             -- From JSON item (as 'initial_status')
            notes,              -- From JSON item
            plant_role,         -- From JSON item
            garden_bed_id,      -- Derived from plant_set
            facility_id,        -- Derived from garden_bed
            user_id             -- Derived from plant_set
        )
        VALUES (
            p_plant_set_id,
            (planting_item->>'plant_species_id')::UUID, -- Ensure correct casting
            (planting_item->>'date_planted')::TIMESTAMPTZ, -- Ensure correct casting
            planting_item->>'initial_status',
            planting_item->>'notes',
            planting_item->>'plant_role',
            v_garden_bed_id,
            v_facility_id,
            v_user_id
        )
        RETURNING public.plantings.id INTO new_planting_id; -- Get the ID of the newly created planting

        -- Step 3b: Add the new planting's ID to our collection.
        created_planting_ids := array_append(created_planting_ids, new_planting_id);
    END LOOP;

    -- Step 4: Return all newly created planting records.
    -- This provides the caller with the full details of what was inserted.
    RETURN QUERY
        SELECT *
        FROM public.plantings p
        WHERE p.id = ANY(created_planting_ids);

EXCEPTION
    -- Generic error handling: Logs a warning and re-raises the exception.
    -- This ensures the transaction is rolled back on any error during the process.
    WHEN OTHERS THEN
        RAISE WARNING 'Error in create_plantings_batch_with_set for plant_set_id %: %', p_plant_set_id, SQLERRM;
        RAISE; -- Re-raise the caught exception
END;
$function_body$;

-- Comments explaining the function:
-- Purpose: Creates multiple planting records in a batch associated with a single plant_set.
-- It derives hierarchical foreign keys (garden_bed_id, facility_id) and user_id from the parent plant_set.
-- Parameters:
--   p_plant_set_id: UUID - The ID of the plant_set to which these new plantings will belong.
--   p_plantings_data: JSONB - A JSON array of objects. Each object must contain:
--     - "plant_species_id": UUID (text representation)
--     - "date_planted": TIMESTAMPTZ (text representation, ISO 8601 format recommended)
--     - "initial_status": TEXT (e.g., 'active', 'planned')
--     - "notes": TEXT (optional, can be null or an empty string)
--     - "plant_role": TEXT (e.g., 'main_crop', 'companion')
-- Returns: SETOF public.plantings - A set of rows representing the newly created planting records.
-- Throws: Exceptions if:
--   - The parent plant_set (p_plant_set_id) is not found.
--   - The parent plant_set lacks a 'garden_bed_id'.
--   - The parent plant_set lacks a 'user_id'.
--   - Any error occurs during JSON processing or database insertion (e.g., invalid UUID format, data type mismatch).

-- Example of how to grant execute permission if needed, assuming a role like 'authenticated_user'.
-- Make sure the role has necessary SELECT on plant_sets, garden_beds and INSERT on plantings,
-- or rely on SECURITY DEFINER if the definer has these permissions.
-- GRANT EXECUTE ON FUNCTION create_plantings_batch_with_set(UUID, JSONB) TO authenticated_user;
