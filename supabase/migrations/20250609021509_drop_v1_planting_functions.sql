DROP FUNCTION IF EXISTS create_single_planting_with_set_logic(p_plant_set_id UUID, p_plant_species_id UUID, p_date_planted TIMESTAMPTZ, p_initial_status TEXT, p_notes TEXT, p_plant_role TEXT);

DROP FUNCTION IF EXISTS create_plantings_batch_with_set(p_plant_set_id UUID, p_plantings_data JSONB);
