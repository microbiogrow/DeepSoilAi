-- Migration: Sample chain of custody — GPS enforcement, collector identity,
-- personal FarmLab, stable locations, and an attributable event chain.
--
-- Design: docs/sample-custody-plan/PLAN.md (working copy in ~/.opencode/plan)
-- Date: 2026-12-08
--
-- Goals:
--   1. Every sample has a resolved location (header GPS or core GPS).
--   2. Every sample has a collector (owner by default, override allowed).
--   3. Every entitled user has a personal FarmLab as the default owning lab.
--   4. Custody events are chained, idempotent, and attributable.
--
-- Idempotent: safe to re-run.

-- New custody event types are added by 20261208125900_add_custody_event_types.sql
-- so they are committed before this migration uses them.

-- ============================================================================
-- 1. SAMPLE: COLLECTOR, LOCATION IDENTITY, OWNING LAB
-- ============================================================================

ALTER TABLE public.samples
  ADD COLUMN IF NOT EXISTS collected_by_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS collected_by_name TEXT,
  ADD COLUMN IF NOT EXISTS collected_by_kind TEXT,
  ADD COLUMN IF NOT EXISTS collected_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS location_status TEXT NOT NULL DEFAULT 'missing',
  ADD COLUMN IF NOT EXISTS location_key TEXT,
  ADD COLUMN IF NOT EXISTS location_id UUID,
  ADD COLUMN IF NOT EXISTS owner_lab_id UUID REFERENCES public.labs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source_system TEXT;

ALTER TABLE public.samples
  DROP CONSTRAINT IF EXISTS samples_collected_by_kind_check;
ALTER TABLE public.samples
  ADD CONSTRAINT samples_collected_by_kind_check
  CHECK (collected_by_kind IS NULL OR collected_by_kind IN ('owner','ecosystem_user','external_name','lab_operator'));

ALTER TABLE public.samples
  DROP CONSTRAINT IF EXISTS samples_location_status_check;
ALTER TABLE public.samples
  ADD CONSTRAINT samples_location_status_check
  CHECK (location_status IN ('missing','pending','verified','weak','imported','overridden'));

COMMENT ON COLUMN public.samples.collected_by_user_id IS 'Ecosystem user who physically collected the sample (owner by default)';
COMMENT ON COLUMN public.samples.collected_by_name IS 'Name-only collector when not an ecosystem user';
COMMENT ON COLUMN public.samples.location_status IS 'missing|pending|verified|weak|imported|overridden';
COMMENT ON COLUMN public.samples.location_id IS 'Stable sample_locations identity for geo-temporal trends';
COMMENT ON COLUMN public.samples.owner_lab_id IS 'Owning lab (personal FarmLab by default, marketplace override is chained)';

-- ============================================================================
-- 3. STABLE LOCATION REGISTRY (10 m clustering; geohash is an index)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.sample_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT,
  geom geometry(Point,4326) NOT NULL,
  radius_m NUMERIC(6,2) NOT NULL DEFAULT 10,
  geohash7 TEXT,
  geohash9 TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sample_locations_geom
  ON public.sample_locations USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_sample_locations_user
  ON public.sample_locations (user_id);
CREATE INDEX IF NOT EXISTS idx_sample_locations_gh9
  ON public.sample_locations (geohash9);

ALTER TABLE public.samples
  DROP CONSTRAINT IF EXISTS samples_location_id_fkey;
ALTER TABLE public.samples
  ADD CONSTRAINT samples_location_id_fkey
  FOREIGN KEY (location_id) REFERENCES public.sample_locations(id) ON DELETE SET NULL;

ALTER TABLE public.sample_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own sample locations" ON public.sample_locations;
CREATE POLICY "Users can view their own sample locations"
  ON public.sample_locations FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create their own sample locations" ON public.sample_locations;
CREATE POLICY "Users can create their own sample locations"
  ON public.sample_locations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own sample locations" ON public.sample_locations;
CREATE POLICY "Users can update their own sample locations"
  ON public.sample_locations FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 4. PERSONAL FARMLAB
-- ============================================================================

ALTER TABLE public.labs
  ADD COLUMN IF NOT EXISTS lab_kind TEXT NOT NULL DEFAULT 'marketplace';

ALTER TABLE public.labs
  DROP CONSTRAINT IF EXISTS labs_lab_kind_check;
