-- Migration: Enable PostGIS and add spatial geometry columns
-- Purpose: Phase 0.17 — Lay foundation for spatial queries on sample cores
--          and composite sampling footprints.
--
-- Adds PostGIS extension, geometry columns to sample_cores and samples,
-- backfills existing lat/lon data, and creates spatial indexes.

-- ============================================================================
-- 1. ENABLE POSTGIS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA public;

-- ============================================================================
-- 2. ADD GEOMETRY COLUMNS TO SAMPLE_CORES
-- ============================================================================

ALTER TABLE public.sample_cores
ADD COLUMN IF NOT EXISTS location geometry(Point, 4326) NULL,
ADD COLUMN IF NOT EXISTS accuracy_m NUMERIC(6, 2) NULL,
ADD COLUMN IF NOT EXISTS altitude_m NUMERIC(8, 2) NULL,
ADD COLUMN IF NOT EXISTS captured_at TIMESTAMPTZ NULL,
ADD COLUMN IF NOT EXISTS capture_source TEXT NULL,
ADD COLUMN IF NOT EXISTS capture_device TEXT NULL;

COMMENT ON COLUMN public.sample_cores.location IS 'PostGIS Point geometry (WGS84) derived from latitude/longitude';
COMMENT ON COLUMN public.sample_cores.accuracy_m IS 'GPS horizontal accuracy in meters at time of capture';
COMMENT ON COLUMN public.sample_cores.altitude_m IS 'Elevation in meters above sea level';
COMMENT ON COLUMN public.sample_cores.captured_at IS 'Timestamp when the GPS reading was taken';
COMMENT ON COLUMN public.sample_cores.capture_source IS 'Source of the geolocation data (e.g., device GPS, manual entry, imported)';
COMMENT ON COLUMN public.sample_cores.capture_device IS 'Device model or identifier used for capture';

-- ============================================================================
-- 3. ADD SAMPLING BOUNDARY TO SAMPLES
-- ============================================================================

ALTER TABLE public.samples
ADD COLUMN IF NOT EXISTS sampling_boundary geometry(Polygon, 4326) NULL,
ADD COLUMN IF NOT EXISTS sampling_objective TEXT NULL,
ADD COLUMN IF NOT EXISTS representativeness_notes TEXT NULL;

COMMENT ON COLUMN public.samples.sampling_boundary IS 'PostGIS Polygon representing the bounded composite sampling area';
COMMENT ON COLUMN public.samples.sampling_objective IS 'Why this sample was taken (e.g., routine monitoring, disease investigation, pre-plant assessment)';
COMMENT ON COLUMN public.samples.representativeness_notes IS 'Notes about how well this sample represents the area';

-- ============================================================================
-- 4. BACKFILL SAMPLE_CORES.LOCATION FROM LAT/LON
-- ============================================================================

UPDATE public.sample_cores
SET location = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
WHERE location IS NULL
  AND latitude IS NOT NULL
  AND longitude IS NOT NULL;

-- ============================================================================
-- 5. CREATE OR REPLACE SYNC FUNCTION
--    Keeps sample_cores.location in sync when latitude or longitude changes.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.sync_core_location()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
    NEW.location = ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION public.sync_core_location()
  IS 'Keeps sample_cores.location geometry in sync with latitude/longitude columns';

DROP TRIGGER IF EXISTS tr_core_location_sync ON public.sample_cores;
CREATE TRIGGER tr_core_location_sync
  BEFORE INSERT OR UPDATE OF latitude, longitude ON public.sample_cores
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_core_location();

-- ============================================================================
-- 6. SPATIAL INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_sample_cores_location
  ON public.sample_cores USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_samples_sampling_boundary
  ON public.samples USING GIST (sampling_boundary);

-- ============================================================================
-- 7. COMPUTED CORE BOUNDS VIEW
--    Derives per-sample lat/lon min/max from the spatial extent of cores.
--    Used by sync and the sample map to show coverage without duplicating data.
-- ============================================================================

CREATE OR REPLACE VIEW public.sample_core_bounds AS
SELECT
  sample_id,
  COUNT(*) AS core_count,
  ST_Extent(location)::geometry AS extent_geometry,
  ST_YMin(ST_Extent(location)) AS core_lat_min,
  ST_YMax(ST_Extent(location)) AS core_lat_max,
  ST_XMin(ST_Extent(location)) AS core_lon_min,
  ST_XMax(ST_Extent(location)) AS core_lon_max
FROM public.sample_cores
WHERE location IS NOT NULL
GROUP BY sample_id;

COMMENT ON VIEW public.sample_core_bounds IS 'Per-sample spatial extent of core locations — derived from sample_cores.location';
