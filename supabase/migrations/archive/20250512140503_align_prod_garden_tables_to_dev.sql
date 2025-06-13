-- Placeholder for SQL to align production garden_beds table with development
-- You will add the specific ALTER TABLE or other SQL commands here. -- Migration to align PRODUCTION garden_beds and plantings tables with DEVELOPMENT schema

-- 1. Add missing columns to 'garden_beds' table
ALTER TABLE public.garden_beds
ADD COLUMN IF NOT EXISTS soil_ph NUMERIC NULL,
ADD COLUMN IF NOT EXISTS sun_exposure TEXT NULL;

-- 2. Rename 'crop' to 'crop_name' in 'plantings' table
-- Only run if 'crop' exists and 'crop_name' does not, to be idempotent
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'plantings' AND column_name = 'crop') AND
       NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'plantings' AND column_name = 'crop_name') THEN
        ALTER TABLE public.plantings
        RENAME COLUMN crop TO crop_name;
    END IF;
END $$;

-- 3. Add other missing columns to 'plantings' table
ALTER TABLE public.plantings
ADD COLUMN IF NOT EXISTS notes_sfw TEXT NULL,
ADD COLUMN IF NOT EXISTS fungi_bacteria_ratio NUMERIC NULL,
ADD COLUMN IF NOT EXISTS successional_stage TEXT NULL;

-- Verifying column order is not explicitly handled by ADD COLUMN.
-- PostgreSQL adds new columns at the end by default.
-- If a specific order is critical and was different in DEV due to how it was historically built,
-- that would require more complex table rebuilding, which is generally avoided unless essential.
-- For now, we're ensuring all necessary columns exist with the correct types.
