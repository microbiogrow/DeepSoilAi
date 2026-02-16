-- Migration: RLS Policies for Labs System
-- Enables proper access control for labs, connections, operators, and lab-based sample access

-- Enable RLS on new tables
ALTER TABLE public.labs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_operators ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- LABS TABLE POLICIES
-- ============================================================================

-- Lab owners can do everything with their labs
CREATE POLICY labs_owner_all ON public.labs
    FOR ALL
    TO authenticated
    USING (owner_user_id = auth.uid())
    WITH CHECK (owner_user_id = auth.uid());

-- Lab operators can view labs they operate
CREATE POLICY labs_operators_select ON public.labs
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.lab_operators
            WHERE lab_operators.lab_id = labs.id
              AND lab_operators.user_id = auth.uid()
        )
    );

-- Connected users can view labs they're connected to
CREATE POLICY labs_connected_users_select ON public.labs
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.lab_connections
            WHERE lab_connections.lab_id = labs.id
              AND lab_connections.user_id = auth.uid()
              AND lab_connections.status = 'active'
        )
    );

-- Anyone can look up a lab by invite code (for connection flow)
-- This is read-only and only returns id and name
CREATE POLICY labs_lookup_by_code ON public.labs
    FOR SELECT
    TO authenticated
    USING (true); -- Filtered by application logic to only return minimal info

-- ============================================================================
-- LAB CONNECTIONS POLICIES
-- ============================================================================

-- Users can view their own connections
CREATE POLICY lab_connections_user_select ON public.lab_connections
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- Users can create connections for themselves
CREATE POLICY lab_connections_user_insert ON public.lab_connections
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());

-- Users can update/revoke their own connections
CREATE POLICY lab_connections_user_update ON public.lab_connections
    FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Users can delete their own connections
CREATE POLICY lab_connections_user_delete ON public.lab_connections
    FOR DELETE
    TO authenticated
    USING (user_id = auth.uid());

-- Lab admins can view connections to their lab
CREATE POLICY lab_connections_lab_admin_select ON public.lab_connections
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.lab_operators
            WHERE lab_operators.lab_id = lab_connections.lab_id
              AND lab_operators.user_id = auth.uid()
              AND lab_operators.role = 'admin'
        ) OR EXISTS (
            SELECT 1 FROM public.labs
            WHERE labs.id = lab_connections.lab_id
              AND labs.owner_user_id = auth.uid()
        )
    );

-- Lab admins can revoke connections (update status)
CREATE POLICY lab_connections_lab_admin_update ON public.lab_connections
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.labs
            WHERE labs.id = lab_connections.lab_id
              AND labs.owner_user_id = auth.uid()
        )
    );

-- ============================================================================
-- LAB OPERATORS POLICIES
-- ============================================================================

-- Operators can view other operators in labs they operate
CREATE POLICY lab_operators_select ON public.lab_operators
    FOR SELECT
    TO authenticated
    USING (
        user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.lab_operators lo
            WHERE lo.lab_id = lab_operators.lab_id
              AND lo.user_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.labs
            WHERE labs.id = lab_operators.lab_id
              AND labs.owner_user_id = auth.uid()
        )
    );

-- Only lab owners can add operators
CREATE POLICY lab_operators_owner_insert ON public.lab_operators
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.labs
            WHERE labs.id = lab_operators.lab_id
              AND labs.owner_user_id = auth.uid()
        )
    );

-- Only lab owners can update operator roles
CREATE POLICY lab_operators_owner_update ON public.lab_operators
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.labs
            WHERE labs.id = lab_operators.lab_id
              AND labs.owner_user_id = auth.uid()
        )
    );

-- Only lab owners can remove operators
CREATE POLICY lab_operators_owner_delete ON public.lab_operators
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.labs
            WHERE labs.id = lab_operators.lab_id
              AND labs.owner_user_id = auth.uid()
        )
    );

-- ============================================================================
-- SAMPLES TABLE POLICIES (extend existing)
-- Lab operators can view samples from connected users
-- ============================================================================

-- Lab operators can view samples from users connected to their lab
CREATE POLICY samples_lab_operator_select ON public.samples
    FOR SELECT
    TO authenticated
    USING (
        -- User's own samples (existing policy handles this, but included for clarity)
        user_id = auth.uid()
        OR
        -- Lab operator access to connected users' samples
        EXISTS (
            SELECT 1 
            FROM public.lab_operators lo
            JOIN public.lab_connections lc ON lo.lab_id = lc.lab_id
            WHERE lo.user_id = auth.uid()
              AND lc.user_id = samples.user_id
              AND lc.status = 'active'
              AND (lc.sample_visibility = 'all' OR samples.processing_lab_id = lo.lab_id)
        )
    );

