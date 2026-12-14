-- Migration: package-level sample shipping units and shipping packages
--
-- A user may send one or more samples to a marketplace lab in a single package.
-- Shipping is quoted/paid at package level, not per order. Standard sample
-- containers are reusable defaults; users can create custom containers and
-- package boxes. Company-branded boxes can be added later as system defaults.
--
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS public.shipping_unit_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  lab_id UUID REFERENCES public.labs(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  unit_kind TEXT NOT NULL CHECK (unit_kind IN ('sample_container', 'package_box')),
  description TEXT,
  inner_length_cm NUMERIC(8, 2),
  inner_width_cm NUMERIC(8, 2),
  inner_height_cm NUMERIC(8, 2),
  outer_length_cm NUMERIC(8, 2),
  outer_width_cm NUMERIC(8, 2),
  outer_height_cm NUMERIC(8, 2),
  volume_ml NUMERIC(10, 2),
  tare_weight_g NUMERIC(10, 2),
  core_volume_min_ml NUMERIC(10, 2),
  core_volume_max_ml NUMERIC(10, 2),
  core_weight_min_g NUMERIC(10, 2),
  core_weight_max_g NUMERIC(10, 2),
  is_system BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT shipping_unit_volume_range CHECK (
    core_volume_min_ml IS NULL OR core_volume_max_ml IS NULL OR core_volume_min_ml <= core_volume_max_ml
  ),
  CONSTRAINT shipping_unit_weight_range CHECK (
    core_weight_min_g IS NULL OR core_weight_max_g IS NULL OR core_weight_min_g <= core_weight_max_g
  )
);

CREATE INDEX IF NOT EXISTS idx_shipping_units_owner
  ON public.shipping_unit_definitions (owner_user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_shipping_units_kind
  ON public.shipping_unit_definitions (unit_kind, is_active);

CREATE TABLE IF NOT EXISTS public.shipping_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lab_id UUID NOT NULL REFERENCES public.labs(id) ON DELETE RESTRICT,
  package_box_id UUID REFERENCES public.shipping_unit_definitions(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'quoted', 'payment_pending', 'paid', 'labeled', 'cancelled')
  ),
  ship_from JSONB NOT NULL,
  ship_to JSONB NOT NULL,
  parcel JSONB NOT NULL,
  package_tare_weight_g NUMERIC(10, 2) NOT NULL DEFAULT 100,
  quote JSONB,
  quoted_cost_cents INTEGER CHECK (quoted_cost_cents >= 0),
  carrier TEXT,
  service TEXT,
  label_url TEXT,
  tracking_number TEXT,
  payment_intent_id TEXT,
  payment_status TEXT,
  paid_at TIMESTAMPTZ,
  label_created_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shipping_packages_user
  ON public.shipping_packages (farm_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shipping_packages_lab
  ON public.shipping_packages (lab_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shipping_packages_tracking
  ON public.shipping_packages (tracking_number)
  WHERE tracking_number IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.shipping_package_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id UUID NOT NULL REFERENCES public.shipping_packages(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.lab_service_orders(id) ON DELETE CASCADE,
  sample_id UUID REFERENCES public.samples(id) ON DELETE SET NULL,
  shipping_unit_id UUID REFERENCES public.shipping_unit_definitions(id) ON DELETE RESTRICT,
  estimated_weight_g NUMERIC(10, 2) NOT NULL DEFAULT 0,
  actual_weight_g NUMERIC(10, 2),
  core_volume_ml NUMERIC(10, 2),
  core_weight_g NUMERIC(10, 2),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT shipping_package_items_unique_order UNIQUE (order_id)
);

CREATE INDEX IF NOT EXISTS idx_shipping_package_items_package
  ON public.shipping_package_items (package_id);
CREATE INDEX IF NOT EXISTS idx_shipping_package_items_sample
  ON public.shipping_package_items (sample_id);

-- Generic defaults for now. These are not company-branded boxes; they let the
-- system work immediately. Later, real MBG sample boxes can be inserted as
-- system package_box/sample_container defaults.
INSERT INTO public.shipping_unit_definitions (
  name, unit_kind, description,
  inner_length_cm, inner_width_cm, inner_height_cm,
  outer_length_cm, outer_width_cm, outer_height_cm,
  volume_ml, tare_weight_g,
  core_volume_min_ml, core_volume_max_ml,
  core_weight_min_g, core_weight_max_g,
  is_system
)
SELECT * FROM (VALUES
  (
    'Standard 50 mL sample jar', 'sample_container',
    'Generic small sample container',
    4, 4, 6, 5, 5, 7, 50, 20, 10, 50, 15, 75, true
  ),
  (
    'Standard 100 mL sample jar', 'sample_container',
    'Generic medium sample container',
    6, 6, 8, 7, 7, 9, 100, 30, 20, 100, 30, 150, true
  ),
  (
    'Standard 250 mL sample jar', 'sample_container',
    'Generic large sample container',
    8, 8, 10, 9, 9, 11, 250, 50, 50, 250, 75, 375, true
  ),
  (
    'Standard small shipping box', 'package_box',
    'Generic small parcel box',
    NULL, NULL, NULL, 20, 15, 10, NULL, 80, NULL, NULL, NULL, NULL, true
  ),
  (
    'Standard medium shipping box', 'package_box',
    'Generic medium parcel box',
    NULL, NULL, NULL, 30, 20, 15, NULL, 150, NULL, NULL, NULL, NULL, true
  ),
  (
    'Standard large shipping box', 'package_box',
    'Generic large parcel box',
    NULL, NULL, NULL, 40, 30, 20, NULL, 250, NULL, NULL, NULL, NULL, true
  )
) AS defaults
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_unit_definitions d
  WHERE d.name = defaults.column1 AND d.unit_kind = defaults.column2
);

COMMENT ON TABLE public.shipping_unit_definitions IS
  'Reusable sample container and package box definitions with min/max core volume/weight.';
COMMENT ON TABLE public.shipping_packages IS
  'Package-level shipping quote/payment/label for one or more sample orders.';
COMMENT ON TABLE public.shipping_package_items IS
  'Links marketplace orders/samples to a shipping package with estimated/actual weights.';
