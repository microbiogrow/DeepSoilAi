-- ============================================================================
-- Migration: Fix infinite recursion across labs / lab_connections /
--            lab_operators RLS policies (and samples lab-operator access)
-- ============================================================================
-- Problem
-- -------
-- The policies created in 20260215001100 cross-reference each other inside
-- their USING / WITH CHECK clauses:
--   * lab_operators_select        -> SELECT ... FROM lab_operators (SELF)
--   * labs_operators_select       -> SELECT ... FROM lab_operators
--   * labs_connected_users_select -> SELECT ... FROM lab_connections
--   * lab_connections_*_select    -> SELECT ... FROM labs / lab_operators
--   * lab_operators_owner_*        -> SELECT ... FROM labs
-- Because each referenced table has RLS enabled, Postgres re-applies the
-- target table's policy to every inner subquery. This forms cycles
--   labs -> lab_connections -> labs
--   labs -> lab_operators  -> labs
--   lab_operators -> lab_operators (self)
-- and Postgres aborts with: "infinite recursion detected in policy for
-- relation lab_operators". This breaks the Samples page and any authenticated
-- query that touches these tables.
--
-- Fix
-- ---
-- Route every cross-table membership check through SECURITY DEFINER helper
-- functions. SECURITY DEFINER runs as the function owner and therefore
-- BYPASSES RLS on the inner tables, breaking every cycle. As a bonus this
-- also fixes a correctness bug: previously a NON-admin operator could not
-- read a connected farmer's lab_connections row (blocked by RLS), so the
-- samples-sharing JOIN silently failed for them. The helper functions make
-- the check authoritative regardless of the caller's direct table access.
--
-- Safe to run: fully idempotent (CREATE OR REPLACE + DROP POLICY IF EXISTS).
-- Prerequisites: tables + base helpers from 20260215001000 / 20260215001100.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. SECURITY DEFINER helper functions (all bypass RLS -> no recursion)
-- ----------------------------------------------------------------------------

-- Operator (or owner) of a lab. Recreated defensively + hardened search_path.
CREATE OR REPLACE FUNCTION public.is_lab_operator(p_user_id UUID, p_lab_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.lab_operators
        WHERE user_id = p_user_id AND lab_id = p_lab_id
    ) OR EXISTS (
        SELECT 1 FROM public.labs
        WHERE id = p_lab_id AND owner_user_id = p_user_id
    );
$$;

-- Owner of a lab.
CREATE OR REPLACE FUNCTION public.is_lab_owner(p_user_id UUID, p_lab_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.labs
        WHERE id = p_lab_id AND owner_user_id = p_user_id
    );
$$;

-- Admin operator of a lab (role = 'admin') OR the lab owner.
CREATE OR REPLACE FUNCTION public.is_lab_admin(p_user_id UUID, p_lab_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.lab_operators
        WHERE user_id = p_user_id AND lab_id = p_lab_id AND role = 'admin'
    ) OR EXISTS (
        SELECT 1 FROM public.labs
        WHERE id = p_lab_id AND owner_user_id = p_user_id
    );
$$;

-- Active connection between a user and a lab. Recreated defensively.
CREATE OR REPLACE FUNCTION public.is_user_connected_to_lab(p_user_id UUID, p_lab_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.lab_connections
        WHERE user_id = p_user_id AND lab_id = p_lab_id AND status = 'active'
    );
$$;

-- Can the operator VIEW a given sample? (honours sample_visibility)
CREATE OR REPLACE FUNCTION public.can_operator_view_sample(
    p_user_id UUID,
    p_sample_owner UUID,
    p_processing_lab UUID
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.lab_operators lo
        JOIN public.lab_connections lc ON lc.lab_id = lo.lab_id
        WHERE lo.user_id = p_user_id
          AND lc.user_id = p_sample_owner
          AND lc.status = 'active'
          AND (lc.sample_visibility = 'all' OR p_processing_lab = lo.lab_id)
    );
$$;

-- Can the operator CLAIM/UPDATE a sample from a connected user? (no visibility gate)
CREATE OR REPLACE FUNCTION public.can_operator_claim_sample(
    p_user_id UUID,
    p_sample_owner UUID
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.lab_operators lo
        JOIN public.lab_connections lc ON lc.lab_id = lo.lab_id
        WHERE lo.user_id = p_user_id
          AND lc.user_id = p_sample_owner
          AND lc.status = 'active'
    );
