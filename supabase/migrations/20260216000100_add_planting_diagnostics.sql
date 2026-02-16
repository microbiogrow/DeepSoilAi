-- Migration: Enhance diagnostic logging for planting functions
-- Path: supabase/migrations/20260216000100_add_planting_diagnostics.sql
-- Description: Adds richer diagnostic logging to planting creation functions to
-- help debug failures in single and batch planting creation, including context
-- about user, bed, facility, and exception details.

-- ============================================================================
-- 1. UPDATE SINGLE PLANTING FUNCTION DIAGNOSTICS
-- ============================================================================

CREATE OR REPLACE FUNCTION "public"."create_single_planting_with_set_logic"(
    "p_plant_set_id" "uuid", 
    "p_plant_species_id" "uuid", 
    "p_crop_name" "text", 
    "p_date_planted" timestamp with time zone, 
    "p_initial_status" "text", 
    "p_notes" "text", 
    "p_plant_role" "text", 
    "p_source" "text"
) RETURNS SETOF "public"."plantings"
LANGUAGE "plpgsql" SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_garden_bed_id UUID; -- Effective bed_id (direct or via system)
    v_facility_id UUID;   -- Effective facility_id (direct, via bed, or via system)
    new_planting_id UUID;
    v_sqlstate text;
    v_context text;
BEGIN
    -- High-level entry log for diagnostics
    RAISE INFO 'create_single_planting_with_set_logic: called with plant_set_id=%, plant_species_id=%, date_planted=%, initial_status=%, plant_role=%, source=%',
        p_plant_set_id, p_plant_species_id, p_date_planted, p_initial_status, p_plant_role, p_source;

    -- Step 1: Get user_id from the parent plant_set
    SELECT ps.user_id
    INTO v_user_id
    FROM public.plant_sets ps
    WHERE ps.id = p_plant_set_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent plant_set with ID % not found.', p_plant_set_id;
    END IF;

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'User ID is NULL on parent plant_set %.', p_plant_set_id;
    END IF;

    -- Step 2: Get effective bed_id and facility_id using helper functions
    SELECT 
        public.get_plant_set_bed_id(p_plant_set_id),
        public.get_plant_set_facility_id(p_plant_set_id)
    INTO v_garden_bed_id, v_facility_id;

    -- Validate that we can resolve a bed_id (required for plantings)
    IF v_garden_bed_id IS NULL THEN
        RAISE EXCEPTION 'Cannot resolve bed_id for plant_set %. Plant set must have either bed_id or system_id.', p_plant_set_id;
    END IF;

    -- Log resolved hierarchy context for diagnostics
    RAISE INFO 'create_single_planting_with_set_logic: resolved context for plant_set_id=% -> user_id=%, bed_id=%, facility_id=%',
        p_plant_set_id, v_user_id, v_garden_bed_id, v_facility_id;

    -- Step 3: Insert the new planting record
    INSERT INTO public.plantings (
        user_id,
        plant_set_id,
        plant_species_id,
        crop_name,
        date_planted,
        status,
        notes,
        plant_role,
        source,
        garden_bed_id,
        facility_id
    )
    VALUES (
        v_user_id,
        p_plant_set_id,
        p_plant_species_id,
        p_crop_name,
        p_date_planted,
        p_initial_status,
        p_notes,
        p_plant_role::public.plant_role_type,
        p_source,
        v_garden_bed_id,
        v_facility_id
    )
    RETURNING id INTO new_planting_id;

    -- Step 4: Return the newly created planting record
    RETURN QUERY SELECT * FROM public.plantings WHERE id = new_planting_id;

EXCEPTION
    WHEN OTHERS THEN
        -- Capture detailed exception diagnostics
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE,
                                 v_context  = PG_EXCEPTION_CONTEXT;

        RAISE INFO 'Error in create_single_planting_with_set_logic: sqlstate=%, message=%, plant_set_id=%, user_id=%, bed_id=%, facility_id=%',
            v_sqlstate, SQLERRM, p_plant_set_id, v_user_id, v_garden_bed_id, v_facility_id;
        RAISE INFO 'create_single_planting_with_set_logic: exception context: %', v_context;
        RAISE;
END;
$$;

COMMENT ON FUNCTION public.create_single_planting_with_set_logic(uuid, uuid, text, timestamp with time zone, text, text, text, text)
  IS 'Creates a single planting associated with a plant set. Includes detailed diagnostics for user, bed, facility, and exception context.';

