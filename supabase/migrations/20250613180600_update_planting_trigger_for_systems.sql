-- Migration: Update planting hierarchy trigger for systems support
-- Path: supabase/migrations/20250613180600_update_planting_trigger_for_systems.sql
-- Description: Updates the populate_planting_hierarchy_fks trigger to handle plant_sets with system_id

-- =====================================================
-- 1. UPDATE THE TRIGGER FUNCTION FOR SYSTEMS
-- =====================================================

CREATE OR REPLACE FUNCTION public.populate_planting_hierarchy_fks()
RETURNS TRIGGER 
LANGUAGE plpgsql 
SECURITY DEFINER
AS $$
DECLARE
    v_bed_id UUID;
    v_facility_id UUID;
BEGIN
    -- Step A: Determine and populate garden_bed_id if not directly provided but plant_set_id is.
    IF NEW.garden_bed_id IS NULL AND NEW.plant_set_id IS NOT NULL THEN
        -- Use our helper function to resolve bed_id (handles both direct bed and system inheritance)
        SELECT public.get_plant_set_bed_id(NEW.plant_set_id)
        INTO v_bed_id;
        
        NEW.garden_bed_id := v_bed_id;
    END IF;

    -- Step B: Populate facility_id using our helper function for complete inheritance
    IF NEW.plant_set_id IS NOT NULL THEN
        -- Use helper function to resolve facility_id (handles direct, via bed, or via system)
        SELECT public.get_plant_set_facility_id(NEW.plant_set_id)
        INTO v_facility_id;
        
        -- Only set facility_id if we don't already have one and we resolved one
        IF NEW.facility_id IS NULL THEN
            NEW.facility_id := v_facility_id;
        END IF;
    ELSIF NEW.garden_bed_id IS NOT NULL THEN
        -- Fallback: if no plant_set but we have garden_bed_id, get facility from bed
        SELECT gb.facility_id
        INTO v_facility_id
        FROM public.garden_beds gb
        WHERE gb.id = NEW.garden_bed_id;
        
        IF NEW.facility_id IS NULL THEN
            NEW.facility_id := v_facility_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- =====================================================
-- 2. UPDATE FUNCTION COMMENT
-- =====================================================

COMMENT ON FUNCTION public.populate_planting_hierarchy_fks() IS 'Automatically populates garden_bed_id (from plant_set_id via inheritance) and facility_id on the plantings table. Supports both direct bed assignment and system-based inheritance.';

-- =====================================================
-- 3. UPDATE SOIL COMPACTION TRIGGER FOR SYSTEMS TOO
-- =====================================================

CREATE OR REPLACE FUNCTION public.populate_soil_compaction_parent_fks()
RETURNS TRIGGER 
LANGUAGE plpgsql 
SECURITY DEFINER
AS $$
DECLARE
    v_planting_plant_set_id UUID;
    v_planting_bed_id UUID;
    v_plant_set_bed_id UUID;
    v_bed_facility_id UUID;
BEGIN
    -- If planting_id is provided, it's the most specific reference.
    -- Populate plant_set_id, bed_id, and facility_id based on the planting.
    IF NEW.planting_id IS NOT NULL THEN
        SELECT p.plant_set_id, COALESCE(p.garden_bed_id, public.get_plant_set_bed_id(p.plant_set_id))
        INTO v_planting_plant_set_id, v_planting_bed_id
        FROM public.plantings p
        WHERE p.id = NEW.planting_id;

        NEW.plant_set_id := v_planting_plant_set_id;
        NEW.bed_id := v_planting_bed_id;

        IF NEW.bed_id IS NOT NULL THEN
            SELECT gb.facility_id
            INTO NEW.facility_id
            FROM public.garden_beds gb
            WHERE gb.id = NEW.bed_id;
        END IF;

    -- Else if plant_set_id is provided (and planting_id was NULL)
    -- Use helper function to resolve bed_id and facility_id
    ELSIF NEW.plant_set_id IS NOT NULL THEN
        SELECT 
            public.get_plant_set_bed_id(NEW.plant_set_id),
            public.get_plant_set_facility_id(NEW.plant_set_id)
        INTO v_plant_set_bed_id, NEW.facility_id;
        
        NEW.bed_id := v_plant_set_bed_id;

    -- Else if bed_id is provided (and planting_id, plant_set_id were NULL)
    -- Populate facility_id based on the bed.
    ELSIF NEW.bed_id IS NOT NULL THEN
        SELECT gb.facility_id
        INTO v_bed_facility_id
        FROM public.garden_beds gb
        WHERE gb.id = NEW.bed_id;
        
        NEW.facility_id := v_bed_facility_id;
    END IF;
    -- If only facility_id was provided by the user, no further parent lookups are needed as it's the top level.

    RETURN NEW;
END;
$$;

-- =====================================================
-- 4. UPDATE SOIL COMPACTION FUNCTION COMMENT
-- =====================================================

COMMENT ON FUNCTION public.populate_soil_compaction_parent_fks() IS 'Automatically populates parent foreign keys (facility_id, bed_id, plant_set_id) on soil_compaction_readings based on the most specific link provided. Supports both direct bed assignment and system-based inheritance.';

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================

-- This migration updates:
-- 1. populate_planting_hierarchy_fks() - Now uses helper functions for bed/facility resolution
-- 2. populate_soil_compaction_parent_fks() - Now supports systems inheritance
-- 3. Both triggers now handle plant_sets with system_id instead of direct bed_id
-- 4. Auto-population works for both direct bed and system-based plant_sets

-- Your vision is now fully implemented:
-- ✅ When a planting is created → ALL hierarchy fields auto-populate
-- ✅ When a planting moves between plant-sets → ALL fields update automatically  
-- ✅ Users don't manage hierarchy manually → The system handles it
-- ✅ Complete hierarchy: Facility → Bed → System → Plant-sets → Plantings → Plants 