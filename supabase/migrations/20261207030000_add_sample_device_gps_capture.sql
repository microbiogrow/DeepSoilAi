-- Migration: Add device GPS capture to samples
-- Date: 2026-12-07
--
-- Mirrors the existing sample_cores GPS model so a sample's primary collection
-- point is captured from the collecting device (phone/laptop) at creation time.
-- Facilities and beds already carry latitude/longitude; this makes the sample
-- itself spatially anchored regardless of whether it is linked to a facility,
-- bed, planting, or compost pile.

ALTER TABLE public.samples
  ADD COLUMN IF NOT EXISTS latitude NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS longitude NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS collection_location geometry(Point,4326),
  ADD COLUMN IF NOT EXISTS gps_accuracy_m NUMERIC(6,2),
  ADD COLUMN IF NOT EXISTS gps_altitude_m NUMERIC(8,2),
  ADD COLUMN IF NOT EXISTS gps_captured_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS gps_capture_source TEXT,
  ADD COLUMN IF NOT EXISTS gps_capture_device TEXT;

ALTER TABLE public.samples
  ADD COLUMN IF NOT EXISTS location TEXT;

COMMENT ON COLUMN public.samples.location IS 'Human-readable collection location label (free text)';

COMMENT ON COLUMN public.samples.latitude IS 'Primary sample collection latitude captured from device GPS';
COMMENT ON COLUMN public.samples.longitude IS 'Primary sample collection longitude captured from device GPS';
COMMENT ON COLUMN public.samples.collection_location IS 'PostGIS Point derived from samples.latitude/longitude';
COMMENT ON COLUMN public.samples.gps_accuracy_m IS 'GPS horizontal accuracy in meters at capture time';
COMMENT ON COLUMN public.samples.gps_altitude_m IS 'GPS altitude in meters above the WGS84 ellipsoid';
COMMENT ON COLUMN public.samples.gps_captured_at IS 'Timestamp when the sample collection GPS was captured';
COMMENT ON COLUMN public.samples.gps_capture_source IS 'Source of the GPS reading (device_gps, manual_entry, imported)';
COMMENT ON COLUMN public.samples.gps_capture_device IS 'Device model/identifier that captured the GPS';

CREATE INDEX IF NOT EXISTS idx_samples_collection_location
  ON public.samples USING GIST (collection_location);

CREATE OR REPLACE FUNCTION public.sync_sample_collection_location()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
    NEW.collection_location = ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION public.sync_sample_collection_location()
  IS 'Keeps samples.collection_location geometry in sync with samples.latitude/longitude';

DROP TRIGGER IF EXISTS tr_sample_collection_location_sync ON public.samples;
CREATE TRIGGER tr_sample_collection_location_sync
  BEFORE INSERT OR UPDATE OF latitude, longitude ON public.samples
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_sample_collection_location();
