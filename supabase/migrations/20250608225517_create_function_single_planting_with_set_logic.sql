CREATE OR REPLACE FUNCTION create_single_planting_with_set_logic(
    p_user_id UUID,
    p_plant_species_id UUID,
    p_crop_name TEXT,
    p_date_planted TIMESTAMPTZ,
    p_source TEXT DEFAULT NULL,
    p_initial_status TEXT DEFAULT NULL, -- Maps to 'status' column in plantings
    p_notes TEXT DEFAULT NULL,
    p_assign_to_set_id UUID DEFAULT NULL,
    p_create_new_set_for_instance BOOLEAN DEFAULT FALSE,
    p_new_set_name TEXT DEFAULT NULL,
    p_garden_bed_id_for_standalone_or_new_set UUID DEFAULT NULL,
    p_variety TEXT DEFAULT NULL,
    p_quantity INT DEFAULT 1,
    p_quantity_unit TEXT DEFAULT NULL,
    p_expected_harvest_date TIMESTAMPTZ DEFAULT NULL
    -- Add other parameters from basePlantingSchema as needed, with defaults
    -- For example:
    -- p_biology_observations JSONB DEFAULT NULL,
    -- p_actual_harvest_date TIMESTAMPTZ DEFAULT NULL,
    -- p_harvest_yield NUMERIC DEFAULT NULL,
    -- p_harvest_unit TEXT DEFAULT NULL,
    -- p_plant_role TEXT DEFAULT NULL,
    -- etc.
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER -- Important for RLS to work correctly if function modifies data
AS $function_body$ -- Start of named dollar-quoted string
DECLARE
    v_final_plant_set_id UUID := NULL;
    v_final_garden_bed_id_for_instance UUID := NULL;
    v_created_instance plantings%ROWTYPE;
    v_associated_set plant_sets%ROWTYPE;
    v_newly_created_set_id UUID := NULL;
    v_facility_id_for_new_set UUID := NULL;
BEGIN
    -- Determine plant_set_id and garden_bed_id for the new planting
    IF p_create_new_set_for_instance THEN
        IF p_new_set_name IS NULL THEN
            RAISE EXCEPTION 'New set name cannot be null when creating a new set.';
        END IF;

        -- If a garden_bed_id is provided for the new set, find its facility_id (for RLS consistency if set has a bed)
        IF p_garden_bed_id_for_standalone_or_new_set IS NOT NULL THEN
            SELECT gb.facility_id INTO v_facility_id_for_new_set
            FROM garden_beds gb
            WHERE gb.id = p_garden_bed_id_for_standalone_or_new_set AND gb.user_id = p_user_id;
            -- If bed not found or doesn't belong to user, facility_id remains NULL.
            -- The insert into plant_sets will use this, and the populate_hierarchy trigger on plant_sets
            -- will also attempt to set facility_id if bed_id is present.
        END IF;

        INSERT INTO plant_sets (user_id, name, bed_id, facility_id, description)
        VALUES (p_user_id, p_new_set_name, p_garden_bed_id_for_standalone_or_new_set, v_facility_id_for_new_set, p_notes) -- Using planting notes as set desc for now
        RETURNING id INTO v_newly_created_set_id;

        v_final_plant_set_id := v_newly_created_set_id;
        v_final_garden_bed_id_for_instance := NULL; -- Planting is in a set, so direct garden_bed_id is NULL
    ELSIF p_assign_to_set_id IS NOT NULL THEN
        SELECT * INTO v_associated_set FROM plant_sets WHERE id = p_assign_to_set_id AND user_id = p_user_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Assigned PlantSetID % not found or access denied.', p_assign_to_set_id;
        END IF;
        v_final_plant_set_id := p_assign_to_set_id;
        v_final_garden_bed_id_for_instance := NULL; -- Planting is in a set
    ELSE
        -- Standalone planting
        v_final_plant_set_id := NULL;
        v_final_garden_bed_id_for_instance := p_garden_bed_id_for_standalone_or_new_set; -- May be NULL if unassigned to bed too
    END IF;

    -- Insert the planting instance
    -- Ensure all relevant fields from basePlantingSchema (and thus plantingInstanceSchema) are included here
    INSERT INTO plantings (
        user_id, plant_species_id, crop_name, date_planted, source, status, notes,
        plant_set_id, garden_bed_id,
        variety, quantity, quantity_unit, expected_harvest_date
        -- Include other fields here that are part of your 'plantings' table and Zod schemas:
        -- biology_observations, actual_harvest_date, harvest_yield, harvest_unit,
        -- plant_role, etc.
    )
    VALUES (
        p_user_id, p_plant_species_id, p_crop_name, p_date_planted, p_source, p_initial_status, p_notes,
        v_final_plant_set_id, v_final_garden_bed_id_for_instance,
        p_variety, p_quantity, p_quantity_unit, p_expected_harvest_date
        -- Pass corresponding p_parameters here
    )
    RETURNING * INTO v_created_instance;

    -- Fetch the associated set details if a set was involved (either newly created or assigned)
    IF v_final_plant_set_id IS NOT NULL THEN
        IF v_newly_created_set_id IS NOT NULL THEN
             SELECT * INTO v_associated_set FROM plant_sets WHERE id = v_newly_created_set_id;
        ELSIF v_associated_set.id IS NULL AND p_assign_to_set_id IS NOT NULL THEN
             SELECT * INTO v_associated_set FROM plant_sets WHERE id = p_assign_to_set_id;
        END IF;
        -- If v_associated_set is still NULL here but a set was assigned, it means the earlier check failed (should not happen if logic is sound)
    ELSE
        v_associated_set := NULL; -- Explicitly nullify if no set involved
    END IF;

    RETURN jsonb_build_object(
        'created_instance', row_to_json(v_created_instance),
        'associated_set', CASE WHEN v_associated_set.id IS NOT NULL THEN row_to_json(v_associated_set) ELSE NULL END
    );
END;
$function_body$; -- End of named dollar-quoted string