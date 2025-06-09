DROP FUNCTION IF EXISTS public.create_plantings_batch_with_set(
    p_user_id uuid,
    p_plant_species_id uuid,
    p_set_base_name text,
    p_base_name text,
    p_quantity integer,
    p_date_planted timestamp with time zone,
    p_source text,
    p_initial_status text,
    p_garden_bed_id_for_set uuid,
    p_notes text,
    p_plant_role text
);

DROP FUNCTION IF EXISTS public.create_single_planting_with_set_logic(
    p_user_id uuid,
    p_plant_species_id uuid,
    p_crop_name text,
    p_date_planted timestamp with time zone,
    p_source text,
    p_initial_status text,
    p_notes text,
    p_assign_to_set_id uuid,
    p_create_new_set_for_instance boolean,
    p_new_set_name text,
    p_garden_bed_id_for_standalone_or_new_set uuid,
    p_variety text,
    p_quantity integer,
    p_quantity_unit text,
    p_expected_harvest_date timestamp with time zone
);
