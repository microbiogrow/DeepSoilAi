CREATE OR REPLACE FUNCTION create_single_planting_with_set_logic(
    p_plant_set_id UUID,
    p_plant_species_id UUID,
    p_date_planted TIMESTAMPTZ,
    p_initial_status TEXT,
    p_notes TEXT,
    p_plant_role TEXT
)
RETURNS SETOF plantings
LANGUAGE plpgsql
SECURITY DEFINER
AS $function_body$
DECLARE
    v_garden_bed_id UUID;
    v_facility_id UUID;
    v_user_id UUID;
    new_planting_id UUID;
BEGIN
    -- Get garden_bed_id and user_id from the plant_set
    -- This assumes that plant_sets.garden_bed_id and plant_sets.user_id are NOT NULL
    -- or that appropriate handling is in place if they can be NULL.
    SELECT ps.garden_bed_id, ps.user_id 
    INTO v_garden_bed_id, v_user_id
    FROM public.plant_sets ps  -- Added schema qualification
    WHERE ps.id = p_plant_set_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Plant set with ID % not found.', p_plant_set_id;
    END IF;

    IF v_garden_bed_id IS NULL THEN
        RAISE EXCEPTION 'Plant set with ID % does not have a garden_bed_id.', p_plant_set_id;
    END IF;
    
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Plant set with ID % does not have a user_id.', p_plant_set_id;
    END IF;

    -- Get facility_id from the garden_bed
    -- This assumes that garden_beds.facility_id can be NULL, and plantings.facility_id will also be NULL.
    SELECT gb.facility_id
    INTO v_facility_id
    FROM public.garden_beds gb -- Added schema qualification
    WHERE gb.id = v_garden_bed_id;

    -- IF NOT FOUND for the garden_bed query implies v_garden_bed_id is invalid, which shouldn't happen if FKs are enforced.
    -- If garden_beds.facility_id is critical and must exist, an additional check for v_facility_id IS NULL could be added here.

    -- Insert the new planting
    INSERT INTO public.plantings ( -- Added schema qualification
        plant_set_id,
        plant_species_id,
        date_planted,
        status,
        notes,
        plant_role,
        garden_bed_id,
        facility_id,
        user_id 
    )
    VALUES (
        p_plant_set_id,
        p_plant_species_id,
        p_date_planted,
        p_initial_status,
        p_notes,
        p_plant_role,
        v_garden_bed_id,
        v_facility_id,
        v_user_id 
    )
    RETURNING public.plantings.id INTO new_planting_id; -- Added schema qualification for id

    -- Return the newly created planting record
    RETURN QUERY SELECT * FROM public.plantings WHERE public.plantings.id = new_planting_id; -- Added schema qualification

EXCEPTION
    WHEN OTHERS THEN
        -- Consider logging more details or specific error codes if needed
        RAISE WARNING 'Error in create_single_planting_with_set_logic for plant_set_id %: %', p_plant_set_id, SQLERRM;
        RAISE; -- Re-raise the caught exception to ensure the transaction rolls back
END;
$function_body$;

-- Example of how to grant execute permission if needed, assuming a role 'authenticated_user'
-- GRANT EXECUTE ON FUNCTION create_single_planting_with_set_logic(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT, TEXT) TO authenticated_user;

-- Add comments explaining the function's purpose, parameters, and return value.
-- Purpose: Creates a single planting record, deriving hierarchical foreign keys (garden_bed_id, facility_id) 
-- and user_id from the provided plant_set_id.
-- Parameters:
--   p_plant_set_id: The UUID of the plant_set this planting belongs to.
--   p_plant_species_id: The UUID of the plant_species for this planting.
--   p_date_planted: The timestamp when the planting occurred.
--   p_initial_status: The initial status of the planting (e.g., 'active', 'planned').
--   p_notes: Any notes associated with this planting.
--   p_plant_role: The role of this plant in the set (e.g., 'main_crop', 'companion').
-- Returns: A SETOF planting rows, containing the newly created planting.
-- Throws: Exceptions if the plant_set is not found, or lacks a garden_bed_id or user_id.
