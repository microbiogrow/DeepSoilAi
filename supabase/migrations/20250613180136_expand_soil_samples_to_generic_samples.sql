-- Migration: Expand soil_samples to support multiple sample types
-- This migration transforms the soil-specific table into a generic samples table
-- that can handle soil, compost, vermicast, compost tea brew, and compost extract samples

-- Create sample_type enum to define the different types of samples we can analyze
CREATE TYPE sample_type AS ENUM (
    'soil',
    'compost', 
    'vermicast',
    'compost_tea_brew',
    'compost_extract'
);

-- Add sample_type column to existing soil_samples table
-- Default to 'soil' to maintain compatibility with existing data
ALTER TABLE soil_samples 
ADD COLUMN sample_type sample_type DEFAULT 'soil' NOT NULL;

-- Rename the table to be more generic and reflect its expanded purpose
ALTER TABLE soil_samples RENAME TO samples;

-- Update related tables to reflect the new naming convention
-- Rename soil_sample_cores to sample_cores for consistency
ALTER TABLE soil_sample_cores RENAME TO sample_cores;

-- Update the foreign key column name in sample_cores
ALTER TABLE sample_cores RENAME COLUMN soil_sample_id TO sample_id;

-- Rename soil_sample_analysis_frames to sample_analysis_frames
ALTER TABLE soil_sample_analysis_frames RENAME TO sample_analysis_frames;

-- Update the foreign key column name in sample_analysis_frames
ALTER TABLE sample_analysis_frames RENAME COLUMN soil_sample_id TO sample_id;

-- Update soil_sample_frame_data table name and references
ALTER TABLE soil_sample_frame_data RENAME TO sample_frame_data;
-- Note: frame_id column name remains the same as it references the frames table

-- Update soil_sample_core_media table name and maintain references
ALTER TABLE soil_sample_core_media RENAME TO sample_core_media;
-- Note: core_id column name remains the same as it references the cores table

-- Update soil_sample_frame_media table name and maintain references
ALTER TABLE soil_sample_frame_media RENAME TO sample_frame_media;
-- Note: frame_id column name remains the same as it references the frames table

-- Add comments to document the expanded functionality
COMMENT ON TABLE samples IS 'Generic samples table supporting soil, compost, vermicast, compost tea brew, and compost extract analysis';
COMMENT ON COLUMN samples.sample_type IS 'Type of sample being analyzed - determines which analysis fields are relevant';
COMMENT ON TABLE sample_cores IS 'Physical collection points for samples with GPS coordinates';
COMMENT ON TABLE sample_analysis_frames IS 'Microscope slide frames for sample analysis (25+ frames per sample)';
COMMENT ON TABLE sample_frame_data IS 'Biological data (counts, measurements) for each analysis frame';
COMMENT ON TABLE sample_core_media IS 'Photos and videos associated with sample collection points';
COMMENT ON TABLE sample_frame_media IS 'Photos and videos associated with analysis frames';

-- Add a check constraint to ensure data integrity based on sample type
-- This can be expanded later to enforce sample-type-specific validation rules
ALTER TABLE samples 
ADD CONSTRAINT check_sample_type_valid 
CHECK (sample_type IN ('soil', 'compost', 'vermicast', 'compost_tea_brew', 'compost_extract'));

-- Create indexes for better query performance on the new sample_type column
CREATE INDEX idx_samples_sample_type ON samples(sample_type);
CREATE INDEX idx_samples_user_sample_type ON samples(user_id, sample_type);

-- Note: RLS policies will automatically apply to the renamed table
-- The existing policies on soil_samples will now apply to the samples table
