-- Add new columns to the 'plantings' table
ALTER TABLE plantings
ADD COLUMN IF NOT EXISTS plant_species TEXT,
ADD COLUMN IF NOT EXISTS qualifier_tags TEXT[],
ADD COLUMN IF NOT EXISTS successional_stage TEXT,
ADD COLUMN IF NOT EXISTS container_length NUMERIC,
ADD COLUMN IF NOT EXISTS container_width NUMERIC,
ADD COLUMN IF NOT EXISTS container_height NUMERIC,
ADD COLUMN IF NOT EXISTS container_dimension_units TEXT,
ADD COLUMN IF NOT EXISTS plant_height NUMERIC,
ADD COLUMN IF NOT EXISTS plant_width NUMERIC,
ADD COLUMN IF NOT EXISTS plant_length NUMERIC,
ADD COLUMN IF NOT EXISTS plant_dimension_units TEXT,
ADD COLUMN IF NOT EXISTS plant_width_is_drip_line BOOLEAN DEFAULT FALSE;

-- Add comments for clarity (optional but recommended)
COMMENT ON COLUMN plantings.plant_species IS 'Species name of the plant (e.g., Tomato, Zea mays).';
COMMENT ON COLUMN plantings.qualifier_tags IS 'Array of tags describing the plant''s roles or characteristics (e.g., Cash Crop, Shade Tolerant).';
COMMENT ON COLUMN plantings.successional_stage IS 'Ecological successional stage of the plant (e.g., Pioneer, Climax).';
COMMENT ON COLUMN plantings.container_length IS 'Length of the plant''s container, if applicable.';
COMMENT ON COLUMN plantings.container_width IS 'Width of the plant''s container, if applicable.';
COMMENT ON COLUMN plantings.container_height IS 'Height/depth of the plant''s container, if applicable.';
COMMENT ON COLUMN plantings.container_dimension_units IS 'Units for container dimensions (e.g., inches, cm, gallons).';
COMMENT ON COLUMN plantings.plant_height IS 'Current height of the plant.';
COMMENT ON COLUMN plantings.plant_width IS 'Current width of the plant (e.g., canopy spread).';
COMMENT ON COLUMN plantings.plant_length IS 'Current length of the plant (e.g. for trunk diameter or non-symmetrical canopy).';
COMMENT ON COLUMN plantings.plant_dimension_units IS 'Units for plant dimensions (e.g., inches, cm).';
COMMENT ON COLUMN plantings.plant_width_is_drip_line IS 'True if plant_width measurement refers to the drip line.'; 