CREATE OR REPLACE FUNCTION create_plantings_batch_with_set(
    p_user_id UUID,
    p_plant_species_id UUID,
    p_set_base_name TEXT, -- Name for the new PlantSet
    p_base_name TEXT,     -- Base name for individual plantings
    p_quantity INTEGER,
    p_date_planted TIMESTAMPTZ,
    p_source TEXT DEFAULT NULL,
    p_initial_status TEXT DEFAULT NULL, -- This parameter's value will go into plantings.status
    p_garden_bed_id_for_set UUID DEFAULT NULL, -- This is the 'bed_id' for the new PlantSet
    p_notes TEXT DEFAULT NULL, -- Common notes for instances and set description (will go to notes_sfw in plant_sets)
    p_plant_role TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $function_body$ -- Start of named dollar-quoted string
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
    -- This assumes plant_sets may have a facility_id column that can be populated.
    -- If plant_sets relies on a trigger for facility_id, this direct set might be overridden or redundant.
    IF p_garden_bed_id_for_set IS NOT NULL THEN
        SELECT gb.facility_id INTO v_facility_id_for_new_set
        FROM public.garden_beds gb
        WHERE gb.id = p_garden_bed_id_for_set AND gb.user_id = p_user_id;
    END IF;

    -- 1. Create the new PlantSet
    -- Using 'bed_id' and 'notes_sfw' as confirmed for plant_sets table.
    -- Assuming plant_sets table has a 'facility_id' column for v_facility_id_for_new_set.
    INSERT INTO public.plant_sets (user_id, name, bed_id, date_planted, notes_sfw, facility_id) 
    VALUES (
        p_user_id,
        p_set_base_name,
        p_garden_bed_id_for_set, -- This value goes into plant_sets.bed_id
        p_date_planted,
        p_notes,
        v_facility_id_for_new_set 
    )
    RETURNING id, user_id, name, bed_id, date_planted, notes_sfw, facility_id, created_at, updated_at 
    INTO created_set;

    new_set_id := created_set.id;

    -- 2. Create individual planting instances and associate them with the new set
    FOR i IN 1..p_quantity LOOP
        instance_name := p_base_name || ' #' || i;

        -- Using 'status' as the column name in plantings table for p_initial_status parameter.
        INSERT INTO public.plantings (
            user_id,
            plant_set_id,
            plant_species_id,
            crop_name,
            date_planted,
            source,
            status, -- 'status' is the column in plantings table
            notes,  -- Assuming 'notes' is the correct column in plantings for instance notes
            plant_role 
        )
        VALUES (
            p_user_id,
            new_set_id,
            p_plant_species_id,
            instance_name,
            p_date_planted,
            p_source,
            p_initial_status, -- Value for the 'plantings.status' column
            p_notes,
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
            'status', new_instance.status, -- Reflects the 'status' column from plantings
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
            'bed_id', created_set.bed_id, -- Corrected to bed_id for plant_sets
            'date_planted', created_set.date_planted,
            'notes_sfw', created_set.notes_sfw, -- Corrected to notes_sfw for plant_sets
            'facility_id', created_set.facility_id,
            'created_at', created_set.created_at,
            'updated_at', created_set.updated_at
        ),
        'created_instances', created_instances
    );
END;
$function_body$; -- End of named dollar-quoted string