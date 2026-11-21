-- Critical Supabase security hardening: SECURITY DEFINER RPCs and views.
-- Sensitive RPCs must not be callable by anon/authenticated; backend uses service_role.
-- Views must honor underlying RLS (security_invoker) rather than bypass it.

-- 1. Sensitive SECURITY DEFINER RPCs: remove PUBLIC/anon/authenticated execution.
--    The three stale credit RPCs are revoked here and dropped in the next migration.
REVOKE EXECUTE ON FUNCTION
  public.add_banked_tokens(uuid, integer),
  public.add_credit_transaction(uuid, numeric, character varying, character varying, character varying, jsonb, text, uuid),
  public.increment_banked_tokens(uuid, integer),
  public.increment_knowledge_points(uuid, integer),
  public.get_user_credit_balance(uuid),
  public.get_user_transaction_history(uuid, integer, integer),
  public.get_user_chat_sessions(uuid),
  public.get_student_program_summary(uuid),
  public.log_pile_turn_and_update_pile(uuid, uuid, numeric, timestamptz, timestamptz, text),
  public.log_temperature_reading_and_update_stage(uuid, uuid, numeric, numeric, numeric, date, text),
  public.create_plantings_batch_with_set(uuid, jsonb),
  public.create_single_planting_with_set_logic(uuid, uuid, text, timestamptz, text, text, text, text),
  public.get_lab_connected_users(uuid),
  public.get_plant_set_bed_id(uuid),
  public.get_plant_set_facility_id(uuid),
  public.populate_planting_hierarchy_fks(),
  public.populate_soil_compaction_parent_fks(),
  public.update_sample_custody_projection(),
  public.handle_new_user()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.add_banked_tokens(uuid, integer),
  public.increment_banked_tokens(uuid, integer),
  public.increment_knowledge_points(uuid, integer),
  public.get_user_chat_sessions(uuid),
  public.get_student_program_summary(uuid),
  public.log_pile_turn_and_update_pile(uuid, uuid, numeric, timestamptz, timestamptz, text),
  public.log_temperature_reading_and_update_stage(uuid, uuid, numeric, numeric, numeric, date, text),
  public.create_plantings_batch_with_set(uuid, jsonb),
  public.create_single_planting_with_set_logic(uuid, uuid, text, timestamptz, text, text, text, text),
  public.get_lab_connected_users(uuid),
  public.get_plant_set_bed_id(uuid),
  public.get_plant_set_facility_id(uuid),
  public.populate_planting_hierarchy_fks(),
  public.populate_soil_compaction_parent_fks(),
  public.update_sample_custody_projection(),
  public.handle_new_user()
TO service_role;

-- 2. RLS/frontend helper functions: anon must not call them; authenticated and service_role may.
REVOKE EXECUTE ON FUNCTION
  public.is_lab_admin(uuid, uuid),
  public.is_lab_owner(uuid, uuid),
  public.is_lab_operator(uuid, uuid),
  public.is_user_connected_to_lab(uuid, uuid),
  public.can_operator_view_sample(uuid, uuid, uuid),
  public.can_operator_claim_sample(uuid, uuid)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.is_lab_admin(uuid, uuid),
  public.is_lab_owner(uuid, uuid),
  public.is_lab_operator(uuid, uuid),
  public.is_user_connected_to_lab(uuid, uuid),
  public.can_operator_view_sample(uuid, uuid, uuid),
  public.can_operator_claim_sample(uuid, uuid)
TO authenticated, service_role;

-- 3. match_documents: SECURITY INVOKER; anon can currently call it. Backend/Xylo use service_role.
REVOKE EXECUTE ON FUNCTION public.match_documents(vector, integer, uuid, jsonb)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.match_documents(vector, integer, uuid, jsonb)
TO authenticated, service_role;

-- 4. SECURITY DEFINER views must honor underlying RLS.
ALTER VIEW public.bundle_performance_summary SET (security_invoker = true);
ALTER VIEW public.customer_conversion_summary SET (security_invoker = true);
ALTER VIEW public.sample_core_bounds SET (security_invoker = true);
ALTER VIEW public.pending_pricing_changes SET (security_invoker = true);
ALTER VIEW public.pricing_monitor_dashboard SET (security_invoker = true);

REVOKE SELECT ON
  public.bundle_performance_summary,
  public.customer_conversion_summary,
  public.sample_core_bounds,
  public.pending_pricing_changes,
  public.pricing_monitor_dashboard
FROM PUBLIC, anon;

GRANT SELECT ON
  public.bundle_performance_summary,
  public.customer_conversion_summary,
  public.sample_core_bounds,
  public.pending_pricing_changes,
  public.pricing_monitor_dashboard
TO authenticated, service_role;

-- 5. PostGIS helper functions owned by supabase_admin: remove anon/auth execution.
--    A postgres migration may lack ownership; the DO block logs a notice instead of failing.
DO $$
BEGIN
  REVOKE EXECUTE ON FUNCTION
    public.st_estimatedextent(text, text),
    public.st_estimatedextent(text, text, text),
    public.st_estimatedextent(text, text, text, boolean)
  FROM PUBLIC, anon, authenticated;

  GRANT EXECUTE ON FUNCTION
    public.st_estimatedextent(text, text),
    public.st_estimatedextent(text, text, text),
    public.st_estimatedextent(text, text, text, boolean)
  TO service_role;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'st_estimatedextent grants not hardened: owned by supabase_admin; run manual SQL.';
END $$;

-- 6. spatial_ref_sys: enable RLS + read-only policy, revoke DML from anon/authenticated.
--    Table is owned by supabase_admin, so a postgres migration may lack ownership.
--    The DO block logs a notice instead of failing; manual dashboard SQL is documented.
DO $$
BEGIN
  ALTER TABLE public.spatial_ref_sys ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS spatial_ref_sys_read ON public.spatial_ref_sys;
  CREATE POLICY spatial_ref_sys_read
    ON public.spatial_ref_sys
    FOR SELECT TO anon, authenticated
    USING (true);

  REVOKE ALL ON TABLE public.spatial_ref_sys FROM PUBLIC, anon, authenticated;
  GRANT SELECT ON TABLE public.spatial_ref_sys TO anon, authenticated, service_role;
  GRANT ALL ON TABLE public.spatial_ref_sys TO service_role;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'spatial_ref_sys RLS not applied: table owned by supabase_admin; run manual SQL.';
END $$;
