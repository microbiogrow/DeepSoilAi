-- Migration: Supabase hardening for shipping tables, spatial_ref_sys,
-- mutable search_path functions, and anon SECURITY DEFINER exposure.
--
-- Idempotent: safe to re-run.

-- ---------------------------------------------------------------------------
-- 1. Shipping tables: owner-scoped RLS
-- ---------------------------------------------------------------------------

ALTER TABLE public.shipping_unit_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_package_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shipping_units_select ON public.shipping_unit_definitions;
CREATE POLICY shipping_units_select
  ON public.shipping_unit_definitions
  FOR SELECT TO authenticated
  USING (is_system = true OR owner_user_id = auth.uid());

DROP POLICY IF EXISTS shipping_units_insert ON public.shipping_unit_definitions;
CREATE POLICY shipping_units_insert
  ON public.shipping_unit_definitions
  FOR INSERT TO authenticated
  WITH CHECK (is_system = false AND owner_user_id = auth.uid());

DROP POLICY IF EXISTS shipping_units_update ON public.shipping_unit_definitions;
CREATE POLICY shipping_units_update
  ON public.shipping_unit_definitions
  FOR UPDATE TO authenticated
  USING (is_system = false AND owner_user_id = auth.uid())
  WITH CHECK (is_system = false AND owner_user_id = auth.uid());

DROP POLICY IF EXISTS shipping_units_delete ON public.shipping_unit_definitions;
CREATE POLICY shipping_units_delete
  ON public.shipping_unit_definitions
  FOR DELETE TO authenticated
  USING (is_system = false AND owner_user_id = auth.uid());

DROP POLICY IF EXISTS shipping_packages_select ON public.shipping_packages;
CREATE POLICY shipping_packages_select
  ON public.shipping_packages
  FOR SELECT TO authenticated
  USING (farm_user_id = auth.uid());

DROP POLICY IF EXISTS shipping_packages_insert ON public.shipping_packages;
CREATE POLICY shipping_packages_insert
  ON public.shipping_packages
  FOR INSERT TO authenticated
  WITH CHECK (farm_user_id = auth.uid());

DROP POLICY IF EXISTS shipping_packages_update ON public.shipping_packages;
CREATE POLICY shipping_packages_update
  ON public.shipping_packages
  FOR UPDATE TO authenticated
  USING (farm_user_id = auth.uid())
  WITH CHECK (farm_user_id = auth.uid());

DROP POLICY IF EXISTS shipping_packages_delete ON public.shipping_packages;
CREATE POLICY shipping_packages_delete
  ON public.shipping_packages
  FOR DELETE TO authenticated
  USING (farm_user_id = auth.uid());

DROP POLICY IF EXISTS shipping_items_select ON public.shipping_package_items;
CREATE POLICY shipping_items_select
  ON public.shipping_package_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shipping_packages sp
      WHERE sp.id = package_id AND sp.farm_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS shipping_items_insert ON public.shipping_package_items;
CREATE POLICY shipping_items_insert
  ON public.shipping_package_items
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shipping_packages sp
      WHERE sp.id = package_id AND sp.farm_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS shipping_items_update ON public.shipping_package_items;
CREATE POLICY shipping_items_update
  ON public.shipping_package_items
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shipping_packages sp
      WHERE sp.id = package_id AND sp.farm_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shipping_packages sp
      WHERE sp.id = package_id AND sp.farm_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS shipping_items_delete ON public.shipping_package_items;
CREATE POLICY shipping_items_delete
  ON public.shipping_package_items
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shipping_packages sp
      WHERE sp.id = package_id AND sp.farm_user_id = auth.uid()
    )
  );

REVOKE TRUNCATE ON public.shipping_unit_definitions FROM anon, authenticated;
REVOKE TRUNCATE ON public.shipping_packages FROM anon, authenticated;
REVOKE TRUNCATE ON public.shipping_package_items FROM anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_shipping_units_lab
  ON public.shipping_unit_definitions (lab_id);
CREATE INDEX IF NOT EXISTS idx_shipping_packages_box
  ON public.shipping_packages (package_box_id);
CREATE INDEX IF NOT EXISTS idx_shipping_items_unit
  ON public.shipping_package_items (shipping_unit_id);

-- ---------------------------------------------------------------------------
-- 2. spatial_ref_sys: read-only reference table
-- ---------------------------------------------------------------------------

ALTER TABLE public.spatial_ref_sys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS spatial_ref_sys_read ON public.spatial_ref_sys;
CREATE POLICY spatial_ref_sys_read
  ON public.spatial_ref_sys
  FOR SELECT TO anon, authenticated
  USING (true);

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.spatial_ref_sys
  FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Pin search_path on mutable functions
-- ---------------------------------------------------------------------------

ALTER FUNCTION public.inventory_touch_updated_at()
  SET search_path = public, pg_catalog;
ALTER FUNCTION public.sync_sample_collection_location()
  SET search_path = public, pg_catalog;
ALTER FUNCTION public.enforce_custody_event_chain()
  SET search_path = public, pg_catalog;
ALTER FUNCTION public.assign_sample_location()
  SET search_path = public, pg_catalog;

-- ---------------------------------------------------------------------------
-- 4. Remove anon/PUBLIC EXECUTE from SECURITY DEFINER RPCs
-- ---------------------------------------------------------------------------

REVOKE EXECUTE ON FUNCTION public.assign_sample_location() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.build_pile_from_inventory(uuid, text, text, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.consume_inventory_lots(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.credit_tokens_atomic(uuid, integer, text, text, text, text, jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.enforce_custody_event_chain() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_active_lab_grant(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_service_grant_scope(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.record_batch_outcome(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.refresh_lab_rating() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.st_estimatedextent(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.st_estimatedextent(text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.st_estimatedextent(text, text, text, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.sync_profile_token_fields() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.assign_sample_location() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.build_pile_from_inventory(uuid, text, text, text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.consume_inventory_lots(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.credit_tokens_atomic(uuid, integer, text, text, text, text, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.enforce_custody_event_chain() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_active_lab_grant(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_service_grant_scope(uuid, uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_batch_outcome(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.refresh_lab_rating() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.st_estimatedextent(text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.st_estimatedextent(text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.st_estimatedextent(text, text, text, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_profile_token_fields() TO authenticated, service_role;
