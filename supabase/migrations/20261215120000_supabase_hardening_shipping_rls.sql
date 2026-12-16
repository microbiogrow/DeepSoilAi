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

-- spatial_ref_sys is owned by supabase_admin (the PostGIS extension owner), so
-- a migration run as postgres cannot enable RLS or revoke its grants. Try, but
-- do not fail the migration; the owner/dashboard SQL is still required.
DO $$
BEGIN
  ALTER TABLE public.spatial_ref_sys ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS spatial_ref_sys_read ON public.spatial_ref_sys;
  CREATE POLICY spatial_ref_sys_read
    ON public.spatial_ref_sys
    FOR SELECT TO anon, authenticated
    USING (true);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'spatial_ref_sys RLS enable/policy skipped: %', SQLERRM;
END $$;

-- Effective only when run as the table owner (supabase_admin). Under the
-- postgres migration role these REVOKEs are no-ops; use dashboard/owner SQL
-- to make them stick.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.spatial_ref_sys
  FROM anon, authenticated, PUBLIC;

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
-- st_estimatedextent overloads are owned by supabase_admin; these revokes are
-- no-ops under the postgres migration role and need owner/dashboard SQL.
REVOKE EXECUTE ON FUNCTION public.st_estimatedextent(text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.st_estimatedextent(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.st_estimatedextent(text, text, text, boolean) FROM PUBLIC, anon, authenticated;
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
GRANT EXECUTE ON FUNCTION public.st_estimatedextent(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.st_estimatedextent(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.st_estimatedextent(text, text, text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.sync_profile_token_fields() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Cover every unindexed foreign key with a leading index
-- ---------------------------------------------------------------------------

DO $$
DECLARE r record;
        idxname text;
BEGIN
  FOR r IN
    SELECT c.conname,
           c.conrelid::regclass::text AS tbl,
           a.attname AS col
    FROM pg_constraint c
    JOIN pg_class rel ON rel.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = rel.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
    WHERE c.contype = 'f'
      AND n.nspname = 'public'
      AND NOT EXISTS (
        SELECT 1
        FROM pg_index i
        WHERE i.indrelid = c.conrelid
          AND i.indisvalid
          AND i.indkey[0] = c.conkey[1]
      )
  LOOP
    idxname := r.conname || '_idx';
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %s (%I)', idxname, r.tbl, r.col);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 6. Rewrite auth.<fn>() RLS checks as (select auth.<fn>()) to avoid initplans
-- ---------------------------------------------------------------------------

DO $$
DECLARE r record;
        nq text;
        nc text;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    nq := r.qual;
    nc := r.with_check;

    IF nq IS NOT NULL THEN
      nq := regexp_replace(nq, '(?<!SELECT )(?<!select )auth\.(uid|jwt|role)\(\)', '(select auth.\1())', 'g');
      nq := regexp_replace(nq, 'current_setting\(([^()]*)\)', '(select current_setting(\1))', 'g');
    END IF;

    IF nc IS NOT NULL THEN
      nc := regexp_replace(nc, '(?<!SELECT )(?<!select )auth\.(uid|jwt|role)\(\)', '(select auth.\1())', 'g');
      nc := regexp_replace(nc, 'current_setting\(([^()]*)\)', '(select current_setting(\1))', 'g');
    END IF;

    IF nq IS DISTINCT FROM r.qual AND nq IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON public.%I USING (%s)',
                     r.policyname, r.tablename, nq);
    END IF;

    IF nc IS DISTINCT FROM r.with_check AND nc IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON public.%I WITH CHECK (%s)',
                     r.policyname, r.tablename, nc);
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 7. Remove unnecessary authenticated EXECUTE from sensitive SECURITY DEFINER RPCs
-- ---------------------------------------------------------------------------

REVOKE EXECUTE ON FUNCTION public.credit_tokens_atomic(uuid, integer, text, text, text, text, jsonb) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.build_pile_from_inventory(uuid, text, text, text, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.consume_inventory_lots(uuid, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.record_batch_outcome(uuid, uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.assign_sample_location() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_custody_event_chain() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.refresh_lab_rating() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_profile_token_fields() FROM authenticated;

GRANT EXECUTE ON FUNCTION public.credit_tokens_atomic(uuid, integer, text, text, text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.build_pile_from_inventory(uuid, text, text, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_inventory_lots(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_batch_outcome(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.assign_sample_location() TO service_role;
GRANT EXECUTE ON FUNCTION public.enforce_custody_event_chain() TO service_role;
GRANT EXECUTE ON FUNCTION public.refresh_lab_rating() TO service_role;
GRANT EXECUTE ON FUNCTION public.sync_profile_token_fields() TO service_role;
