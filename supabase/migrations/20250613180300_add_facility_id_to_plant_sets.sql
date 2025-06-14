-- Migration: Add facility_id to plant_sets table
-- Path: supabase/migrations/20250613180300_add_facility_id_to_plant_sets.sql
-- Description: Adds facility_id column to plant_sets table for direct facility reference

-- =====================================================
-- 1. ADD FACILITY_ID COLUMN TO PLANT_SETS
-- =====================================================

-- Add facility_id column to plant_sets table
ALTER TABLE public.plant_sets 
ADD COLUMN facility_id UUID REFERENCES public.facilities(id) ON DELETE CASCADE;

-- Create index for performance on the new foreign key
CREATE INDEX idx_plant_sets_facility_id ON public.plant_sets(facility_id);

-- =====================================================
-- 2. UPDATE PLANT_SETS CONSTRAINTS
-- =====================================================

-- First, drop the existing location check constraint since we're adding facility_id
-- The previous constraint only allowed bed_id OR system_id, but now we need facility_id too
ALTER TABLE public.plant_sets 
DROP CONSTRAINT IF EXISTS plant_sets_location_check;

-- Add updated constraint to ensure plant_set has proper location hierarchy
-- A plant_set must have either bed_id OR system_id (but not both)
-- facility_id is nullable and will be inherited through the hierarchy
ALTER TABLE public.plant_sets 
ADD CONSTRAINT plant_sets_location_hierarchy_check 
CHECK (
    (bed_id IS NOT NULL AND system_id IS NULL) OR 
    (bed_id IS NULL AND system_id IS NOT NULL)
);

-- =====================================================
-- 3. UPDATE HELPER FUNCTIONS
-- =====================================================

-- Helper function to resolve effective facility_id through inheritance hierarchy
CREATE OR REPLACE FUNCTION public.get_plant_set_facility_id(p_plant_set_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_facility_id UUID;
BEGIN
    -- Get facility_id through inheritance hierarchy:
    -- 1. Direct facility_id if set (rare, mostly for overrides)
    -- 2. Via bed's facility_id if plant_set has bed_id
    -- 3. Via system's bed's facility_id if plant_set has system_id
    SELECT 
        COALESCE(
            ps.facility_id,           -- Direct facility (override)
            gb.facility_id,           -- Via direct bed
            sgb.facility_id           -- Via system's bed
        ) INTO v_facility_id
    FROM public.plant_sets ps
    LEFT JOIN public.garden_beds gb ON ps.bed_id = gb.id
    LEFT JOIN public.systems s ON ps.system_id = s.id
    LEFT JOIN public.garden_beds sgb ON s.garden_bed_id = sgb.id
    WHERE ps.id = p_plant_set_id;
    
    RETURN v_facility_id;
END;
$$;

-- Update the existing bed helper function to work with facility context
CREATE OR REPLACE FUNCTION public.get_plant_set_bed_id(p_plant_set_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_bed_id UUID;
BEGIN
    -- Get bed_id either directly from plant_set or via its system
    SELECT 
        COALESCE(ps.bed_id, s.garden_bed_id) INTO v_bed_id
    FROM public.plant_sets ps
    LEFT JOIN public.systems s ON ps.system_id = s.id
    WHERE ps.id = p_plant_set_id;
    
    RETURN v_bed_id;
END;
$$;

-- =====================================================
-- 4. UPDATE VALIDATION FUNCTIONS
-- =====================================================

-- Update the ownership validation function to support inheritance (facility_id is optional)
CREATE OR REPLACE FUNCTION public.validate_system_plant_set_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_system_user_id UUID;
    v_system_facility_id UUID;
    v_bed_facility_id UUID;
BEGIN
    -- If system_id is being set, validate ownership consistency
    IF NEW.system_id IS NOT NULL THEN
        SELECT user_id, gb.facility_id INTO v_system_user_id, v_system_facility_id
        FROM public.systems s
        JOIN public.garden_beds gb ON s.garden_bed_id = gb.id
        WHERE s.id = NEW.system_id;
        
        -- Ensure the system exists
        IF v_system_user_id IS NULL THEN
            RAISE EXCEPTION 'System with id % does not exist', NEW.system_id;
        END IF;
        
        -- Ensure the plant_set user_id matches the system user_id
        IF NEW.user_id != v_system_user_id THEN
            RAISE EXCEPTION 'Plant set user_id must match system user_id';
        END IF;
        
        -- Only validate facility_id if explicitly set (inheritance allows it to be null)
        IF NEW.facility_id IS NOT NULL AND NEW.facility_id != v_system_facility_id THEN
            RAISE EXCEPTION 'Plant set facility_id must match system''s bed facility_id when explicitly set';
        END IF;
    END IF;
    
    -- If bed_id is being set, validate facility consistency only if facility_id is explicitly set
    IF NEW.bed_id IS NOT NULL AND NEW.facility_id IS NOT NULL THEN
        SELECT facility_id INTO v_bed_facility_id
        FROM public.garden_beds
        WHERE id = NEW.bed_id;
        
        -- Ensure facility_id matches bed's facility_id when explicitly set
        IF v_bed_facility_id != NEW.facility_id THEN
            RAISE EXCEPTION 'Plant set facility_id must match bed facility_id when explicitly set';
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- =====================================================
-- 5. ADD DOCUMENTATION COMMENTS
-- =====================================================

COMMENT ON COLUMN public.plant_sets.facility_id IS 'Optional direct reference to facility - if null, inherits from bed or system hierarchy';

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================

-- This migration adds:
-- 1. facility_id column to plant_sets table with proper foreign key
-- 2. Updated constraint to ensure proper location hierarchy (facility_id required)
-- 3. Helper functions for facility and bed resolution
-- 4. Enhanced validation for facility consistency
-- 5. Proper indexing for performance
-- 6. Documentation comments

-- New structure supports inheritance:
-- - plant_sets have optional facility_id (can be null for inheritance)
-- - plant_sets must have either bed_id OR system_id (but not both)
-- - facility_id inherits through hierarchy: bed → facility or system → bed → facility
-- - Explicit facility_id values are validated for consistency when set 