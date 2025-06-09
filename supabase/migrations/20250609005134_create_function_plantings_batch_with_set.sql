-- SQL for create_plantings_batch_with_set function
-- Ensures idempotent creation/replacement and uses correct column names.

CREATE OR REPLACE FUNCTION create_plantings_batch_with_set(
    p_user_id UUID,
    p_plant_species_id UUID,
    p_set_base_name TEXT, -- Name for the new PlantSet
    p_base_name TEXT,     -- Base name for individual plantings
    p_quantity INTEGER,
    p_date_planted TIMESTAMPTZ,
    p_source TEXT DEFAULT NULL,
    p_initial_status TEXT DEFAULT NULL, -- Matches InitialPlantingStatusType, maps to 'status' in plantings
    p_garden_bed_id_for_set UUID DEFAULT NULL, -- GardenBed ID for the new PlantSet
    p_notes TEXT DEFAULT NULL, -- Common notes for instances and set description (will go to notes_sfw in plant_sets)
    p_plant_role TEXT DEFAULT NULL 
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $function_body$
DECLARE
    new_set_id UUID;
    created_set RECORD; 
    created_instances JSONB := '[]'::JSONB;
    new_instance RECORD; 
    i INTEGER;
    instance_name TEXT;
    v_facility_id_for_new_set UUID := NULL; 
BEGIN
    -- Determine facility_id if the new set is associated with a bed
    IF p_garden_bed_id_for_set IS NOT NULL THEN
        SELECT gb.facility_id INTO v_facility_id_for_new_set
        FROM public.garden_beds gb
        WHERE gb.id = p_garden_bed_id_for_set AND gb.user_id = p_user_id;
    END IF;

    -- 1. Create the new PlantSet
    INSERT INTO public.plant_sets (user_id, name, bed_id, date_planted, notes_sfw, facility_id) -- Using notes_sfw, added facility_id
    VALUES (
        p_user_id,
        p_set_base_name,
        p_garden_bed_id_for_set,
        p_date_planted, 
        p_notes,        
        v_facility_id_for_new_set 
    )
    RETURNING id, user_id, name, bed_id, date_planted, notes_sfw, facility_id, created_at, updated_at -- Ensure these match plant_sets columns
    INTO created_set;

    new_set_id := created_set.id;

    -- 2. Create individual planting instances and associate them with the new set
    FOR i IN 1..p_quantity LOOP
        instance_name := p_base_name || ' #' || i;

        INSERT INTO public.plantings (
            user_id,
            plant_set_id,
            plant_species_id,
            crop_name,
            date_planted,
            source,
            status, 
            notes, -- Assuming plantings.notes is the correct column for instance notes
            plant_role 
            -- garden_bed_id is implicitly NULL here as the instance is tied to the set.
            -- The trigger on plantings (populate_planting_hierarchy_fks) will derive garden_bed_id and facility_id.
        )
        VALUES (
            p_user_id,
            new_set_id,
            p_plant_species_id,
            instance_name,
            p_date_planted,
            p_source,
            p_initial_status, 
            p_notes, -- Using common notes for each instance
            p_plant_role 
        )
        RETURNING id, user_id, plant_set_id, plant_species_id, crop_name, date_planted, source, status, garden_bed_id, facility_id, notes, plant_role, created_at, updated_at
        INTO new_instance;

        created_instances := created_instances || jsonb_build_object(
            'id', new_instance.id,
            'user_id', new_instance.user_id,
            'plant_set_id', new_instance.plant_set_id,
            'plant_species_id', new_instance.plant_species_id,
            'crop_name', new_instance.crop_name,
            'date_planted', new_instance.date_planted,
            'source', new_instance.source,
            'status', new_instance.status, 
            'garden_bed_id', new_instance.garden_bed_id,
            'facility_id', new_instance.facility_id,
            'notes', new_instance.notes,
            'plant_role', new_instance.plant_role,
            'created_at', new_instance.created_at,
            'updated_at', new_instance.updated_at
        );
    END LOOP;

    -- 3. Return the created set and all created instances
    RETURN jsonb_build_object(
        'created_set', jsonb_build_object(
            'id', created_set.id,
            'user_id', created_set.user_id,
            'name', created_set.name,
            'bed_id', created_set.bed_id, -- Corrected from garden_bed_id based on typical plant_sets schema
            'date_planted', created_set.date_planted,
            'notes_sfw', created_set.notes_sfw, -- Using notes_sfw
            'facility_id', created_set.facility_id, -- Added facility_id
            'created_at', created_set.created_at,
            'updated_at', created_set.updated_at
        ),
        'created_instances', created_instances
    );
END;
$function_body$;