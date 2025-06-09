-- Migration to add plant_role to the plantings table

ALTER TABLE public.plantings
ADD COLUMN IF NOT EXISTS plant_role TEXT;

-- Optional: You could also add a CHECK constraint if you want to enforce
-- the specific enum values at the database level, though your Zod schema
-- already handles this at the application input level.
-- Example CHECK constraint (PostgreSQL 12+ for generated columns if needed, or simple check):
-- ALTER TABLE public.plantings
-- ADD CONSTRAINT check_plant_role_values
-- CHECK (plant_role IS NULL OR plant_role IN ('Cash Crop', 'Cover Crop', 'Companion Plant', 'Overstory', 'Understory'));

COMMENT ON COLUMN public.plantings.plant_role IS 'The ecological or agricultural role of the plant (e.g., Cash Crop, Cover Crop). This text column might be intended to align with an ENUM type defined elsewhere or allow flexible text input.';
