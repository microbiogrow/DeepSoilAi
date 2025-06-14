-- Migration: Update planting functions for systems support
-- Path: supabase/migrations/20250613180500_update_planting_functions_for_systems.sql
-- Description: Updates existing planting functions to handle plant_sets with system_id instead of direct bed_id

-- =====================================================
-- 1. UPDATE SINGLE PLANTING FUNCTION
-- =====================================================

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
    v_garden_bed_id UUID; -- To store the effective bed_id (direct or via system)
    v_facility_id UUID;   -- To store the effective facility_id (direct, via bed, or via system)
    new_planting_id UUID;
BEGIN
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
    -- These functions handle inheritance: direct bed, or via system's bed
    SELECT 
        public.get_plant_set_bed_id(p_plant_set_id),
        public.get_plant_set_facility_id(p_plant_set_id)
    INTO v_garden_bed_id, v_facility_id;

    -- Validate that we can resolve a bed_id (required for plantings)
    IF v_garden_bed_id IS NULL THEN
        RAISE EXCEPTION 'Cannot resolve bed_id for plant_set %. Plant set must have either bed_id or system_id.', p_plant_set_id;
    END IF;

    -- Step 3: Insert the new planting record
    INSERT INTO public.plantings (
        user_id,
        plant_set_id,
        plant_species_id,
        crop_name,
        date_planted,
        status,            -- Maps from p_initial_status
        notes,
        plant_role,        -- Cast p_plant_role to the enum type
        source,
        garden_bed_id,     -- This is the resolved bed_id (direct or via system)
        facility_id        -- This is the resolved facility_id (direct, via bed, or via system)
    )
    VALUES (
        v_user_id,
        p_plant_set_id,
        p_plant_species_id,
        p_crop_name,
        p_date_planted,
        p_initial_status,
        p_notes,
        p_plant_role::public.plant_role_type, -- Cast to the verified enum type
        p_source,
        v_garden_bed_id,   -- Use the resolved bed_id
        v_facility_id      -- Use the resolved facility_id
    )
    RETURNING id INTO new_planting_id;

    -- Step 4: Return the newly created planting record
    RETURN QUERY SELECT * FROM public.plantings WHERE id = new_planting_id;

EXCEPTION
    WHEN OTHERS THEN
        RAISE INFO 'Error in create_single_planting_with_set_logic: %', SQLERRM;
        RAISE;
END;
$$;

-- =====================================================
-- 2. UPDATE BATCH PLANTING FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION "public"."create_plantings_batch_with_set"(
    "p_plant_set_id" "uuid", 
    "p_plantings_data" "jsonb"
) RETURNS SETOF "public"."plantings"
LANGUAGE "plpgsql" SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_garden_bed_id UUID; -- To store the effective bed_id (direct or via system)
    v_facility_id UUID;   -- To store the effective facility_id (direct, via bed, or via system)
    planting_item JSONB;         -- To hold each item from the p_plantings_data array
    new_planting_id UUID;        -- To hold the ID of each newly inserted planting
    created_planting_ids UUID[] := ARRAY[]::UUID[]; -- Array to store IDs of all created plantings
BEGIN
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
    -- These functions handle inheritance: direct bed, or via system's bed
    SELECT 
        public.get_plant_set_bed_id(p_plant_set_id),
        public.get_plant_set_facility_id(p_plant_set_id)
    INTO v_garden_bed_id, v_facility_id;

    -- Validate that we can resolve a bed_id (required for plantings)
    IF v_garden_bed_id IS NULL THEN
        RAISE EXCEPTION 'Cannot resolve bed_id for plant_set %. Plant set must have either bed_id or system_id.', p_plant_set_id;
    END IF;

    -- Step 3: Iterate over each planting definition in the JSONB array
    FOR planting_item IN SELECT * FROM jsonb_array_elements(p_plantings_data)
    LOOP
        INSERT INTO public.plantings (
            user_id,
            plant_set_id,
            plant_species_id, -- From JSON item, cast to UUID
            crop_name,        -- From JSON item
            date_planted,     -- From JSON item, cast to timestamptz
            status,           -- From JSON item (maps from initial_status)
            notes,            -- From JSON item
            plant_role,       -- From JSON item, cast to plant_role_type
            source,           -- From JSON item
            garden_bed_id,    -- This is the resolved bed_id (direct or via system)
            facility_id       -- This is the resolved facility_id (direct, via bed, or via system)
        )
        VALUES (
            v_user_id,
            p_plant_set_id,
            (planting_item ->> 'plant_species_id')::uuid,
            planting_item ->> 'crop_name',
            (planting_item ->> 'date_planted')::timestamp with time zone,
            planting_item ->> 'initial_status',
            planting_item ->> 'notes',
            (planting_item ->> 'plant_role')::public.plant_role_type, -- Cast to the verified enum type
            planting_item ->> 'source',
            v_garden_bed_id,  -- Use the resolved bed_id
            v_facility_id     -- Use the resolved facility_id
        )
        RETURNING id INTO new_planting_id;
        created_planting_ids := array_append(created_planting_ids, new_planting_id);
    END LOOP;

    -- Step 4: Return all newly created planting records
    RETURN QUERY SELECT * FROM public.plantings WHERE id = ANY(created_planting_ids);

EXCEPTION
    WHEN OTHERS THEN
        RAISE INFO 'Error in create_plantings_batch_with_set: %', SQLERRM;
        RAISE INFO 'Problematic JSON item might be: %', planting_item;
        RAISE;
END;
$$;

-- =====================================================
-- 3. ADD DOCUMENTATION COMMENTS
-- =====================================================

COMMENT ON FUNCTION public.create_single_planting_with_set_logic(uuid, uuid, text, timestamp with time zone, text, text, text, text) IS 'Creates a single planting associated with a plant set. Supports both direct bed assignment and system-based assignment with inheritance.';

COMMENT ON FUNCTION public.create_plantings_batch_with_set(uuid, jsonb) IS 'Creates multiple plantings in batch associated with a plant set. Supports both direct bed assignment and system-based assignment with inheritance.';

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================

-- This migration updates:
-- 1. create_single_planting_with_set_logic() - Now uses helper functions for bed/facility resolution
-- 2. create_plantings_batch_with_set() - Now uses helper functions for bed/facility resolution
-- 3. Both functions now support plant_sets with system_id instead of direct bed_id
-- 4. Inheritance is handled through get_plant_set_bed_id() and get_plant_set_facility_id()

-- Backward compatibility:
-- - Functions work exactly the same for plant_sets with direct bed_id
-- - Functions now also work for plant_sets with system_id
-- - No API changes - same function signatures 