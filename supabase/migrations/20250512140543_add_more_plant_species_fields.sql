-- File: migrations/YYYYMMDDHHMMSS_add_new_plant_species_fields.sql
-- Description: Adds new columns to the plant_species table for enhanced scraped data.

-- Add columns for C:N ratio and other content percentages if not already present
ALTER TABLE public.plant_species
ADD COLUMN IF NOT EXISTS cn_ratio_c NUMERIC, -- Carbon part of C:N ratio
ADD COLUMN IF NOT EXISTS cn_ratio_n NUMERIC, -- Nitrogen part of C:N ratio
ADD COLUMN IF NOT EXISTS carbon_content NUMERIC, -- e.g., percentage
ADD COLUMN IF NOT EXISTS nitrogen_content NUMERIC, -- e.g., percentage
ADD COLUMN IF NOT EXISTS water_content NUMERIC, -- e.g., percentage
ADD COLUMN IF NOT EXISTS cellulose_content NUMERIC, -- e.g., percentage
ADD COLUMN IF NOT EXISTS lignin_content NUMERIC; -- e.g., percentage

-- Add a JSONB column to store an array of common names with their languages
-- This will store data like: [{"name": "Tomato", "language": "eng"}, {"name": "Tomate", "language": "spa"}]
ALTER TABLE public.plant_species
ADD COLUMN IF NOT EXISTS common_names JSONB;

-- Add a JSONB column to store detailed metadata about each scraping attempt from various sources
-- This will store an array like:
-- [
--   { "source": "Wikipedia", "query_used": "Solanum lycopersicum", "status": "Scraped", "foundData": true, "data": { ... } },
--   { "source": "GBIF API", "source_url_base": "https://api.gbif.org/v1", "query_used": "Solanum lycopersicum", "status": "Error", "error": "API timeout" }
-- ]
ALTER TABLE public.plant_species
ADD COLUMN IF NOT EXISTS additional_scraped_data JSONB;

-- It's also good practice to ensure comments are on these new columns for clarity in your database.
COMMENT ON COLUMN public.plant_species.cn_ratio_c IS 'Carbon part of the C:N ratio, if available from scraping.';
COMMENT ON COLUMN public.plant_species.cn_ratio_n IS 'Nitrogen part of the C:N ratio, if available from scraping.';
COMMENT ON COLUMN public.plant_species.carbon_content IS 'Carbon content percentage, if available from scraping.';
COMMENT ON COLUMN public.plant_species.nitrogen_content IS 'Nitrogen content percentage, if available from scraping.';
COMMENT ON COLUMN public.plant_species.water_content IS 'Water content percentage, if available from scraping.';
COMMENT ON COLUMN public.plant_species.cellulose_content IS 'Cellulose content percentage, if available from scraping.';
COMMENT ON COLUMN public.plant_species.lignin_content IS 'Lignin content percentage, if available from scraping.';
COMMENT ON COLUMN public.plant_species.common_names IS 'Array of common names for the plant species, including language. E.g., [{"name": "Tomato", "language": "eng"}]. Sourced from ITIS, GBIF, etc.';
COMMENT ON COLUMN public.plant_species.additional_scraped_data IS 'Array of objects detailing each data source scraping attempt, including status, query used, and specific data or errors from that source.'; 