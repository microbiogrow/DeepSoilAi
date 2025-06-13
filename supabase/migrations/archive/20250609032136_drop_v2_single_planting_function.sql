DROP FUNCTION IF EXISTS public.create_single_planting_with_set_logic(
    p_plant_set_id uuid,
    p_plant_species_id uuid,
    p_date_planted timestamp with time zone,
    p_initial_status text,
    p_notes text,
    p_plant_role text
);
