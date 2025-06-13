-- Migration to add new columns for scraped plant data to the plant_species table

ALTER TABLE public.plant_species
ADD COLUMN IF NOT EXISTS cn_ratio_c NUMERIC NULL,
ADD COLUMN IF NOT EXISTS cn_ratio_n NUMERIC NULL,
ADD COLUMN IF NOT EXISTS carbon_content NUMERIC NULL,
ADD COLUMN IF NOT EXISTS nitrogen_content NUMERIC NULL,
ADD COLUMN IF NOT EXISTS water_content NUMERIC NULL,
ADD COLUMN IF NOT EXISTS cellulose_content NUMERIC NULL,
ADD COLUMN IF NOT EXISTS lignin_content NUMERIC NULL,
ADD COLUMN IF NOT EXISTS additional_scraped_data JSONB NULL;

-- Optional: Add comments to describe the new columns
COMMENT ON COLUMN public.plant_species.cn_ratio_c IS 'Carbon part of the C:N ratio, obtained from scraping.';
COMMENT ON COLUMN public.plant_species.cn_ratio_n IS 'Nitrogen part of the C:N ratio, obtained from scraping.';
COMMENT ON COLUMN public.plant_species.carbon_content IS 'Carbon content percentage/value, obtained from scraping.';
COMMENT ON COLUMN public.plant_species.nitrogen_content IS 'Nitrogen content percentage/value, obtained from scraping.';
COMMENT ON COLUMN public.plant_species.water_content IS 'Water content percentage, obtained from scraping.';
COMMENT ON COLUMN public.plant_species.cellulose_content IS 'Cellulose content percentage, obtained from scraping.';
COMMENT ON COLUMN public.plant_species.lignin_content IS 'Lignin content percentage, obtained from scraping.';
COMMENT ON COLUMN public.plant_species.additional_scraped_data IS 'JSONB field to store other miscellaneous structured or unstructured data obtained from scraping that doesn''t fit into predefined columns.'; 