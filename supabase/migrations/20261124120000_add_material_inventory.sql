-- Migration: Compost Materials Inventory + volume-based batch builder
-- Date: 2026-11-24
-- Purpose: Let users catalogue raw compost feedstocks (volume, weight, or piece
--          counts), convert everything to US 5-gallon bucket equivalents, and
--          build a pile from inventory when the 50-bucket guideline is met.
--
-- Core concepts:
--   - 1 US 5-gallon bucket = 18.927 L = 0.018927 m3
--   - Inventory is a fractional bucket ledger. Lots never need to be a whole
--     bucket; a Hi-N bucket can be composed of many lots (melon rinds + salad
--     waste + grass + produce waste).
--   - The 10-bucket guideline (1 Hi-N / 3 Green / 6 Woody) is a soft guideline.
--     Actual allocations are adjusted from C:N and historical outcomes.
--   - Batch telemetry is stored so MBG can learn which allocations produce the
--     best thermophilic heat, fastest finish, and highest success rate.
--
-- Objects created:
--   public.material_definitions
--   public.material_inventory
--   public.compost_inventory_settings
--   public.compost_volume_templates
--   public.inventory_batches
--   public.inventory_batch_items
--   RPCs: build_pile_from_inventory, consume_inventory_lots,
--          record_batch_outcome
--   Activity enum values

BEGIN;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. material_definitions — reusable catalogue of material types
--    user_id NULL = system/global definition visible to all users
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.material_definitions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  material_name      TEXT NOT NULL,
  material_category  public.pile_material_category NOT NULL,
  cn_ratio           NUMERIC CHECK (cn_ratio IS NULL OR cn_ratio > 0),
  description        TEXT,
  default_unit       TEXT NOT NULL DEFAULT 'bucket',
  density_kg_per_m3  NUMERIC CHECK (density_kg_per_m3 IS NULL OR density_kg_per_m3 > 0),
  volume_per_piece_m3 NUMERIC CHECK (volume_per_piece_m3 IS NULL OR volume_per_piece_m3 > 0),
  piece_label        TEXT,
  confidence         NUMERIC CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  is_template        BOOLEAN NOT NULL DEFAULT false,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE  public.material_definitions IS 'Reusable material catalogue for compost inventory. user_id NULL = system template definition.';
COMMENT ON COLUMN public.material_definitions.density_kg_per_m3 IS 'Bulk density used to convert weight input to volume. NULL = estimate from category default.';
COMMENT ON COLUMN public.material_definitions.volume_per_piece_m3 IS 'Approx volume of one piece (e.g. one melon rind) for piece-count input.';
COMMENT ON COLUMN public.material_definitions.piece_label IS 'Human label for the piece unit, e.g. rind, leaf, shell.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_material_definitions_user_name
  ON public.material_definitions (user_id, lower(material_name))
  WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_material_definitions_template_name
  ON public.material_definitions (lower(material_name))
  WHERE user_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_material_definitions_category
  ON public.material_definitions (material_category);
CREATE INDEX IF NOT EXISTS idx_material_definitions_user
  ON public.material_definitions (user_id);

ALTER TABLE public.material_definitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS material_definitions_select_global ON public.material_definitions;
CREATE POLICY material_definitions_select_global ON public.material_definitions
  FOR SELECT TO authenticated
  USING (user_id IS NULL);

