-- Phase 8: CFLP/CFLT program — enrollments, sessions completed, MPA attempts,
-- lab-tech certifications, and recertification tracking.
-- CFLP Sections 2–3, Appendix E.

-- ─────────────────────────────────────────────────────────────────────────────
-- Enums
-- ─────────────────────────────────────────────────────────────────────────────

-- Certification types that the platform can issue or track.
DO $$ BEGIN
  CREATE TYPE public.cert_type AS ENUM (
    'CLT',         -- Certified Lab-Technician (primary CFLP credential)
    'CONSULTANT'   -- MBG Certified Consultant (advanced; separate program)
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Lifecycle status of a certification record.
DO $$ BEGIN
  CREATE TYPE public.cert_status AS ENUM (
    'active',    -- Currently valid
    'expired',   -- Past expiry_date; recertification required
    'suspended', -- Suspended by admin
    'revoked'    -- Permanently revoked
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Lifecycle status of an enrollment in the CLP.
DO $$ BEGIN
  CREATE TYPE public.enrollment_status AS ENUM (
    'active',     -- Currently enrolled and within the 3-month window §3.3
    'paused',     -- Approved pause (up to 6 months) §3.3
    'completed',  -- All 8 sessions + MPA passed
    'inactive',   -- Stopped responding / scheduling §3.3
    'withdrawn'   -- Student withdrew
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Skill mastery level per Appendix A (I/W/M columns).
DO $$ BEGIN
  CREATE TYPE public.skill_level AS ENUM (
    'introduced',  -- I: skill has been introduced
    'working',     -- W: student is working toward mastery
    'mastered'     -- M: skill has been mastered
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- cflp_enrollments
-- One row per student enrollment in the CLP.
-- §3.3: complete within 3 months of welcome_letter_sent_at; one pause allowed.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.cflp_enrollments (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- Mentor assigned to this student (§3.2)
  mentor_id             UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status                public.enrollment_status NOT NULL DEFAULT 'active',
  -- Date the welcome email was sent — starts the 3-month completion window (§3.3)
  welcome_letter_sent_at TIMESTAMPTZ,
  -- Hard deadline derived from welcome_letter_sent_at + 90 days
  completion_deadline   TIMESTAMPTZ,
  -- Approved pause: start and expected resume date (§3.3: up to 6 months)
  paused_at             TIMESTAMPTZ,
  pause_resumes_at      TIMESTAMPTZ,
  -- Set when all 8 sessions are done and MPA is passed
  completed_at          TIMESTAMPTZ,
  notes                 TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A student should only have one active enrollment at a time.
CREATE UNIQUE INDEX IF NOT EXISTS idx_cflp_enrollments_active_user
  ON public.cflp_enrollments (user_id)
  WHERE status = 'active';

ALTER TABLE public.cflp_enrollments ENABLE ROW LEVEL SECURITY;

-- Students can read their own enrollment; mentors/admins can read enrollments
-- they are associated with.
CREATE POLICY "Users can view their own enrollment"
  ON public.cflp_enrollments FOR SELECT
  USING (auth.uid() = user_id OR auth.uid() = mentor_id);

CREATE POLICY "Admins can manage all enrollments"
  ON public.cflp_enrollments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.user_role IN ('admin')
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- cflp_sessions_completed
-- One row per CLP session that has been formally completed by the student.
-- Sessions 1–8 map to CFLP manual chapters 5–12.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.cflp_sessions_completed (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL REFERENCES public.cflp_enrollments(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- Session number 1–8 (§3.2: eight one-on-one sessions)
  session_number SMALLINT NOT NULL CHECK (session_number BETWEEN 1 AND 8),
  completed_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Mentor notes from the session
  mentor_notes   TEXT,
  -- Whether the session homework was submitted before the session (§3.4)
  homework_submitted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Each session can only be marked complete once per enrollment.
CREATE UNIQUE INDEX IF NOT EXISTS idx_cflp_sessions_unique
  ON public.cflp_sessions_completed (enrollment_id, session_number);

ALTER TABLE public.cflp_sessions_completed ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own sessions"
  ON public.cflp_sessions_completed FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own sessions"
  ON public.cflp_sessions_completed FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can manage all sessions"
  ON public.cflp_sessions_completed FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.user_role IN ('admin')
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- cflp_skill_checks
-- Tracks Appendix A skill mastery per student (I/W/M per checklist item).
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.cflp_skill_checks (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL REFERENCES public.cflp_enrollments(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- Stable key identifying the checklist item, e.g. 'A1_microscope_parts'
  skill_key     TEXT NOT NULL,
  level         public.skill_level NOT NULL DEFAULT 'introduced',
  -- Optional mentor note on this specific skill
  notes         TEXT,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cflp_skill_unique
  ON public.cflp_skill_checks (enrollment_id, skill_key);

ALTER TABLE public.cflp_skill_checks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own skill checks"
  ON public.cflp_skill_checks FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all skill checks"
  ON public.cflp_skill_checks FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.user_role IN ('admin')
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- mpa_attempts
-- One row per attempt on one MPA part. Appendix E: four parts, each ≥ 90%.
-- §3.5: one free retake; second failure requires re-registration at $210.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.mpa_attempts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL REFERENCES public.cflp_enrollments(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- MPA part 1–4 (Appendix E.1)
  mpa_part      SMALLINT NOT NULL CHECK (mpa_part BETWEEN 1 AND 4),
  -- Attempt number within this part (1 = first, 2 = retake, 3+ = re-registered)
  attempt_number SMALLINT NOT NULL DEFAULT 1 CHECK (attempt_number >= 1),
  -- Score as a percentage (0–100). NULL = in progress / not yet graded.
  score         NUMERIC(5, 2) CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  -- §3.5: requires ≥ 90% to pass
  passed        BOOLEAN GENERATED ALWAYS AS (score >= 90) STORED,
  passed_at     TIMESTAMPTZ, -- set when mentor marks passed
  -- MPA 3: self-recorded video URL (Appendix E.2)
  video_url     TEXT,
  -- MPA 3: MBG DeepSoil.AI .txt export URL (Appendix E.2)
  txt_export_url TEXT,
  -- Mentor unlocked this attempt (§3.5: "Mentor enables the MPA")
  unlocked_by_mentor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  unlocked_at   TIMESTAMPTZ,
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Unique constraint: one attempt_number per part per enrollment.
CREATE UNIQUE INDEX IF NOT EXISTS idx_mpa_attempts_unique
  ON public.mpa_attempts (enrollment_id, mpa_part, attempt_number);

-- Fast lookup of all attempts for a student
CREATE INDEX IF NOT EXISTS idx_mpa_attempts_user
  ON public.mpa_attempts (user_id, mpa_part);

ALTER TABLE public.mpa_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own MPA attempts"
  ON public.mpa_attempts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own MPA attempts"
  ON public.mpa_attempts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins and mentors can manage MPA attempts"
  ON public.mpa_attempts FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.user_role IN ('admin')
    )
    OR auth.uid() = unlocked_by_mentor_id
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- lab_tech_certifications
-- One row per issued certification. A new row is inserted for each
-- recertification cycle (§2.2: first at 6 months, then annually).
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lab_tech_certifications (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  enrollment_id UUID REFERENCES public.cflp_enrollments(id) ON DELETE SET NULL,
  cert_type     public.cert_type NOT NULL DEFAULT 'CLT',
  status        public.cert_status NOT NULL DEFAULT 'active',
  issued_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- §2.2: first recertification 6 months after issued_at; thereafter annually.
  expires_at    TIMESTAMPTZ NOT NULL,
  -- Date when recertification was actually completed (NULL = not yet done)
  recertified_at TIMESTAMPTZ,
  -- §2.1: the Soil Biology Code that unlocks reporting features
  soil_biology_code TEXT UNIQUE,
  -- Public listing enabled (§2.1)
  public_listing BOOLEAN NOT NULL DEFAULT FALSE,
  issued_by_admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Fast lookup of the current active cert for a user
CREATE INDEX IF NOT EXISTS idx_lab_tech_certs_user
  ON public.lab_tech_certifications (user_id, status, expires_at DESC);

ALTER TABLE public.lab_tech_certifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own certifications"
  ON public.lab_tech_certifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all certifications"
  ON public.lab_tech_certifications FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.user_role IN ('admin')
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- DB helper: get_student_program_summary(p_user_id UUID)
--
-- Returns a single JSON document summarising the student's current program
-- state for the Xylo MCP tool and the student dashboard:
--   enrollment status, sessions completed, MPA status per part, active cert.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_student_program_summary(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
  v_enrollment   RECORD;
  v_sessions     JSONB;
  v_mpa          JSONB;
  v_cert         RECORD;
BEGIN
  -- Enrollment
  SELECT * INTO v_enrollment
  FROM public.cflp_enrollments
  WHERE user_id = p_user_id
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_enrollment IS NULL THEN
    RETURN jsonb_build_object('enrolled', FALSE);
  END IF;

  -- Sessions completed (1–8)
  SELECT jsonb_agg(
    jsonb_build_object(
      'session_number', session_number,
      'completed_at',   completed_at,
      'homework_submitted', homework_submitted
    ) ORDER BY session_number
  ) INTO v_sessions
  FROM public.cflp_sessions_completed
  WHERE enrollment_id = v_enrollment.id;

  -- MPA: latest attempt per part
  SELECT jsonb_object_agg(
    mpa_part::TEXT,
    jsonb_build_object(
      'attempt_number',  attempt_number,
      'score',           score,
      'passed',          passed,
      'passed_at',       passed_at,
      'video_url',       video_url,
      'unlocked',        (unlocked_at IS NOT NULL)
    )
  ) INTO v_mpa
  FROM (
    SELECT DISTINCT ON (mpa_part)
      mpa_part, attempt_number, score, passed, passed_at, video_url, unlocked_at
    FROM public.mpa_attempts
    WHERE enrollment_id = v_enrollment.id
    ORDER BY mpa_part, attempt_number DESC
  ) latest;

  -- Active cert
  SELECT * INTO v_cert
  FROM public.lab_tech_certifications
  WHERE user_id = p_user_id
    AND status = 'active'
  ORDER BY expires_at DESC
  LIMIT 1;

  RETURN jsonb_build_object(
    'enrolled',             TRUE,
    'enrollment_id',        v_enrollment.id,
    'enrollment_status',    v_enrollment.status,
    'welcome_sent_at',      v_enrollment.welcome_letter_sent_at,
    'completion_deadline',  v_enrollment.completion_deadline,
    'completed_at',         v_enrollment.completed_at,
    'sessions_completed',   COALESCE(v_sessions, '[]'::JSONB),
    'sessions_count',       (SELECT count(*) FROM public.cflp_sessions_completed WHERE enrollment_id = v_enrollment.id),
    'mpa',                  COALESCE(v_mpa, '{}'::JSONB),
    'certification',        CASE
                              WHEN v_cert IS NULL THEN NULL
                              ELSE jsonb_build_object(
                                'cert_type',        v_cert.cert_type,
                                'status',           v_cert.status,
                                'issued_at',        v_cert.issued_at,
                                'expires_at',       v_cert.expires_at,
                                'recertified_at',   v_cert.recertified_at,
                                'public_listing',   v_cert.public_listing,
                                'soil_biology_code', v_cert.soil_biology_code
                              )
                            END
  );
END;
$$;
