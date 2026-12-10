-- Migration: reviewer program (Phase 4.6b)
--
-- Owners always review their own samples. Reviewing someone else's data
-- requires an approved reviewer: admin, allow-listed, or a lab user who
-- passed the gold set. Qualification is scored per class and kept versioned.
--
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS public.reviewer_allowlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  added_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reviewer_allowlist_identity CHECK (email IS NOT NULL OR user_id IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_reviewer_allowlist_email
  ON public.reviewer_allowlist (lower(email))
  WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviewer_allowlist_user
  ON public.reviewer_allowlist (user_id)
  WHERE user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.reviewer_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lab_id UUID REFERENCES public.labs(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT,
  decided_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.reviewer_applications
  DROP CONSTRAINT IF EXISTS reviewer_applications_status_check;
ALTER TABLE public.reviewer_applications
  ADD CONSTRAINT reviewer_applications_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_reviewer_applications_pending
  ON public.reviewer_applications (user_id)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_reviewer_applications_status
  ON public.reviewer_applications (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.reviewer_credentials (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  tier TEXT NOT NULL DEFAULT 'provisional',
  gold_set_version TEXT,
  qualification_score NUMERIC(5, 2),
  qualified_at TIMESTAMPTZ,
  last_verified_at TIMESTAMPTZ,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.reviewer_credentials
  DROP CONSTRAINT IF EXISTS reviewer_credentials_status_check;
ALTER TABLE public.reviewer_credentials
  ADD CONSTRAINT reviewer_credentials_status_check
  CHECK (status IN ('pending', 'active', 'suspended', 'revoked'));

ALTER TABLE public.reviewer_credentials
  DROP CONSTRAINT IF EXISTS reviewer_credentials_tier_check;
ALTER TABLE public.reviewer_credentials
  ADD CONSTRAINT reviewer_credentials_tier_check
  CHECK (tier IN ('provisional', 'approved', 'admin'));

COMMENT ON TABLE public.reviewer_credentials IS
  'Reviewer eligibility: active = may review cross-tenant data; tier drives export provenance';

CREATE TABLE IF NOT EXISTS public.gold_set_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version TEXT NOT NULL,
  candidate_id UUID NOT NULL REFERENCES public.analysis_candidates(id) ON DELETE CASCADE,
  media_id UUID REFERENCES public.sample_frame_media(id) ON DELETE SET NULL,
  expected_label TEXT NOT NULL,
  expected_role TEXT NOT NULL,
  expected_class TEXT NOT NULL,
  crop_x INTEGER,
  crop_y INTEGER,
  crop_size INTEGER,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT gold_set_items_role_check CHECK (expected_role IN ('positive', 'negative', 'ignore'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_gold_set_items_version_candidate
  ON public.gold_set_items (version, candidate_id);
CREATE INDEX IF NOT EXISTS idx_gold_set_items_version
  ON public.gold_set_items (version);

CREATE TABLE IF NOT EXISTS public.reviewer_qualification_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  score NUMERIC(5, 2) NOT NULL,
  per_class JSONB NOT NULL DEFAULT '{}'::jsonb,
  passed BOOLEAN NOT NULL,
  answers JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reviewer_attempts_user
  ON public.reviewer_qualification_attempts (user_id, created_at DESC);

ALTER TABLE public.reviewer_allowlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviewer_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviewer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gold_set_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviewer_qualification_attempts ENABLE ROW LEVEL SECURITY;

-- Applications: a user may apply and read their own; admins manage all.
DROP POLICY IF EXISTS "Users read own reviewer application" ON public.reviewer_applications;
CREATE POLICY "Users read own reviewer application"
  ON public.reviewer_applications FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users create own reviewer application" ON public.reviewer_applications;
CREATE POLICY "Users create own reviewer application"
  ON public.reviewer_applications FOR INSERT
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins manage reviewer applications" ON public.reviewer_applications;
CREATE POLICY "Admins manage reviewer applications"
  ON public.reviewer_applications FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.user_role IN ('admin', 'super_admin'))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.user_role IN ('admin', 'super_admin'))
  );

-- Credentials: own read; admins manage.
DROP POLICY IF EXISTS "Users read own reviewer credentials" ON public.reviewer_credentials;
CREATE POLICY "Users read own reviewer credentials"
  ON public.reviewer_credentials FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins manage reviewer credentials" ON public.reviewer_credentials;
CREATE POLICY "Admins manage reviewer credentials"
  ON public.reviewer_credentials FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.user_role IN ('admin', 'super_admin'))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.user_role IN ('admin', 'super_admin'))
  );

-- Attempts: own read; admins read.
DROP POLICY IF EXISTS "Users read own qualification attempts" ON public.reviewer_qualification_attempts;
CREATE POLICY "Users read own qualification attempts"
  ON public.reviewer_qualification_attempts FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins read qualification attempts" ON public.reviewer_qualification_attempts;
CREATE POLICY "Admins read qualification attempts"
  ON public.reviewer_qualification_attempts FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.user_role IN ('admin', 'super_admin'))
  );

-- Gold set answers must never be readable by the reviewer. Admin-only; the
-- backend uses the service role for qualification endpoints.
DROP POLICY IF EXISTS "Admins read gold set" ON public.gold_set_items;
CREATE POLICY "Admins read gold set"
  ON public.gold_set_items FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.user_role IN ('admin', 'super_admin'))
  );

DROP POLICY IF EXISTS "Admins manage allowlist" ON public.reviewer_allowlist;
CREATE POLICY "Admins manage allowlist"
  ON public.reviewer_allowlist FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.user_role IN ('admin', 'super_admin'))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.user_role IN ('admin', 'super_admin'))
  );