-- ============================================================================
-- 2. UPDATE BATCH PLANTING FUNCTION DIAGNOSTICS
-- ============================================================================

CREATE OR REPLACE FUNCTION "public"."create_plantings_batch_with_set"(
    "p_plant_set_id" "uuid", 
    "p_plantings_data" "jsonb"
) RETURNS SETOF "public"."plantings"
LANGUAGE "plpgsql" SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_garden_bed_id UUID; -- Effective bed_id (direct or via system)
    v_facility_id UUID;   -- Effective facility_id (direct, via bed, or via system)
    planting_item JSONB;         -- Each item from the p_plantings_data array
    new_planting_id UUID;        -- ID of each newly inserted planting
    created_planting_ids UUID[] := ARRAY[]::UUID[]; -- IDs of all created plantings
    v_items_count integer;
    v_sqlstate text;
    v_context text;
BEGIN
    v_items_count := COALESCE(jsonb_array_length(p_plantings_data), 0);

    -- High-level entry log for diagnostics
    RAISE INFO 'create_plantings_batch_with_set: called with plant_set_id=%, items_count=%',
        p_plant_set_id, v_items_count;

    -- Step 1: Get user_id from the parent plant_set
    SELECT ps.user_id
    INTO v_user_id
    FROM public.plant_sets ps
    WHERE ps.id = p_plant_set_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent plant_set with ID % not found.', p_plant_set_id;
    END IF;

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'User ID is NULL on parent plant_set %.', p_plant_set_id;
    END IF;

    -- Step 2: Get effective bed_id and facility_id using helper functions
    SELECT 
        public.get_plant_set_bed_id(p_plant_set_id),
        public.get_plant_set_facility_id(p_plant_set_id)
    INTO v_garden_bed_id, v_facility_id;

    -- Validate that we can resolve a bed_id (required for plantings)
    IF v_garden_bed_id IS NULL THEN
        RAISE EXCEPTION 'Cannot resolve bed_id for plant_set %. Plant set must have either bed_id or system_id.', p_plant_set_id;
    END IF;

    -- Log resolved hierarchy context for diagnostics
    RAISE INFO 'create_plantings_batch_with_set: resolved context for plant_set_id=% -> user_id=%, bed_id=%, facility_id=%',
        p_plant_set_id, v_user_id, v_garden_bed_id, v_facility_id;

    -- Step 3: Iterate over each planting definition in the JSONB array
    FOR planting_item IN SELECT * FROM jsonb_array_elements(p_plantings_data)
    LOOP
        INSERT INTO public.plantings (
            user_id,
            plant_set_id,
            plant_species_id,
            crop_name,
            date_planted,
            status,
            notes,
            plant_role,
            source,
            garden_bed_id,
            facility_id
        )
        VALUES (
            v_user_id,
            p_plant_set_id,
            (planting_item ->> 'plant_species_id')::uuid,
            planting_item ->> 'crop_name',
            (planting_item ->> 'date_planted')::timestamp with time zone,
            planting_item ->> 'initial_status',
            planting_item ->> 'notes',
            (planting_item ->> 'plant_role')::public.plant_role_type,
            planting_item ->> 'source',
            v_garden_bed_id,
            v_facility_id
        )
        RETURNING id INTO new_planting_id;

        created_planting_ids := array_append(created_planting_ids, new_planting_id);
    END LOOP;

    -- Step 4: Return all newly created planting records
    RETURN QUERY SELECT * FROM public.plantings WHERE id = ANY(created_planting_ids);

EXCEPTION
    WHEN OTHERS THEN
        -- Capture detailed exception diagnostics
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE,
                                 v_context  = PG_EXCEPTION_CONTEXT;

        RAISE INFO 'Error in create_plantings_batch_with_set: sqlstate=%, message=%, plant_set_id=%, user_id=%, bed_id=%, facility_id=%',
            v_sqlstate, SQLERRM, p_plant_set_id, v_user_id, v_garden_bed_id, v_facility_id;
        RAISE INFO 'create_plantings_batch_with_set: items_count=%, last_planting_item=%', v_items_count, planting_item;
        RAISE INFO 'create_plantings_batch_with_set: exception context: %', v_context;
        RAISE;
END;
$$;

COMMENT ON FUNCTION public.create_plantings_batch_with_set(uuid, jsonb)
  IS 'Creates multiple plantings in batch associated with a plant set. Includes detailed diagnostics for user, bed, facility, items_count, and exception context.';
