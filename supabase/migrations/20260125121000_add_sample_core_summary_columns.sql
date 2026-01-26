-- Add summary fields for sample core coverage to the samples table.
-- These fields are used by the backend soil samples routes and Xylo
-- biology_sample document builder to describe how thoroughly a sample
-- area was covered by physical cores.

ALTER TABLE public.samples
ADD COLUMN IF NOT EXISTS core_count INTEGER,
ADD COLUMN IF NOT EXISTS core_lat_min DECIMAL(9, 6),
ADD COLUMN IF NOT EXISTS core_lat_max DECIMAL(9, 6),
ADD COLUMN IF NOT EXISTS core_lon_min DECIMAL(9, 6),
ADD COLUMN IF NOT EXISTS core_lon_max DECIMAL(9, 6),
ADD COLUMN IF NOT EXISTS core_notes TEXT;

COMMENT ON COLUMN public.samples.core_count IS 'Number of physical cores (GPS pulls) taken for this sample.';
COMMENT ON COLUMN public.samples.core_lat_min IS 'Minimum latitude of all cores for this sample (bounding box).';
COMMENT ON COLUMN public.samples.core_lat_max IS 'Maximum latitude of all cores for this sample (bounding box).';
COMMENT ON COLUMN public.samples.core_lon_min IS 'Minimum longitude of all cores for this sample (bounding box).';
COMMENT ON COLUMN public.samples.core_lon_max IS 'Maximum longitude of all cores for this sample (bounding box).';
COMMENT ON COLUMN public.samples.core_notes IS 'Freeform notes about core distribution, terrain, or collection conditions.';
