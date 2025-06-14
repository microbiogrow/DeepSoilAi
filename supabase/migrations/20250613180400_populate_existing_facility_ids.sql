-- Migration: Populate existing facility_id values for plant_sets
-- Path: supabase/migrations/20250613180400_populate_existing_facility_ids.sql
-- Description: Populates facility_id for existing plant_sets while maintaining inheritance flexibility

-- =====================================================
-- 1. POPULATE FACILITY_ID FOR EXISTING PLANT_SETS
-- =====================================================

-- Update existing plant_sets that have bed_id but no facility_id
-- This populates facility_id from the bed's facility_id for existing data
UPDATE public.plant_sets 
SET facility_id = gb.facility_id 
FROM public.garden_beds gb
WHERE plant_sets.bed_id = gb.id 
  AND plant_sets.facility_id IS NULL
  AND gb.facility_id IS NOT NULL;

-- Log the update for visibility
DO $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    -- Get count of plant_sets that were updated
    SELECT COUNT(*) INTO v_updated_count
    FROM public.plant_sets ps
    JOIN public.garden_beds gb ON ps.bed_id = gb.id
    WHERE ps.facility_id IS NOT NULL 
      AND gb.facility_id IS NOT NULL;
    
    -- Log the result (this will appear in migration logs)
    RAISE NOTICE 'Updated % existing plant_sets with facility_id from their beds', v_updated_count;
END $$;

-- =====================================================
-- 2. HANDLE SYSTEM-BASED PLANT_SETS (if any exist)
-- =====================================================

-- Update plant_sets that have system_id but no facility_id
-- This populates facility_id from the system's bed's facility_id
UPDATE public.plant_sets 
SET facility_id = gb.facility_id 
FROM public.systems s
JOIN public.garden_beds gb ON s.garden_bed_id = gb.id
WHERE plant_sets.system_id = s.id 
  AND plant_sets.facility_id IS NULL
  AND gb.facility_id IS NOT NULL;

-- Log the system-based updates
DO $$
DECLARE
    v_system_updated_count INTEGER;
BEGIN
    -- Get count of system-based plant_sets that were updated
    SELECT COUNT(*) INTO v_system_updated_count
    FROM public.plant_sets ps
    JOIN public.systems s ON ps.system_id = s.id
    JOIN public.garden_beds gb ON s.garden_bed_id = gb.id
    WHERE ps.facility_id IS NOT NULL 
      AND gb.facility_id IS NOT NULL;
    
    RAISE NOTICE 'Updated % existing system-based plant_sets with facility_id from their system beds', v_system_updated_count;
END $$;

-- =====================================================
-- 3. VERIFICATION AND REPORTING
-- =====================================================

-- Create a temporary function to report on the migration results
CREATE OR REPLACE FUNCTION public.report_facility_id_migration()
RETURNS TABLE (
    category TEXT,
    total_count BIGINT,
    with_facility_id BIGINT,
    without_facility_id BIGINT,
    percentage_populated NUMERIC
)
LANGUAGE plpgsql
AS $$
BEGIN
    -- Report on bed-based plant_sets
    RETURN QUERY
    SELECT 
        'bed_based'::TEXT as category,
        COUNT(*) as total_count,
        COUNT(ps.facility_id) as with_facility_id,
        COUNT(*) - COUNT(ps.facility_id) as without_facility_id,
        ROUND((COUNT(ps.facility_id)::NUMERIC / COUNT(*)::NUMERIC) * 100, 2) as percentage_populated
    FROM public.plant_sets ps
    WHERE ps.bed_id IS NOT NULL;
    
    -- Report on system-based plant_sets
    RETURN QUERY
    SELECT 
        'system_based'::TEXT as category,
        COUNT(*) as total_count,
        COUNT(ps.facility_id) as with_facility_id,
        COUNT(*) - COUNT(ps.facility_id) as without_facility_id,
        ROUND((COUNT(ps.facility_id)::NUMERIC / COUNT(*)::NUMERIC) * 100, 2) as percentage_populated
    FROM public.plant_sets ps
    WHERE ps.system_id IS NOT NULL;
    
    -- Report overall totals
    RETURN QUERY
    SELECT 
        'total'::TEXT as category,
        COUNT(*) as total_count,
        COUNT(ps.facility_id) as with_facility_id,
        COUNT(*) - COUNT(ps.facility_id) as without_facility_id,
        ROUND((COUNT(ps.facility_id)::NUMERIC / COUNT(*)::NUMERIC) * 100, 2) as percentage_populated
    FROM public.plant_sets ps;
END;
$$;

-- Run the report to see migration results
-- (You can call this function manually: SELECT * FROM report_facility_id_migration();)

-- =====================================================
-- 4. CLEANUP
-- =====================================================

-- Drop the temporary reporting function after a delay to allow manual inspection
-- Comment out this section if you want to keep the function for later analysis
-- DROP FUNCTION IF EXISTS public.report_facility_id_migration();

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================

-- This migration accomplishes:
-- 1. Populates facility_id for existing plant_sets with bed_id relationships
-- 2. Populates facility_id for existing plant_sets with system_id relationships  
-- 3. Maintains inheritance flexibility (facility_id remains nullable)
-- 4. Provides reporting on migration success
-- 5. Preserves all existing functionality

-- Benefits:
-- - Existing data gets facility_id populated for performance
-- - New records can still use inheritance (facility_id can be null)
-- - No breaking changes to existing functionality
-- - Better query performance for existing records
-- - Maintains backward compatibility

-- Note: Records with null facility_id will still resolve correctly via inheritance
-- through the get_plant_set_facility_id() helper function 