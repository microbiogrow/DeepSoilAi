-- Pin search_path on the flagged public app functions owned by postgres.
-- This removes the mutable-search_path advisor findings for app RPCs/triggers.
-- Extension functions owned by supabase_admin (e.g. st_estimatedextent) are skipped.

DO $$
DECLARE
  fn record;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS signature
    FROM pg_proc p
    JOIN pg_roles r ON r.oid = p.proowner
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proconfig IS NULL
      AND r.rolname = 'postgres'
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public', fn.signature);
  END LOOP;
END $$;