ALTER TABLE public.labs
  ADD CONSTRAINT labs_lab_kind_check
  CHECK (lab_kind IN ('personal','marketplace'));

-- Existing "My Home Lab" rows are personal labs.
UPDATE public.labs
SET lab_kind = 'personal'
WHERE lab_kind <> 'personal'
  AND lower(name) = 'my home lab';

-- One personal lab per owner.
CREATE UNIQUE INDEX IF NOT EXISTS uq_labs_personal_owner
  ON public.labs (owner_user_id)
  WHERE lab_kind = 'personal';

-- Provision a personal FarmLab for every profile that lacks one.
INSERT INTO public.labs (name, description, owner_user_id, lab_kind, is_active)
SELECT
  COALESCE(NULLIF(p.email, ''), 'Account') || '''s FarmLab',
  'Personal FarmLab (auto-provisioned)',
  p.id,
  'personal',
  true
FROM public.profiles p
WHERE NOT EXISTS (
  SELECT 1 FROM public.labs l
  WHERE l.owner_user_id = p.id AND l.lab_kind = 'personal'
);

-- Owners operate their own personal lab.
INSERT INTO public.lab_operators (lab_id, user_id, role)
SELECT l.id, l.owner_user_id, 'admin'
FROM public.labs l
WHERE l.lab_kind = 'personal'
ON CONFLICT (lab_id, user_id) DO NOTHING;

-- Point profiles at their personal lab when unset.
UPDATE public.profiles p
SET lab_id = l.id
FROM public.labs l
WHERE l.owner_user_id = p.id
  AND l.lab_kind = 'personal'
  AND (p.lab_id IS NULL OR p.lab_id <> l.id);

-- Free users get a personal FarmLab too, but sharing media/data requires an
-- explicit opt-in (surfaced in account settings; default false).
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS media_sharing_opt_in BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.profiles.media_sharing_opt_in
  IS 'Explicit opt-in for sharing media/data beyond the personal account (e.g. training/research). Default false.';

-- Default owning lab for samples that do not have one.
UPDATE public.samples s
SET owner_lab_id = l.id
FROM public.labs l
WHERE l.owner_user_id = s.user_id
  AND l.lab_kind = 'personal'
  AND s.owner_lab_id IS NULL;

-- ============================================================================
-- 5. CUSTODY EVENT LEDGER ADDITIONS
-- ============================================================================

ALTER TABLE public.sample_custody_events
  ADD COLUMN IF NOT EXISTS entity_type TEXT,
  ADD COLUMN IF NOT EXISTS entity_id UUID,
  ADD COLUMN IF NOT EXISTS source_system TEXT,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS occurred_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  ADD COLUMN IF NOT EXISTS payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS event_hash TEXT,
  ADD COLUMN IF NOT EXISTS prior_event_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_custody_idempotency
  ON public.sample_custody_events (sample_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_custody_entity
  ON public.sample_custody_events (entity_type, entity_id);

CREATE INDEX IF NOT EXISTS idx_custody_sample_occurred
  ON public.sample_custody_events (sample_id, occurred_at DESC);

-- Backfill the new time columns for pre-existing events.
UPDATE public.sample_custody_events
SET occurred_at = COALESCE(occurred_at, timestamp, created_at),
    recorded_at = COALESCE(created_at, recorded_at)
WHERE occurred_at IS NULL OR recorded_at IS DISTINCT FROM created_at;



-- Chain + hash trigger. Server time is authoritative; client time is informative.
CREATE OR REPLACE FUNCTION public.enforce_custody_event_chain()
RETURNS TRIGGER AS $$
DECLARE
  v_prior_id UUID;
  v_prior_hash TEXT;
  v_occurred TIMESTAMPTZ;
  v_hash_input TEXT;
BEGIN
  -- Serialize event appends per sample so the chain cannot fork.
  PERFORM pg_advisory_xact_lock(hashtext(NEW.sample_id::text));

  v_occurred := COALESCE(NEW.occurred_at, NEW.timestamp, now());
  NEW.occurred_at := v_occurred;
  NEW.timestamp := v_occurred; -- keep the legacy column in sync
  NEW.recorded_at := clock_timestamp();

  SELECT e.id, e.event_hash
    INTO v_prior_id, v_prior_hash
  FROM public.sample_custody_events e
  WHERE e.sample_id = NEW.sample_id
  ORDER BY e.recorded_at DESC, e.occurred_at DESC
  LIMIT 1;

  NEW.prior_event_id := COALESCE(NEW.prior_event_id, v_prior_id);
  NEW.prior_event_hash := COALESCE(NEW.prior_event_hash, v_prior_hash);

  v_hash_input := concat_ws('|',
    NEW.sample_id::text,
    NEW.event_type::text,
    to_char(v_occurred, 'YYYY-MM-DD"T"HH24:MI:SS.USOF'),
    COALESCE(NEW.actor_user_id::text, ''),
    COALESCE(NEW.actor_lab_id::text, ''),
    COALESCE(NEW.entity_type, ''),
    COALESCE(NEW.entity_id::text, ''),
    COALESCE(NEW.source_system, ''),
    COALESCE(NEW.prior_event_hash, ''),
    NEW.payload::text
  );
  NEW.event_hash := encode(sha256(convert_to(v_hash_input, 'UTF8')), 'hex');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_custody_event_chain ON public.sample_custody_events;
CREATE TRIGGER tr_custody_event_chain
  BEFORE INSERT ON public.sample_custody_events
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_custody_event_chain();

-- Custody writes are backend/service-role only. Browser clients must not forge events.
DROP POLICY IF EXISTS "Authenticated users can insert custody events" ON public.sample_custody_events;

-- ============================================================================
-- 6. LOCATION ASSIGNMENT TRIGGER (10 m registry + geohash index)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.assign_sample_location()
RETURNS TRIGGER AS $$
DECLARE
  v_point geometry;
  v_loc UUID;
  v_gh9 TEXT;
  v_gh7 TEXT;
BEGIN
  IF NEW.latitude IS NULL OR NEW.longitude IS NULL OR NEW.user_id IS NULL THEN
    IF NEW.location_status IS NULL OR NEW.location_status = '' THEN
      NEW.location_status := 'missing';
    END IF;
    RETURN NEW;
  END IF;

  v_point := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326);
  v_gh9 := ST_GeoHash(v_point, 9);
  v_gh7 := left(v_gh9, 7);

  SELECT id INTO v_loc
  FROM public.sample_locations
  WHERE user_id = NEW.user_id
    AND ST_DWithin(geom::geography, v_point::geography, 10)
  ORDER BY geom <-> v_point
  LIMIT 1;

  IF v_loc IS NULL THEN
    INSERT INTO public.sample_locations (user_id, label, geom, geohash7, geohash9)
    VALUES (NEW.user_id, NEW.location, v_point, v_gh7, v_gh9)
    RETURNING id INTO v_loc;
  END IF;

  NEW.location_id := COALESCE(NEW.location_id, v_loc);
  NEW.location_key := COALESCE(NEW.location_key, v_gh9);

  IF NEW.location_status IS NULL OR NEW.location_status IN ('', 'missing') THEN
    NEW.location_status := 'verified';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_assign_sample_location ON public.samples;
CREATE TRIGGER tr_assign_sample_location
  BEFORE INSERT OR UPDATE OF latitude, longitude, user_id ON public.samples
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_sample_location();

-- ============================================================================
-- 7. BACKFILL
-- ============================================================================

-- 7a. Collector defaults
UPDATE public.samples
SET collected_by_user_id = user_id,
    collected_by_kind = COALESCE(collected_by_kind, 'owner'),
    collected_at = COALESCE(collected_at, collection_date, created_at)
WHERE collected_by_user_id IS NULL
  AND collected_by_name IS NULL;

-- 7b. Header GPS from earliest core
WITH first_core AS (
  SELECT DISTINCT ON (sample_id)
    sample_id, latitude, longitude, accuracy_m, altitude_m, captured_at, capture_source, capture_device
  FROM public.sample_cores
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL
  ORDER BY sample_id, created_at ASC
)
UPDATE public.samples s
SET latitude = COALESCE(s.latitude, fc.latitude),
    longitude = COALESCE(s.longitude, fc.longitude),
    gps_accuracy_m = COALESCE(s.gps_accuracy_m, fc.accuracy_m),
    gps_altitude_m = COALESCE(s.gps_altitude_m, fc.altitude_m),
    gps_captured_at = COALESCE(s.gps_captured_at, fc.captured_at),
    gps_capture_source = COALESCE(s.gps_capture_source, 'imported'),
    gps_capture_device = COALESCE(s.gps_capture_device, fc.capture_device)
FROM first_core fc
WHERE s.id = fc.sample_id;

-- 7c. Location status
UPDATE public.samples
SET location_status = CASE
  WHEN latitude IS NOT NULL AND longitude IS NOT NULL THEN 'verified'
  ELSE 'missing'
END
WHERE location_status IS NULL OR location_status = 'missing';

-- 7d. Collected events
INSERT INTO public.sample_custody_events (
  sample_id, event_type, actor_user_id, actor_lab_id, device_id,
  occurred_at, location_notes, entity_type, entity_id, source_system,
  idempotency_key, payload, notes
)
SELECT
  s.id,
  'collected'::public.custody_event_type,
  s.collected_by_user_id,
  s.owner_lab_id,
  s.desktop_session_id,
  COALESCE(s.collected_at, s.collection_date, s.created_at),
  s.location,
  'sample',
  s.id,
  'backfill',
  'backfill:collected:' || s.id::text,
  jsonb_build_object(
    'latitude', s.latitude,
    'longitude', s.longitude,
    'location_id', s.location_id,
    'location_key', s.location_key,
    'collected_by_kind', s.collected_by_kind,
    'backfill', true
  ),
  'Backfilled collected event from sample creation'
FROM public.samples s
WHERE NOT EXISTS (
  SELECT 1 FROM public.sample_custody_events e
  WHERE e.idempotency_key = 'backfill:collected:' || s.id::text
);

-- 7e. Core events
INSERT INTO public.sample_custody_events (
  sample_id, event_type, actor_user_id, actor_lab_id,
  occurred_at, location_notes, entity_type, entity_id, source_system,
  idempotency_key, payload, notes
)
SELECT
  c.sample_id,
  'core_added'::public.custody_event_type,
  s.collected_by_user_id,
  s.owner_lab_id,
  c.created_at,
  c.notes,
  'core',
  c.id,
  'backfill',
  'backfill:core:' || c.id::text,
  jsonb_build_object('latitude', c.latitude, 'longitude', c.longitude, 'backfill', true),
  'Backfilled core_added event'
FROM public.sample_cores c
JOIN public.samples s ON s.id = c.sample_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.sample_custody_events e
  WHERE e.idempotency_key = 'backfill:core:' || c.id::text
);

-- 7f. Slide events
INSERT INTO public.sample_custody_events (
  sample_id, event_type, actor_user_id, actor_lab_id,
  occurred_at, entity_type, entity_id, source_system,
  idempotency_key, payload, notes
)
SELECT
  sl.sample_id,
  'slide_created'::public.custody_event_type,
  s.collected_by_user_id,
  s.owner_lab_id,
  sl.created_at,
  'slide',
  sl.id,
  'backfill',
  'backfill:slide:' || sl.id::text,
  jsonb_build_object('slide_number', sl.slide_number, 'backfill', true),
  'Backfilled slide_created event'
FROM public.slides sl
JOIN public.samples s ON s.id = sl.sample_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.sample_custody_events e
  WHERE e.idempotency_key = 'backfill:slide:' || sl.id::text
);

-- 7g. Media events
INSERT INTO public.sample_custody_events (
  sample_id, event_type, actor_user_id, actor_lab_id,
  occurred_at, entity_type, entity_id, source_system,
  idempotency_key, payload, notes
)
SELECT
  f.sample_id,
  'media_delivered'::public.custody_event_type,
  s.collected_by_user_id,
  s.owner_lab_id,
  m.created_at,
  'media',
  m.id,
  'backfill',
  'backfill:media:' || m.id::text,
  jsonb_build_object('bucket', m.bucket, 'path', m.path, 'backfill', true),
  'Backfilled media_delivered event'
FROM public.sample_frame_media m
JOIN public.frames f ON f.id = m.frame_id
JOIN public.samples s ON s.id = f.sample_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.sample_custody_events e
  WHERE e.idempotency_key = 'backfill:media:' || m.id::text
);

-- Collector presence is enforced by the backend/service on new writes; no DB
-- CHECK here so a mixed deploy cannot break older clients mid-rollout.