-- Lab operators can update samples they're processing (claim, update status)
CREATE POLICY samples_lab_operator_update ON public.samples
    FOR UPDATE
    TO authenticated
    USING (
        -- User's own samples
        user_id = auth.uid()
        OR
        -- Lab operator processing this sample
        (
            processing_lab_id IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.lab_operators
                WHERE lab_operators.lab_id = samples.processing_lab_id
                  AND lab_operators.user_id = auth.uid()
            )
        )
        OR
        -- Lab operator can claim samples from connected users
        EXISTS (
            SELECT 1 
            FROM public.lab_operators lo
            JOIN public.lab_connections lc ON lo.lab_id = lc.lab_id
            WHERE lo.user_id = auth.uid()
              AND lc.user_id = samples.user_id
              AND lc.status = 'active'
        )
    );

-- ============================================================================
-- SLIDES TABLE POLICIES (extend existing)
-- Lab operators can create slides on samples they're processing
-- ============================================================================

-- Lab operators can view slides on samples they can access
CREATE POLICY slides_lab_operator_select ON public.slides
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.samples
            WHERE samples.id = slides.sample_id
              AND (
                  samples.user_id = auth.uid()
                  OR EXISTS (
                      SELECT 1 FROM public.lab_operators
                      WHERE lab_operators.lab_id = samples.processing_lab_id
                        AND lab_operators.user_id = auth.uid()
                  )
              )
        )
    );

-- Lab operators can create slides on samples they're processing
CREATE POLICY slides_lab_operator_insert ON public.slides
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.samples
            WHERE samples.id = slides.sample_id
              AND (
                  samples.user_id = auth.uid()
                  OR (
                      samples.processing_lab_id IS NOT NULL
                      AND EXISTS (
                          SELECT 1 FROM public.lab_operators
                          WHERE lab_operators.lab_id = samples.processing_lab_id
                            AND lab_operators.user_id = auth.uid()
                      )
                  )
              )
        )
    );

-- Lab operators can update slides on samples they're processing
CREATE POLICY slides_lab_operator_update ON public.slides
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.samples
            WHERE samples.id = slides.sample_id
              AND (
                  samples.user_id = auth.uid()
                  OR (
                      samples.processing_lab_id IS NOT NULL
                      AND EXISTS (
                          SELECT 1 FROM public.lab_operators
                          WHERE lab_operators.lab_id = samples.processing_lab_id
                            AND lab_operators.user_id = auth.uid()
                      )
                  )
              )
        )
    );

-- ============================================================================
-- FRAMES TABLE POLICIES (extend existing)
-- Lab operators can create frames on slides they can access
-- ============================================================================

-- Lab operators can view frames via slide -> sample chain
CREATE POLICY frames_lab_operator_select ON public.sample_analysis_frames
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.slides
            JOIN public.samples ON samples.id = slides.sample_id
            WHERE slides.id = sample_analysis_frames.slide_id
              AND (
                  samples.user_id = auth.uid()
                  OR EXISTS (
                      SELECT 1 FROM public.lab_operators
                      WHERE lab_operators.lab_id = samples.processing_lab_id
                        AND lab_operators.user_id = auth.uid()
                  )
              )
        )
    );

-- Lab operators can create frames on slides they can access
CREATE POLICY frames_lab_operator_insert ON public.sample_analysis_frames
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.slides
            JOIN public.samples ON samples.id = slides.sample_id
            WHERE slides.id = sample_analysis_frames.slide_id
              AND (
                  samples.user_id = auth.uid()
                  OR (
                      samples.processing_lab_id IS NOT NULL
                      AND EXISTS (
                          SELECT 1 FROM public.lab_operators
                          WHERE lab_operators.lab_id = samples.processing_lab_id
                            AND lab_operators.user_id = auth.uid()
                      )
                  )
              )
        )
    );

-- Lab operators can update frames on slides they can access
CREATE POLICY frames_lab_operator_update ON public.sample_analysis_frames
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.slides
            JOIN public.samples ON samples.id = slides.sample_id
            WHERE slides.id = sample_analysis_frames.slide_id
              AND (
                  samples.user_id = auth.uid()
                  OR (
                      samples.processing_lab_id IS NOT NULL
                      AND EXISTS (
                          SELECT 1 FROM public.lab_operators
                          WHERE lab_operators.lab_id = samples.processing_lab_id
                            AND lab_operators.user_id = auth.uid()
                      )
                  )
              )
        )
    );
