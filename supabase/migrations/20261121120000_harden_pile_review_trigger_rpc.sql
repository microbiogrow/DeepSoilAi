-- Revoke anon/authenticated direct RPC execution from the pile-review trigger helper.
-- Trigger execution still works; backend writes use service_role.
REVOKE EXECUTE ON FUNCTION public.prevent_unauthorized_pile_review_changes()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.prevent_unauthorized_pile_review_changes()
TO service_role;
