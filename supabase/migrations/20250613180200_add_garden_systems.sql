-- Migration: Add Garden Systems Layer
-- Path: supabase/migrations/20250613180200_add_garden_systems.sql
-- Description: Adds a new "systems" table and updates plant_sets to support system-based organization

-- =====================================================
-- 1. CREATE SYSTEMS TABLE
-- =====================================================

CREATE TABLE public.systems (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    garden_bed_id UUID NOT NULL REFERENCES public.garden_beds(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    system_type VARCHAR(100), -- e.g., 'Guild', 'Polyculture', 'Cover Crop Mix', 'Succession Planting'
    objective TEXT, -- Primary goal/function of this system
    environmental_conditions JSONB, -- Flexible storage for environmental data
    biology_observations JSONB, -- Animals, fungi, beneficial insects, etc.
    management_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT systems_name_not_empty CHECK (length(trim(name)) > 0),
    CONSTRAINT systems_user_bed_name_unique UNIQUE (user_id, garden_bed_id, name)
);

-- =====================================================
-- 2. CREATE INDEXES FOR PERFORMANCE
-- =====================================================

CREATE INDEX idx_systems_user_id ON public.systems(user_id);
CREATE INDEX idx_systems_garden_bed_id ON public.systems(garden_bed_id);
CREATE INDEX idx_systems_system_type ON public.systems(system_type);
CREATE INDEX idx_systems_created_at ON public.systems(created_at);

-- =====================================================
-- 3. ENABLE ROW LEVEL SECURITY FOR SYSTEMS
-- =====================================================

ALTER TABLE public.systems ENABLE ROW LEVEL SECURITY;

-- RLS Policies for systems table
CREATE POLICY "Users can view their own systems" ON public.systems
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own systems" ON public.systems
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own systems" ON public.systems
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own systems" ON public.systems
    FOR DELETE USING (auth.uid() = user_id);

-- =====================================================
-- 4. UPDATE PLANT_SETS TABLE TO SUPPORT SYSTEMS
-- =====================================================

-- Add system_id column to plant_sets
ALTER TABLE public.plant_sets 
ADD COLUMN system_id UUID REFERENCES public.systems(id) ON DELETE SET NULL;

-- Create index for performance
CREATE INDEX idx_plant_sets_system_id ON public.plant_sets(system_id);

-- =====================================================
-- 5. UPDATE PLANT_SETS CONSTRAINTS
-- =====================================================

-- First, let's check if bed_id has a NOT NULL constraint and remove it if it exists
-- This allows plant_sets to be assigned to systems instead of directly to beds
DO $$
BEGIN
    -- Check if bed_id column has NOT NULL constraint
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'plant_sets' 
        AND column_name = 'bed_id' 
        AND is_nullable = 'NO'
        AND table_schema = 'public'
    ) THEN
        -- Remove NOT NULL constraint from bed_id
        ALTER TABLE public.plant_sets ALTER COLUMN bed_id DROP NOT NULL;
    END IF;
END $$;

-- Add constraint to ensure plant_set has either bed_id OR system_id (but not both, not neither)
ALTER TABLE public.plant_sets 
ADD CONSTRAINT plant_sets_location_check 
CHECK (
    (bed_id IS NOT NULL AND system_id IS NULL) OR 
    (bed_id IS NULL AND system_id IS NOT NULL)
);

-- =====================================================
-- 6. CREATE HELPER FUNCTIONS
-- =====================================================

-- Function to get the effective bed_id for a plant_set (either direct or via system)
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

-- Function to validate system and plant_set ownership consistency
CREATE OR REPLACE FUNCTION public.validate_system_plant_set_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_system_user_id UUID;
BEGIN
    -- If system_id is being set, validate ownership consistency
    IF NEW.system_id IS NOT NULL THEN
        SELECT user_id INTO v_system_user_id
        FROM public.systems
        WHERE id = NEW.system_id;
        
        -- Ensure the plant_set user_id matches the system user_id
        IF v_system_user_id IS NULL THEN
            RAISE EXCEPTION 'System with id % does not exist', NEW.system_id;
        END IF;
        
        IF NEW.user_id != v_system_user_id THEN
            RAISE EXCEPTION 'Plant set user_id must match system user_id';
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create trigger to validate ownership consistency
CREATE TRIGGER trigger_validate_system_plant_set_ownership
    BEFORE INSERT OR UPDATE ON public.plant_sets
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_system_plant_set_ownership();

-- =====================================================
-- 7. UPDATE EXISTING TRIGGERS (if needed)
-- =====================================================

-- Update the updated_at trigger for systems table
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Create trigger for systems table updated_at
CREATE TRIGGER trigger_systems_updated_at
    BEFORE UPDATE ON public.systems
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- 8. GRANT PERMISSIONS
-- =====================================================

-- Grant necessary permissions for the systems table
-- (Assuming similar permission structure as other tables)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.systems TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;

-- =====================================================
-- 9. ADD COMMENTS FOR DOCUMENTATION
-- =====================================================

COMMENT ON TABLE public.systems IS 'Environmental/ecological groupings within garden beds that contain multiple plant sets';
COMMENT ON COLUMN public.systems.system_type IS 'Type of system: Guild, Polyculture, Cover Crop Mix, Succession Planting, etc.';
COMMENT ON COLUMN public.systems.objective IS 'Primary goal or function of this system';
COMMENT ON COLUMN public.systems.environmental_conditions IS 'JSONB storage for environmental data like sun exposure, soil conditions, microclimate';
COMMENT ON COLUMN public.systems.biology_observations IS 'JSONB storage for biological observations: animals, fungi, beneficial insects, etc.';
COMMENT ON COLUMN public.plant_sets.system_id IS 'Reference to system this plant set belongs to (alternative to direct bed assignment)';

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================

-- This migration adds:
-- 1. New 'systems' table with full schema and RLS policies
-- 2. system_id column to plant_sets table
-- 3. Updated constraints to allow plant_sets to belong to systems OR beds
-- 4. Helper functions for bed location resolution
-- 5. Validation triggers for data consistency
-- 6. Proper indexing for performance
-- 7. Documentation comments

-- Backward compatibility:
-- - Existing plant_sets with bed_id continue to work unchanged
-- - New plant_sets can be assigned to systems instead of beds directly
-- - All existing functionality remains intact 