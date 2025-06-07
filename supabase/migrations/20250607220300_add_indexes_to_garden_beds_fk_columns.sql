-- Add index for facility_id on garden_beds table
CREATE INDEX IF NOT EXISTS idx_garden_beds_facility_id ON public.garden_beds(facility_id);

COMMENT ON INDEX public.idx_garden_beds_facility_id IS 'Index on the facility_id column of the garden_beds table to improve query performance for joins and lookups based on facility.';

-- Add index for user_id on garden_beds table
CREATE INDEX IF NOT EXISTS idx_garden_beds_user_id ON public.garden_beds(user_id);

COMMENT ON INDEX public.idx_garden_beds_user_id IS 'Index on the user_id column of the garden_beds table to improve query performance for joins and lookups based on user.';