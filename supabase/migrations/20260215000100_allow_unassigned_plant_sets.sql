-- Migration: Allow unassigned plant sets
-- Path: supabase/migrations/20260215000100_allow_unassigned_plant_sets.sql
-- Description: Removes constraint requiring plant_sets to have bed_id OR system_id
--              Allows plant sets to exist independently without immediate assignment
--              This enables flexible workflow where farmers can create plant sets
--              and assign them to locations later

-- =====================================================
-- 1. DROP CONSTRAINT REQUIRING BED OR SYSTEM ASSIGNMENT
-- =====================================================

-- Remove the constraint that requires plant_sets to have either bed_id OR system_id
-- This allows both bed_id and system_id to be NULL, enabling "unassigned" plant sets
ALTER TABLE public.plant_sets 
DROP CONSTRAINT IF EXISTS plant_sets_location_hierarchy_check;

-- =====================================================
-- 2. COMMENT EXPLANATION
-- =====================================================

-- Add comment to document the flexible assignment model
COMMENT ON TABLE public.plant_sets IS 
'Plant sets can exist independently or be assigned to beds/systems. Both bed_id and system_id can be NULL (unassigned), or set to link the plant set to a specific location. This flexible model allows farmers to create plant sets quickly and assign them to locations later when ready.';

COMMENT ON COLUMN public.plant_sets.bed_id IS 
'Optional foreign key to garden_beds. NULL indicates plant set is not assigned to a bed.';

COMMENT ON COLUMN public.plant_sets.system_id IS 
'Optional foreign key to garden_systems. NULL indicates plant set is not assigned to a system.';

-- =====================================================
-- 3. CREATE INDEX FOR QUERYING UNASSIGNED PLANT SETS
-- =====================================================

-- Add partial index to efficiently query unassigned plant sets
-- This optimizes queries looking for plant sets that need assignment
CREATE INDEX IF NOT EXISTS idx_plant_sets_unassigned 
ON public.plant_sets(user_id, created_at DESC) 
WHERE bed_id IS NULL AND system_id IS NULL;

COMMENT ON INDEX public.idx_plant_sets_unassigned IS 
'Optimizes queries for unassigned plant sets (where both bed_id and system_id are NULL).';
