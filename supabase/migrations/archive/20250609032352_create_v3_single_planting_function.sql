CREATE OR REPLACE FUNCTION public.create_single_planting_with_set_logic(
    p_plant_set_id uuid,
    p_plant_species_id uuid,
    p_crop_name TEXT,
    p_date_planted timestamp with time zone,
    p_initial_status text,
    p_notes text,
    p_plant_role text,
    p_source TEXT
)
RETURNS SETOF public.plantings
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
    v_garden_bed_id UUID;
    v_facility_id UUID;
    v_user_id UUID;
    new_planting_id UUID;
BEGIN
    -- Get garden_bed_id and user_id from the plant_set
    SELECT ps.garden_bed_id, ps.user_id
    INTO v_garden_bed_id, v_user_id
    FROM public.plant_sets ps
    WHERE ps.id = p_plant_set_id;

    IF NOT FOUND THEN RAISE EXCEPTION 'Plant set with ID % not found.', p_plant_set_id; END IF;
    IF v_garden_bed_id IS NULL THEN RAISE EXCEPTION 'Plant set ID % does not have a garden_bed_id.', p_plant_set_id; END IF;
    IF v_user_id IS NULL THEN RAISE EXCEPTION 'Plant set ID % does not have a user_id.', p_plant_set_id; END IF;

    -- Get facility_id from the garden_bed
    SELECT gb.facility_id INTO v_facility_id FROM public.garden_beds gb WHERE gb.id = v_garden_bed_id;

    INSERT INTO public.plantings (
        plant_set_id,
        plant_species_id,
        crop_name,
        date_planted,
        status,
        notes,
        plant_role,
        source,
        garden_bed_id,
        facility_id,
        user_id
    )
    VALUES (
        p_plant_set_id,
        p_plant_species_id,
        p_crop_name,
        p_date_planted,
        p_initial_status,
        p_notes,
        p_plant_role,
        p_source,
        v_garden_bed_id,
        v_facility_id,
        v_user_id
    )
    RETURNING public.plantings.id INTO new_planting_id;

    RETURN QUERY SELECT * FROM public.plantings WHERE public.plantings.id = new_planting_id;
EXCEPTION
    WHEN OTHERS THEN
        RAISE WARNING 'Error in create_single_planting_with_set_logic for plant_set_id %: %', p_plant_set_id, SQLERRM;
        RAISE;
END;
$function$;

-- Comments explaining the function's purpose, parameters, and return value.
-- Purpose: Creates a single planting record associated with a plant_set,
-- deriving hierarchical foreign keys (garden_bed_id, facility_id) and user_id.
-- This V3 version includes crop_name and source parameters.
-- Parameters:
--   p_plant_set_id: The UUID of the plant_set this planting belongs to.
--   p_plant_species_id: The UUID of the plant_species for this planting.
--   p_crop_name: The specific name for this crop instance (e.g., "Brandywine Tomato #1").
--   p_date_planted: The timestamp when the planting occurred.
--   p_initial_status: The initial status of the planting (maps to 'status' column).
--   p_notes: Any notes associated with this planting.
--   p_plant_role: The role of this plant in the set (e.g., 'main_crop', 'companion').
--   p_source: The source of the plant/seed (e.g., "Johnny''s Seeds", "Local Nursery").
-- Returns: A SETOF planting rows, containing the newly created planting.
-- Throws: Exceptions if the plant_set is not found, or lacks essential IDs.
