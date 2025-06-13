-- 1. Add facility_id column to plantings table
ALTER TABLE public.plantings
ADD COLUMN facility_id UUID REFERENCES public.facilities(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.plantings.facility_id IS 'Denormalized facility_id, populated by trigger, for easier querying of plantings by facility.';

-- 2. Create the trigger function to populate garden_bed_id (from plant_set) and facility_id
CREATE OR REPLACE FUNCTION public.populate_planting_hierarchy_fks()
RETURNS TRIGGER AS $$
DECLARE
    v_bed_id UUID;
    v_facility_id UUID;
BEGIN
    -- Step A: Determine and populate garden_bed_id if not directly provided but plant_set_id is.
    IF NEW.garden_bed_id IS NULL AND NEW.plant_set_id IS NOT NULL THEN
        SELECT ps.bed_id
        INTO v_bed_id
        FROM public.plant_sets ps
        WHERE ps.id = NEW.plant_set_id;
        NEW.garden_bed_id := v_bed_id;
    END IF;

    -- Step B: Populate facility_id based on the (potentially newly populated) garden_bed_id.
    IF NEW.garden_bed_id IS NOT NULL THEN
        SELECT gb.facility_id
        INTO v_facility_id
        FROM public.garden_beds gb
        WHERE gb.id = NEW.garden_bed_id;
        NEW.facility_id := v_facility_id;
    ELSE
        -- If garden_bed_id is still NULL (e.g., neither garden_bed_id nor plant_set_id was provided, or plant_set had no bed_id)
        -- then facility_id should also be NULL.
        NEW.facility_id := NULL;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION public.populate_planting_hierarchy_fks() IS 'Automatically populates garden_bed_id (if derived from plant_set_id) and facility_id on the plantings table based on its relationships.';

-- 3. Create the trigger that calls the function
CREATE TRIGGER trigger_populate_planting_hierarchy
BEFORE INSERT OR UPDATE ON public.plantings
FOR EACH ROW
EXECUTE FUNCTION public.populate_planting_hierarchy_fks();

-- 4. Backfill existing data (IMPORTANT: TEST THIS CAREFULLY IN DEV FIRST)
-- This statement attempts to update existing plantings.
-- Part 1: Update garden_bed_id if it's NULL but can be derived from plant_set_id
/*
UPDATE public.plantings p
SET garden_bed_id = ps.bed_id
FROM public.plant_sets ps
WHERE p.plant_set_id = ps.id
  AND p.garden_bed_id IS NULL
  AND ps.bed_id IS NOT NULL;
*/

-- Part 2: Update facility_id based on the now potentially updated garden_bed_id
/*
UPDATE public.plantings p
SET facility_id = gb.facility_id
FROM public.garden_beds gb
WHERE p.garden_bed_id = gb.id
  AND p.facility_id IS NULL; -- Only update if facility_id is currently NULL
*/

-- Note on Backfill:
-- The above backfill statements are provided as a starting point.
-- You may need to run them in sequence and test them thoroughly.
-- Consider the case where a planting might have a direct garden_bed_id AND a plant_set_id that also links to a (possibly different) bed.
-- The trigger logic prioritizes direct garden_bed_id if NEW.garden_bed_id is set on insert/update.
-- For backfilling, ensure the logic correctly reflects your data precedence rules.  
