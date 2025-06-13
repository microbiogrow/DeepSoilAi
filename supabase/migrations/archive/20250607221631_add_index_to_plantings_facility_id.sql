-- Add index for facility_id on plantings table
CREATE INDEX IF NOT EXISTS idx_plantings_facility_id ON public.plantings(facility_id);

COMMENT ON INDEX public.idx_plantings_facility_id IS 'Index on the denormalized facility_id column of the plantings table to improve query performance for lookups based on facility.';