DROP POLICY IF EXISTS material_definitions_select_own ON public.material_definitions;
CREATE POLICY material_definitions_select_own ON public.material_definitions
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS material_definitions_insert_own ON public.material_definitions;
CREATE POLICY material_definitions_insert_own ON public.material_definitions
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS material_definitions_update_own ON public.material_definitions;
CREATE POLICY material_definitions_update_own ON public.material_definitions
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS material_definitions_delete_own ON public.material_definitions;
CREATE POLICY material_definitions_delete_own ON public.material_definitions
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. material_inventory — actual lots the user physically has
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.material_inventory (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  material_definition_id UUID REFERENCES public.material_definitions(id) ON DELETE SET NULL,

  material_name         TEXT NOT NULL,
  material_category     public.pile_material_category NOT NULL,
  cn_ratio              NUMERIC CHECK (cn_ratio IS NULL OR cn_ratio > 0),

  amount                NUMERIC NOT NULL CHECK (amount >= 0),
  unit                  TEXT NOT NULL,
  piece_count           NUMERIC CHECK (piece_count IS NULL OR piece_count >= 0),

  volume_m3             NUMERIC CHECK (volume_m3 IS NULL OR volume_m3 > 0),
  bucket_equiv          NUMERIC CHECK (bucket_equiv IS NULL OR bucket_equiv >= 0),
  mass_kg               NUMERIC CHECK (mass_kg IS NULL OR mass_kg >= 0),
  mass_is_estimate      BOOLEAN NOT NULL DEFAULT false,
  density_used          NUMERIC,
  piece_volume_m3       NUMERIC,
  effective_category    TEXT NOT NULL DEFAULT 'Greens',
  effective_weight      NUMERIC NOT NULL DEFAULT 1,

  moisture_state        TEXT NOT NULL DEFAULT 'fresh'
                        CHECK (moisture_state IN ('wet', 'fresh', 'dry', 'very_dry')),
  readiness             TEXT NOT NULL DEFAULT 'ready'
                        CHECK (readiness IN ('needs_dry_down', 'ready', 'processed')),
  source                TEXT CHECK (source IN ('kitchen', 'garden', 'farm', 'purchased', 'other')),
  location              TEXT,
  facility_id           UUID REFERENCES public.facilities(id) ON DELETE SET NULL,
  collected_at          TIMESTAMPTZ,
  notes                 TEXT,
  photo_url             TEXT,

  status                TEXT NOT NULL DEFAULT 'available'
                        CHECK (status IN ('available', 'reserved', 'consumed', 'discarded')),

  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE  public.material_inventory IS 'Physical feedstock lots on hand. All inputs are normalized to bucket equivalents for pile planning.';
COMMENT ON COLUMN public.material_inventory.bucket_equiv IS 'US 5-gallon bucket equivalents: volume_m3 / 0.018927.';
COMMENT ON COLUMN public.material_inventory.effective_category IS 'Heat-adjusted effective category (hot greens can count toward Hi-Nitrogen; cool greens toward Woody).';
COMMENT ON COLUMN public.material_inventory.mass_is_estimate IS 'True when weight was converted using a default density instead of a known one.';

CREATE INDEX IF NOT EXISTS idx_material_inventory_user ON public.material_inventory (user_id);
CREATE INDEX IF NOT EXISTS idx_material_inventory_category ON public.material_inventory (material_category);
CREATE INDEX IF NOT EXISTS idx_material_inventory_effective_category ON public.material_inventory (effective_category);
CREATE INDEX IF NOT EXISTS idx_material_inventory_status ON public.material_inventory (status);
CREATE INDEX IF NOT EXISTS idx_material_inventory_readiness ON public.material_inventory (readiness);
CREATE INDEX IF NOT EXISTS idx_material_inventory_collected_at ON public.material_inventory (collected_at);

ALTER TABLE public.material_inventory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS material_inventory_select_own ON public.material_inventory;
CREATE POLICY material_inventory_select_own ON public.material_inventory
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS material_inventory_insert_own ON public.material_inventory;
CREATE POLICY material_inventory_insert_own ON public.material_inventory
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS material_inventory_update_own ON public.material_inventory;
CREATE POLICY material_inventory_update_own ON public.material_inventory
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS material_inventory_delete_own ON public.material_inventory;
CREATE POLICY material_inventory_delete_own ON public.material_inventory
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. compost_inventory_settings — per-user batch preferences
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.compost_inventory_settings (
  user_id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  bucket_size_gal      NUMERIC NOT NULL DEFAULT 5,
  target_bucket_count  INT NOT NULL DEFAULT 50 CHECK (target_bucket_count > 0),
  min_batch_buckets    NUMERIC NOT NULL DEFAULT 50 CHECK (min_batch_buckets > 0),
  guideline_hi_n_per_10 INT NOT NULL DEFAULT 1 CHECK (guideline_hi_n_per_10 >= 0),
  guideline_green_per_10 INT NOT NULL DEFAULT 3 CHECK (guideline_green_per_10 >= 0),
  guideline_woody_per_10 INT NOT NULL DEFAULT 6 CHECK (guideline_woody_per_10 >= 0),
  preferred_unit       TEXT NOT NULL DEFAULT 'bucket',
  auto_build_enabled   BOOLEAN NOT NULL DEFAULT false,
  include_needs_dry_down BOOLEAN NOT NULL DEFAULT false,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.compost_inventory_settings IS 'Per-user inventory and batch preferences. The 1/3/6 split is a guideline, not an enforced rule.';

ALTER TABLE public.compost_inventory_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS compost_inventory_settings_select_own ON public.compost_inventory_settings;
CREATE POLICY compost_inventory_settings_select_own ON public.compost_inventory_settings
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS compost_inventory_settings_insert_own ON public.compost_inventory_settings;
CREATE POLICY compost_inventory_settings_insert_own ON public.compost_inventory_settings
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS compost_inventory_settings_update_own ON public.compost_inventory_settings;
CREATE POLICY compost_inventory_settings_update_own ON public.compost_inventory_settings
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS compost_inventory_settings_delete_own ON public.compost_inventory_settings;
CREATE POLICY compost_inventory_settings_delete_own ON public.compost_inventory_settings
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. compost_volume_templates — bucket-based recipe guidelines
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.compost_volume_templates (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  template_name        TEXT NOT NULL,
  template_code        TEXT,
  bucket_size_gal      NUMERIC NOT NULL DEFAULT 5,
  target_bucket_count  INT NOT NULL DEFAULT 50 CHECK (target_bucket_count > 0),
  guideline_hi_n_per_10 INT NOT NULL DEFAULT 1,
  guideline_green_per_10 INT NOT NULL DEFAULT 3,
  guideline_woody_per_10 INT NOT NULL DEFAULT 6,
  target_cn_ratio      NUMERIC NOT NULL DEFAULT 30,
  season_tag           TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  description          TEXT,
  is_template          BOOLEAN NOT NULL DEFAULT false,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.compost_volume_templates IS 'Volume-based compost recipe guidelines. 1/3/6 per 10 buckets is a starting point, adjusted by C:N and outcomes.';

CREATE INDEX IF NOT EXISTS idx_volume_templates_user ON public.compost_volume_templates (user_id);
CREATE INDEX IF NOT EXISTS idx_volume_templates_season ON public.compost_volume_templates USING gin (season_tag);

ALTER TABLE public.compost_volume_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS volume_templates_select_global ON public.compost_volume_templates;
CREATE POLICY volume_templates_select_global ON public.compost_volume_templates
  FOR SELECT TO authenticated USING (user_id IS NULL);

DROP POLICY IF EXISTS volume_templates_select_own ON public.compost_volume_templates;
CREATE POLICY volume_templates_select_own ON public.compost_volume_templates
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS volume_templates_insert_own ON public.compost_volume_templates;
CREATE POLICY volume_templates_insert_own ON public.compost_volume_templates
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS volume_templates_update_own ON public.compost_volume_templates;
CREATE POLICY volume_templates_update_own ON public.compost_volume_templates
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS volume_templates_delete_own ON public.compost_volume_templates;
CREATE POLICY volume_templates_delete_own ON public.compost_volume_templates
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. inventory_batches — a proposed or built batch from inventory
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.inventory_batches (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pile_id               UUID REFERENCES public.piles(id) ON DELETE CASCADE,
  build_id              UUID REFERENCES public.pile_builds(id) ON DELETE SET NULL,
  recipe_id             UUID REFERENCES public.cookbook_recipes(id) ON DELETE SET NULL,

  template_id           UUID REFERENCES public.compost_volume_templates(id) ON DELETE SET NULL,
  bucket_size_gal       NUMERIC NOT NULL DEFAULT 5,
  target_buckets        NUMERIC NOT NULL DEFAULT 50 CHECK (target_buckets > 0),

  total_bucket_equiv    NUMERIC,
  hi_n_buckets          NUMERIC,
  green_buckets         NUMERIC,
  woody_buckets         NUMERIC,
  blended_cn_ratio      NUMERIC,

  baseline_allocation   JSONB,
  actual_allocation     JSONB,
  deviation             JSONB,
  hot_green_weight      NUMERIC,
  cool_green_weight     NUMERIC,
  ambient_temp_f        NUMERIC,
  weather_snapshot      JSONB,

  outcome_peak_temp_f      NUMERIC,
  outcome_days_to_finish   NUMERIC,
  outcome_total_turns      NUMERIC,
  outcome_success_rate     NUMERIC,
  outcome_recorded_at      TIMESTAMPTZ,

  status                TEXT NOT NULL DEFAULT 'proposed'
                        CHECK (status IN ('proposed', 'built', 'cancelled')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.inventory_batches IS 'Proposed/built batches from inventory. Stores allocation deviation and outcome telemetry for recipe calibration.';

CREATE INDEX IF NOT EXISTS idx_inventory_batches_user ON public.inventory_batches (user_id);
CREATE INDEX IF NOT EXISTS idx_inventory_batches_status ON public.inventory_batches (status);
CREATE INDEX IF NOT EXISTS idx_inventory_batches_pile ON public.inventory_batches (pile_id);

ALTER TABLE public.inventory_batches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS inventory_batches_select_own ON public.inventory_batches;
CREATE POLICY inventory_batches_select_own ON public.inventory_batches
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS inventory_batches_insert_own ON public.inventory_batches;
CREATE POLICY inventory_batches_insert_own ON public.inventory_batches
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS inventory_batches_update_own ON public.inventory_batches;
CREATE POLICY inventory_batches_update_own ON public.inventory_batches
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS inventory_batches_delete_own ON public.inventory_batches;
CREATE POLICY inventory_batches_delete_own ON public.inventory_batches
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. inventory_batch_items — provenance per lot in a batch
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.inventory_batch_items (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id      UUID NOT NULL REFERENCES public.inventory_batches(id) ON DELETE CASCADE,
  inventory_id  UUID NOT NULL REFERENCES public.material_inventory(id) ON DELETE CASCADE,
  amount        NUMERIC NOT NULL CHECK (amount > 0),
  unit          TEXT NOT NULL,
  piece_count   NUMERIC,
  bucket_equiv  NUMERIC NOT NULL CHECK (bucket_equiv > 0),
  effective_category TEXT NOT NULL,
  mass_kg       NUMERIC,
  mass_is_estimate BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.inventory_batch_items IS 'Per-inventory-lot provenance for a batch, preserving original unit/piece data while storing bucket equivalents.';

CREATE INDEX IF NOT EXISTS idx_batch_items_batch ON public.inventory_batch_items (batch_id);
CREATE INDEX IF NOT EXISTS idx_batch_items_inventory ON public.inventory_batch_items (inventory_id);

ALTER TABLE public.inventory_batch_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS inventory_batch_items_select_own ON public.inventory_batch_items;
CREATE POLICY inventory_batch_items_select_own ON public.inventory_batch_items
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.inventory_batches b
    WHERE b.id = inventory_batch_items.batch_id AND b.user_id = auth.uid()
  ));

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. updated_at triggers
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.inventory_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS material_definitions_touch_updated_at ON public.material_definitions;
CREATE TRIGGER material_definitions_touch_updated_at
  BEFORE UPDATE ON public.material_definitions
  FOR EACH ROW EXECUTE FUNCTION public.inventory_touch_updated_at();

DROP TRIGGER IF EXISTS material_inventory_touch_updated_at ON public.material_inventory;
CREATE TRIGGER material_inventory_touch_updated_at
  BEFORE UPDATE ON public.material_inventory
  FOR EACH ROW EXECUTE FUNCTION public.inventory_touch_updated_at();

DROP TRIGGER IF EXISTS compost_inventory_settings_touch_updated_at ON public.compost_inventory_settings;
CREATE TRIGGER compost_inventory_settings_touch_updated_at
  BEFORE UPDATE ON public.compost_inventory_settings
  FOR EACH ROW EXECUTE FUNCTION public.inventory_touch_updated_at();

DROP TRIGGER IF EXISTS compost_volume_templates_touch_updated_at ON public.compost_volume_templates;
CREATE TRIGGER compost_volume_templates_touch_updated_at
  BEFORE UPDATE ON public.compost_volume_templates
  FOR EACH ROW EXECUTE FUNCTION public.inventory_touch_updated_at();

DROP TRIGGER IF EXISTS inventory_batches_touch_updated_at ON public.inventory_batches;
CREATE TRIGGER inventory_batches_touch_updated_at
  BEFORE UPDATE ON public.inventory_batches
  FOR EACH ROW EXECUTE FUNCTION public.inventory_touch_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- 8. Seed global material definitions from the BioBalanced C:N reference
-- ─────────────────────────────────────────────────────────────────────────────

INSERT INTO public.material_definitions
  (user_id, material_name, material_category, cn_ratio, description, default_unit,
   density_kg_per_m3, volume_per_piece_m3, piece_label, is_template)
VALUES
  -- Hi-Nitrogen (C:N <= 10)
  (NULL, 'Blood meal', 'Hi-Nitrogen', 5, 'Very hot N source; use sparingly.', 'bucket', 700, NULL, NULL, true),
  (NULL, 'Fish emulsion', 'Hi-Nitrogen', 4, 'Pre-dilute before adding.', 'bucket', 1000, NULL, NULL, true),
  (NULL, 'Fish hydrolysate', 'Hi-Nitrogen', 7, 'More complete nutrition than emulsion.', 'bucket', 1000, NULL, NULL, true),
  (NULL, 'Chicken manure (fresh)', 'Hi-Nitrogen', 7, 'Reduce share in hot weather to prevent overheating.', 'bucket', 900, NULL, NULL, true),
  (NULL, 'Cow manure (fresh)', 'Hi-Nitrogen', 15, 'Reliable mid-range N; excellent starter.', 'bucket', 950, NULL, NULL, true),
  (NULL, 'Pig manure (fresh)', 'Hi-Nitrogen', 10, 'Variable; bedding raises C:N.', 'bucket', 950, NULL, NULL, true),
  (NULL, 'Horse manure', 'Hi-Nitrogen', 15, 'Often contains straw; effective C:N may be higher.', 'bucket', 900, NULL, NULL, true),
  (NULL, 'Rabbit manure', 'Hi-Nitrogen', 25, 'Cooler N source; useful in warm weather blends.', 'bucket', 850, NULL, NULL, true),
  (NULL, 'Goat/sheep manure', 'Hi-Nitrogen', 25, 'Low odour cooler N source.', 'bucket', 850, NULL, NULL, true),
  (NULL, 'Bone meal', 'Hi-Nitrogen', 15, 'Slow-release N background.', 'bucket', 800, NULL, NULL, true),
  (NULL, 'Urine (diluted 10:1)', 'Hi-Nitrogen', 3, 'Effective activator; dilute before adding.', 'bucket', 1000, NULL, NULL, true),
  (NULL, 'Beer mash', 'Hi-Nitrogen', 10, 'Biologically active activator.', 'bucket', 900, NULL, NULL, true),
  (NULL, 'Coffee parchment/chaff', 'Hi-Nitrogen', 10, 'Low C:N; acts like a Hi-N material.', 'bucket', 400, NULL, NULL, true),

  -- Greens (10-60:1)
  (NULL, 'Melon rind', 'Greens', 25, 'Fresh kitchen waste with sap.', 'piece', 600, 0.00075, 'rind', true),
  (NULL, 'Salad waste', 'Greens', 28, 'Mixed fresh salad/vegetable waste.', 'bucket', 500, NULL, NULL, true),
  (NULL, 'Vegetable scraps (fresh)', 'Greens', 28, 'Moist/green kitchen waste; mix with woody material.', 'bucket', 500, NULL, NULL, true),
  (NULL, 'Fruit scraps', 'Greens', 33, 'Attracts pests; bury in pile centre.', 'bucket', 550, NULL, NULL, true),
  (NULL, 'Grass clippings (fresh)', 'Greens', 17, 'Pack loosely and mix with woody material.', 'bucket', 350, NULL, NULL, true),
  (NULL, 'Weeds and green plants', 'Greens', 28, 'Avoid seed-bearing material unless temps confirmed.', 'bucket', 350, NULL, NULL, true),
  (NULL, 'Coffee grounds (spent)', 'Greens', 20, 'Common addition; pH neutralises during composting.', 'bucket', 450, NULL, NULL, true),
  (NULL, 'Seaweed/kelp', 'Greens', 38, 'Excellent mineral diversity; rinse if salt-crusted.', 'bucket', 400, NULL, NULL, true),
  (NULL, 'Alfalfa (nodulated)', 'Greens', 13, 'Excellent activator.', 'bucket', 300, NULL, NULL, true),
  (NULL, 'Clover (nodulated)', 'Greens', 15, 'High biological nitrogen.', 'bucket', 300, NULL, NULL, true),
  (NULL, 'Worm castings', 'Greens', 20, 'Biologically inoculated; good at any stage.', 'bucket', 800, NULL, NULL, true),
  (NULL, 'Finished compost', 'Greens', 35, 'Adds biology; inoculates new piles.', 'bucket', 700, NULL, NULL, true),
  (NULL, 'Spent mushroom substrate', 'Greens', 25, 'Moderate C:N; not a source of diverse compost organisms.', 'bucket', 600, NULL, NULL, true),
  (NULL, 'Soil (topsoil)', 'Greens', 17, 'Adds mineral base and biological diversity.', 'bucket', 1300, NULL, NULL, true),

  -- Woody/browns (>60:1)
  (NULL, 'Brown leaves', 'Woody', 180, 'Most common bulk carbon source; chip for faster breakdown.', 'bucket', 200, NULL, NULL, true),
  (NULL, 'Straw', 'Woody', 80, 'Mix well with N materials; avoid thick layers.', 'bucket', 180, NULL, NULL, true),
  (NULL, 'Hay (legume-dominant)', 'Woody', 30, 'Lower C:N than straw when legume-dominant.', 'bucket', 200, NULL, NULL, true),
  (NULL, 'Pine needles', 'Woody', 150, 'Slightly acidic; slow to break down; small amounts.', 'bucket', 180, NULL, NULL, true),
  (NULL, 'Wood chips', 'Woody', 575, 'Coarser chips last longer; provide air pockets.', 'bucket', 300, NULL, NULL, true),
  (NULL, 'Sawdust', 'Woody', 500, 'Use sparingly; can create dense anaerobic zones.', 'bucket', 250, NULL, NULL, true),
  (NULL, 'Shredded cardboard', 'Woody', 450, 'Remove tape/staples; soak before adding.', 'bucket', 300, NULL, NULL, true),
  (NULL, 'Paper (newsprint/plates)', 'Woody', 135, 'Prefer soy-based inks; avoid glossy/colored.', 'bucket', 250, NULL, NULL, true),
  (NULL, 'Corn stalks', 'Woody', 75, 'Chopped dried stalks; good structural carbon.', 'bucket', 220, NULL, NULL, true),
  (NULL, 'Rice hulls', 'Woody', 130, 'Seed coats only; treat as woody.', 'bucket', 250, NULL, NULL, true),
  (NULL, 'Wood bark', 'Woody', 625, 'Inner to outer bark varies; aromatic compounds slow decomposition.', 'bucket', 350, NULL, NULL, true),
  (NULL, 'Peat moss', 'Woody', 85, 'Variable; requires observation.', 'bucket', 250, NULL, NULL, true),
  (NULL, 'Wood ash', 'Woody', 175, 'High inorganic salts can kill microbes; use sparingly.', 'bucket', 500, NULL, NULL, true),
  (NULL, 'Biochar', 'Woody', 100, 'Pre-charge by soaking in compost tea.', 'bucket', 400, NULL, NULL, true)
ON CONFLICT DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9. Seed the 50-bucket volume template
-- ─────────────────────────────────────────────────────────────────────────────

INSERT INTO public.compost_volume_templates
  (id, user_id, template_name, template_code, bucket_size_gal, target_bucket_count,
   guideline_hi_n_per_10, guideline_green_per_10, guideline_woody_per_10,
   target_cn_ratio, season_tag, description, is_template)
VALUES
  ('00000000-0000-0000-0000-000000000050', NULL,
   'BioBalanced 50-Bucket Volume Template', 'TPL-VOL-50',
   5, 50, 1, 3, 6, 30, '{spring,summer,fall,winter}',
   'Guideline for a 50-bucket pile: 1 Hi-N, 3 Green, 6 Woody per 10 buckets. Adjusted dynamically by C:N and historical outcomes.',
   true)
ON CONFLICT DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 10. Provenance columns on pile_build_ingredients
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.pile_build_ingredients
  ADD COLUMN IF NOT EXISTS inventory_id UUID REFERENCES public.material_inventory(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS original_amount NUMERIC,
  ADD COLUMN IF NOT EXISTS original_unit TEXT,
  ADD COLUMN IF NOT EXISTS bucket_equiv NUMERIC,
  ADD COLUMN IF NOT EXISTS batch_id UUID REFERENCES public.inventory_batches(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.pile_build_ingredients.inventory_id IS 'Inventory lot this ingredient came from, when the build was made from inventory.';
COMMENT ON COLUMN public.pile_build_ingredients.bucket_equiv IS 'Normalized bucket equivalent for inventory-sourced ingredients.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 11. RPC: consume_inventory_lots
--     Atomically decrements/consumes inventory rows for a batch.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.consume_inventory_lots(
  p_user_id UUID,
  p_batch_id UUID
)
RETURNS public.inventory_batches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_batch public.inventory_batches%ROWTYPE;
  v_item  public.inventory_batch_items%ROWTYPE;
  v_lot   public.material_inventory%ROWTYPE;
  v_ratio NUMERIC;
BEGIN
  IF p_user_id IS NULL OR p_batch_id IS NULL THEN
    RAISE EXCEPTION 'consume_inventory_lots: user_id and batch_id are required';
  END IF;

  SELECT * INTO v_batch
  FROM public.inventory_batches
  WHERE id = p_batch_id AND user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'consume_inventory_lots: batch % not found or not owned', p_batch_id
      USING ERRCODE = '42501';
  END IF;

  IF v_batch.status = 'built' THEN
    RETURN v_batch;
  END IF;

  FOR v_item IN
    SELECT * FROM public.inventory_batch_items WHERE batch_id = p_batch_id
  LOOP
    SELECT * INTO v_lot
    FROM public.material_inventory
    WHERE id = v_item.inventory_id AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'consume_inventory_lots: inventory lot % not found', v_item.inventory_id
        USING ERRCODE = '42501';
    END IF;

    IF v_lot.status = 'consumed' THEN
      CONTINUE;
    END IF;

    -- Inventory row amounts are stored in the entered unit; bucket_equiv is the
    -- canonical planning value. Decrement by the batch item's bucket_equiv.
    -- Decrement bucket_equiv and proportionally shrink amount so the original
    -- unit stays meaningful for partially consumed lots.
    IF v_lot.bucket_equiv >= v_item.bucket_equiv AND v_lot.bucket_equiv > 0 THEN
      v_ratio := (v_lot.bucket_equiv - v_item.bucket_equiv) / v_lot.bucket_equiv;
      UPDATE public.material_inventory
      SET amount = v_lot.amount * v_ratio,
          bucket_equiv = v_lot.bucket_equiv - v_item.bucket_equiv,
          piece_count = CASE WHEN v_lot.piece_count IS NOT NULL
                            THEN NULLIF(v_lot.piece_count * v_ratio, 0)
                            ELSE NULL END,
          mass_kg = CASE WHEN v_lot.mass_kg IS NOT NULL
                         THEN NULLIF(v_lot.mass_kg * v_ratio, 0)
                         ELSE NULL END,
          status = CASE WHEN v_lot.bucket_equiv - v_item.bucket_equiv <= 0
                        THEN 'consumed' ELSE 'available' END,
          updated_at = now()
      WHERE id = v_lot.id;
    ELSE
      UPDATE public.material_inventory
      SET amount = 0,
          bucket_equiv = 0,
          piece_count = NULL,
          mass_kg = NULL,
          status = 'consumed',
          updated_at = now()
      WHERE id = v_lot.id;
    END IF;
  END LOOP;

  UPDATE public.inventory_batches
  SET status = 'built', updated_at = now()
  WHERE id = p_batch_id AND user_id = p_user_id
  RETURNING * INTO v_batch;

  RETURN v_batch;
END;
$$;

COMMENT ON FUNCTION public.consume_inventory_lots(UUID, UUID)
IS 'Atomically consumes inventory lots for a batch and marks the batch built.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 12. RPC: build_pile_from_inventory
--     Creates a pile, a build row, ingredient rows, and consumes inventory.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.build_pile_from_inventory(
  p_user_id UUID,
  p_pile_name TEXT,
  p_location TEXT,
  p_description TEXT,
  p_batch_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_batch public.inventory_batches%ROWTYPE;
  v_pile  public.piles%ROWTYPE;
  v_build public.pile_builds%ROWTYPE;
  v_item  public.inventory_batch_items%ROWTYPE;
  v_lot   public.material_inventory%ROWTYPE;
  v_result JSONB;
BEGIN
  IF p_user_id IS NULL OR p_batch_id IS NULL OR p_pile_name IS NULL THEN
    RAISE EXCEPTION 'build_pile_from_inventory: user_id, pile_name, and batch_id are required';
  END IF;

  SELECT * INTO v_batch
  FROM public.inventory_batches
  WHERE id = p_batch_id AND user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'build_pile_from_inventory: batch % not found or not owned', p_batch_id
      USING ERRCODE = '42501';
  END IF;

  IF v_batch.status = 'built' THEN
    RAISE EXCEPTION 'build_pile_from_inventory: batch % already built', p_batch_id
      USING ERRCODE = '23505';
  END IF;

  -- Create the pile.
  INSERT INTO public.piles (user_id, name, location, description)
  VALUES (p_user_id, p_pile_name, p_location, p_description)
  RETURNING * INTO v_pile;

  -- Create the build row.
  INSERT INTO public.pile_builds (
    pile_id, user_id, cookbook_recipe_id, build_name, measurement_unit, build_notes
  ) VALUES (
    v_pile.id, p_user_id, v_batch.recipe_id, 'Inventory batch',
    'bucket', 'Built from inventory batch'
  )
  RETURNING * INTO v_build;

  -- Link the batch to the new pile/build.
  UPDATE public.inventory_batches
  SET pile_id = v_pile.id,
      build_id = v_build.id,
      updated_at = now()
  WHERE id = p_batch_id AND user_id = p_user_id;

  -- Copy batch items into pile_build_ingredients as bucket amounts.
  FOR v_item IN
    SELECT * FROM public.inventory_batch_items WHERE batch_id = p_batch_id
  LOOP
    SELECT * INTO v_lot
    FROM public.material_inventory
    WHERE id = v_item.inventory_id AND user_id = p_user_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'build_pile_from_inventory: inventory lot % not found', v_item.inventory_id
        USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.pile_build_ingredients (
      build_id, user_id, material_name, material_category, amount, unit, notes,
      inventory_id, original_amount, original_unit, bucket_equiv, batch_id
    ) VALUES (
      v_build.id, p_user_id, v_lot.material_name, v_lot.material_category,
      v_item.bucket_equiv, 'bucket', NULL,
      v_item.inventory_id, v_item.amount, v_item.unit, v_item.bucket_equiv, p_batch_id
    );
  END LOOP;

  -- Consume inventory atomically.
  PERFORM public.consume_inventory_lots(p_user_id, p_batch_id);

  -- Nudge pile out of New.
  UPDATE public.piles
  SET current_stage = 'Prep'::public.pile_stage
  WHERE id = v_pile.id AND current_stage = 'New'::public.pile_stage;

  -- Reload pile + batch so the returned JSON reflects the final state.
  SELECT * INTO v_pile FROM public.piles WHERE id = v_pile.id;
  SELECT * INTO v_batch
  FROM public.inventory_batches
  WHERE id = p_batch_id AND user_id = p_user_id;

  SELECT jsonb_build_object(
    'pile', to_jsonb(v_pile),
    'build', to_jsonb(v_build),
    'batch', to_jsonb(v_batch)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.build_pile_from_inventory(UUID, TEXT, TEXT, TEXT, UUID)
IS 'Creates a pile from an inventory batch, copies bucket-normalized ingredients into the build, and consumes the inventory lots.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 13. RPC: record_batch_outcome
--     Fills outcome telemetry from the linked pile/build.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.record_batch_outcome(
  p_user_id UUID,
  p_batch_id UUID
)
RETURNS public.inventory_batches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_batch public.inventory_batches%ROWTYPE;
  v_build public.pile_builds%ROWTYPE;
  v_pile  public.piles%ROWTYPE;
  v_peak  NUMERIC;
  v_turns NUMERIC;
  v_days  NUMERIC;
BEGIN
  SELECT * INTO v_batch
  FROM public.inventory_batches
  WHERE id = p_batch_id AND user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'record_batch_outcome: batch % not found', p_batch_id
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_build
  FROM public.pile_builds
  WHERE id = v_batch.build_id AND user_id = p_user_id;

  IF NOT FOUND THEN
    RETURN v_batch;
  END IF;

  SELECT * INTO v_pile
  FROM public.piles
  WHERE id = v_batch.pile_id AND user_id = p_user_id;

  IF NOT FOUND THEN
    RETURN v_batch;
  END IF;

  -- Peak from readings restricted to the build window.
  SELECT MAX(temp_avg_f) INTO v_peak
  FROM (
    SELECT CASE WHEN unit = 'C' THEN (temperature_avg * 9 / 5) + 32
                ELSE temperature_avg END AS temp_avg_f
    FROM public.temperature_readings
    WHERE pile_id = v_pile.id
      AND date >= v_build.started_at
  ) t;

  SELECT COUNT(*) INTO v_turns
  FROM public.pile_turns
  WHERE pile_id = v_pile.id;

  IF v_pile.completed_at IS NOT NULL THEN
    v_days := EXTRACT(EPOCH FROM (v_pile.completed_at - v_build.started_at)) / 86400;
  END IF;

  UPDATE public.inventory_batches
  SET outcome_peak_temp_f    = v_peak,
      outcome_total_turns    = v_turns,
      outcome_days_to_finish = v_days,
      outcome_success_rate   = CASE WHEN v_pile.current_stage = 'Finished' THEN 1 ELSE 0 END,
      outcome_recorded_at    = now(),
      updated_at             = now()
  WHERE id = p_batch_id AND user_id = p_user_id
  RETURNING * INTO v_batch;

  RETURN v_batch;
END;
$$;

COMMENT ON FUNCTION public.record_batch_outcome(UUID, UUID)
IS 'Fills batch outcome telemetry (peak temp, turns, days, success) from linked pile telemetry.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 14. Activity event enum values
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'calendar_event_type') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum
      WHERE enumtypid = 'public.calendar_event_type'::regtype
        AND enumlabel = 'MATERIAL_INVENTORY_ADDED'
    ) THEN
      ALTER TYPE public.calendar_event_type ADD VALUE 'MATERIAL_INVENTORY_ADDED';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum
      WHERE enumtypid = 'public.calendar_event_type'::regtype
        AND enumlabel = 'INVENTORY_BATCH_READY'
    ) THEN
      ALTER TYPE public.calendar_event_type ADD VALUE 'INVENTORY_BATCH_READY';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum
      WHERE enumtypid = 'public.calendar_event_type'::regtype
        AND enumlabel = 'INVENTORY_BATCH_BUILT'
    ) THEN
      ALTER TYPE public.calendar_event_type ADD VALUE 'INVENTORY_BATCH_BUILT';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum
      WHERE enumtypid = 'public.calendar_event_type'::regtype
        AND enumlabel = 'MATERIAL_CONSUMED'
    ) THEN
      ALTER TYPE public.calendar_event_type ADD VALUE 'MATERIAL_CONSUMED';
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'calendar_event_entity_type') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum
      WHERE enumtypid = 'public.calendar_event_entity_type'::regtype
        AND enumlabel = 'MATERIAL_INVENTORY'
    ) THEN
      ALTER TYPE public.calendar_event_entity_type ADD VALUE 'MATERIAL_INVENTORY';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum
      WHERE enumtypid = 'public.calendar_event_entity_type'::regtype
        AND enumlabel = 'INVENTORY_BATCH'
    ) THEN
      ALTER TYPE public.calendar_event_entity_type ADD VALUE 'INVENTORY_BATCH';
    END IF;
  END IF;
END;
$$;

COMMIT;

-- Retrigger note: migration re-push test (2026-11-30)
