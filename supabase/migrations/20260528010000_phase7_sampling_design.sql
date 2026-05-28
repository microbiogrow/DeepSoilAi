-- Phase 7: Sampling design, chain of custody, and lab business
-- CFLP §5.12 (sampling basics), §11.3 (when to sample), §11.4 (advanced design),
-- §11.5 (multiple samples), §11.6 (running a lab / shipping)

-- ─────────────────────────────────────────────────────────────────────────────
-- Enums
-- ─────────────────────────────────────────────────────────────────────────────

-- How the sample was physically collected.
DO $$ BEGIN
  CREATE TYPE public.collection_method AS ENUM (
    'grab',               -- Single undivided grab
    'composite',          -- Multiple subsamples mixed prior to lab §5.12
    'grid',               -- Overlay numbered grids, randomly select 3-5 §5.12
    'plant_based',        -- Halfway between stem and dripline §5.12
    'compost_multilayer', -- Multiple depths/areas within a windrow §5.12
    'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Where within the site a single core was taken.
DO $$ BEGIN
  CREATE TYPE public.sample_core_position AS ENUM (
    'stem_to_dripline',   -- §5.12: halfway between stem and dripline
    'grid_cell',          -- Inside a numbered grid cell §11.4
    'compost_subsample',  -- One subsample within a compost windrow §5.12
    'edge_exclusion',     -- Intentionally taken from a boundary edge per §11.4 step 7
    'custom'              -- Described in notes
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Grid overlay strategy applied to the sampling area.
DO $$ BEGIN
  CREATE TYPE public.grid_strategy AS ENUM (
    'random_grid',            -- Numbered grids, random selection §5.12 / §11.4
    'systematic_grid',        -- Evenly spaced, deterministic
    'plant_representative',   -- Representative plants (≥3) §5.12
    'composite_random',       -- Random composite within boundary
    'custom'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- How the sample reached the lab (CFLP §11.6).
DO $$ BEGIN
  CREATE TYPE public.shipping_method AS ENUM (
    'hand_delivered',  -- Same-day hand delivery — ideal for active soil & liquids
    'same_day',        -- Same-day courier
    'overnight',       -- Overnight mail — acceptable for active soil §11.6
    'two_day',         -- 2-3 day mail — tolerable for finished compost §11.6
    'standard_mail',   -- Standard post — only for finished/dry materials
    'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Extend `samples` with chain-of-custody and sampling-design fields
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.samples
  -- §11.4: mark the boundaries that define this sampling area
  ADD COLUMN IF NOT EXISTS boundary_definition   TEXT,
  -- §5.12 / §11.4: method used to collect the sample
  ADD COLUMN IF NOT EXISTS collection_method     public.collection_method,
  -- §5.12 / §11.4: grid strategy used to select core locations
  ADD COLUMN IF NOT EXISTS grid_strategy         public.grid_strategy,
  -- §11.6: timestamp when the sample physically arrived at the lab
  ADD COLUMN IF NOT EXISTS received_at           TIMESTAMPTZ,
  -- §11.6: how the sample was shipped to the lab
  ADD COLUMN IF NOT EXISTS shipping_method       public.shipping_method,
  -- §11.6: hours elapsed between collection_date and assessment start
  -- NULL = not yet recorded; computed by lab tech or derived from received_at
  ADD COLUMN IF NOT EXISTS time_to_assessment_hours NUMERIC(6, 2)
    CHECK (time_to_assessment_hours IS NULL OR time_to_assessment_hours >= 0);

-- ─────────────────────────────────────────────────────────────────────────────
-- Extend `sample_cores` with per-core physical and design fields
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.sample_cores
  -- §5.12: "top 3 inches / about 8 cm" — record the actual depth used
  ADD COLUMN IF NOT EXISTS depth_cm          NUMERIC(5, 1)
    CHECK (depth_cm IS NULL OR depth_cm > 0),
  -- Physical core tube diameter; useful for volume calculations
  ADD COLUMN IF NOT EXISTS core_diameter_cm  NUMERIC(4, 1)
    CHECK (core_diameter_cm IS NULL OR core_diameter_cm > 0),
  -- §5.12: where within the site this core was taken
  ADD COLUMN IF NOT EXISTS sample_position   public.sample_core_position,
  -- §5.12 / §11.5: replicate number within the sampling design (1..n, typically 3–5)
  ADD COLUMN IF NOT EXISTS replicate_index   SMALLINT
    CHECK (replicate_index IS NULL OR replicate_index >= 1);

-- ─────────────────────────────────────────────────────────────────────────────
-- Indexes
-- ─────────────────────────────────────────────────────────────────────────────

-- Fast lookup of all cores for a given replicate set
CREATE INDEX IF NOT EXISTS idx_sample_cores_replicate
  ON public.sample_cores (sample_id, replicate_index)
  WHERE replicate_index IS NOT NULL;

-- Quickly find samples that have or lack a recorded time-to-assessment
CREATE INDEX IF NOT EXISTS idx_samples_time_to_assessment
  ON public.samples (time_to_assessment_hours)
  WHERE time_to_assessment_hours IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────────────
-- classify_time_to_assessment(p_sample_type, p_hours) → TEXT
--
-- Returns one of: 'acceptable' | 'caution' | 'compromised'
--
-- Thresholds derived from CFLP §11.6:
--   "Finished compost and non-spring soil may tolerate 2-3 day mail;
--    active soil and liquids require same-day or overnight delivery."
--   "Assess samples the day they arrive or the next day."
--
--   • compost_tea_brew / compost_extract (liquids, highly active):
--       ≤ 24 h → acceptable
--       25–48 h → caution
--       > 48 h → compromised
--   • compost / vermicast (finished material):
--       ≤ 48 h → acceptable
--       49–72 h → caution
--       > 72 h → compromised
--   • soil (active biological community):
--       ≤ 24 h → acceptable
--       25–48 h → caution
--       > 48 h → compromised
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.classify_time_to_assessment(
  p_sample_type TEXT,
  p_hours       NUMERIC
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
STRICT
AS $$
  SELECT
    CASE
      WHEN p_sample_type IN ('compost_tea_brew', 'compost_extract') THEN
        CASE
          WHEN p_hours <= 24 THEN 'acceptable'
          WHEN p_hours <= 48 THEN 'caution'
          ELSE                    'compromised'
        END
      WHEN p_sample_type IN ('compost', 'vermicast') THEN
        CASE
          WHEN p_hours <= 48 THEN 'acceptable'
          WHEN p_hours <= 72 THEN 'caution'
          ELSE                    'compromised'
        END
      -- Default: active soil
      ELSE
        CASE
          WHEN p_hours <= 24 THEN 'acceptable'
          WHEN p_hours <= 48 THEN 'caution'
          ELSE                    'compromised'
        END
    END;
$$;