$$;

-- ----------------------------------------------------------------------------
-- 2. labs policies
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS labs_operators_select ON public.labs;
CREATE POLICY labs_operators_select ON public.labs
    FOR SELECT
    TO authenticated
    USING ( public.is_lab_operator(auth.uid(), labs.id) );

DROP POLICY IF EXISTS labs_connected_users_select ON public.labs;
CREATE POLICY labs_connected_users_select ON public.labs
    FOR SELECT
    TO authenticated
    USING ( public.is_user_connected_to_lab(auth.uid(), labs.id) );

-- ----------------------------------------------------------------------------
-- 3. lab_connections policies
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS lab_connections_lab_admin_select ON public.lab_connections;
CREATE POLICY lab_connections_lab_admin_select ON public.lab_connections
    FOR SELECT
    TO authenticated
    USING ( public.is_lab_admin(auth.uid(), lab_connections.lab_id) );

DROP POLICY IF EXISTS lab_connections_lab_admin_update ON public.lab_connections;
CREATE POLICY lab_connections_lab_admin_update ON public.lab_connections
    FOR UPDATE
    TO authenticated
    USING ( public.is_lab_owner(auth.uid(), lab_connections.lab_id) );

-- ----------------------------------------------------------------------------
-- 4. lab_operators policies
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS lab_operators_select ON public.lab_operators;
CREATE POLICY lab_operators_select ON public.lab_operators
    FOR SELECT
    TO authenticated
    USING (
        -- Fast path: user can always see their own operator rows (no recursion)
        user_id = auth.uid()
        -- Otherwise: operator/owner of this lab via SECURITY DEFINER helper.
        OR public.is_lab_operator(auth.uid(), lab_operators.lab_id)
    );

DROP POLICY IF EXISTS lab_operators_owner_insert ON public.lab_operators;
CREATE POLICY lab_operators_owner_insert ON public.lab_operators
    FOR INSERT
    TO authenticated
    WITH CHECK ( public.is_lab_owner(auth.uid(), lab_operators.lab_id) );

DROP POLICY IF EXISTS lab_operators_owner_update ON public.lab_operators;
CREATE POLICY lab_operators_owner_update ON public.lab_operators
    FOR UPDATE
    TO authenticated
    USING ( public.is_lab_owner(auth.uid(), lab_operators.lab_id) );

DROP POLICY IF EXISTS lab_operators_owner_delete ON public.lab_operators;
CREATE POLICY lab_operators_owner_delete ON public.lab_operators
    FOR DELETE
    TO authenticated
    USING ( public.is_lab_owner(auth.uid(), lab_operators.lab_id) );

-- ----------------------------------------------------------------------------
-- 5. samples policies (lab-operator cross access)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS samples_lab_operator_select ON public.samples;
CREATE POLICY samples_lab_operator_select ON public.samples
    FOR SELECT
    TO authenticated
    USING (
        user_id = auth.uid()
        OR public.can_operator_view_sample(auth.uid(), samples.user_id, samples.processing_lab_id)
    );

DROP POLICY IF EXISTS samples_lab_operator_update ON public.samples;
CREATE POLICY samples_lab_operator_update ON public.samples
    FOR UPDATE
    TO authenticated
    USING (
        user_id = auth.uid()
        OR (
            samples.processing_lab_id IS NOT NULL
            AND public.is_lab_operator(auth.uid(), samples.processing_lab_id)
        )
        OR public.can_operator_claim_sample(auth.uid(), samples.user_id)
    );

-- ============================================================================
-- Verification (run after applying):
--   SELECT policyname, cmd FROM pg_policies
--     WHERE tablename IN ('labs','lab_connections','lab_operators','samples')
--     ORDER BY tablename, policyname;
--   -- Smoke tests (as an authenticated user, none should error):
--   SELECT * FROM public.lab_operators   LIMIT 1;
--   SELECT * FROM public.lab_connections LIMIT 1;
--   SELECT * FROM public.labs            LIMIT 1;
--   SELECT * FROM public.samples         LIMIT 1;
-- ============================================================================
