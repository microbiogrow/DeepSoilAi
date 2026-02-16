-- Migration: Create Labs System for Cloud-Desktop Sample Merge
-- This enables shared lab facilities to process samples for multiple users
-- Labs can be personal (single user with microscope) or commercial (serving many clients)

-- Create lab_status enum for tracking sample processing lifecycle
CREATE TYPE lab_processing_status AS ENUM ('pending', 'in_progress', 'complete');

-- Create lab connection status enum
CREATE TYPE lab_connection_status AS ENUM ('pending', 'active', 'revoked');

-- Create lab operator role enum
CREATE TYPE lab_operator_role AS ENUM ('admin', 'operator');

-- Create sample visibility enum for lab connections
CREATE TYPE lab_sample_visibility AS ENUM ('all', 'explicit');

-- Create entity source enum for tracking origin of slides/frames
CREATE TYPE entity_source AS ENUM ('cloud', 'desktop');

-- ============================================================================
-- LABS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.labs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    invite_code TEXT NOT NULL UNIQUE,
    owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Generate a random 6-character invite code
CREATE OR REPLACE FUNCTION generate_lab_invite_code()
RETURNS TEXT AS $$
DECLARE
    chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- Excluded confusing chars: I, O, 0, 1
    result TEXT := '';
    i INTEGER;
BEGIN
    FOR i IN 1..6 LOOP
        result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
    END LOOP;
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Auto-generate invite code on insert if not provided
CREATE OR REPLACE FUNCTION set_lab_invite_code()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.invite_code IS NULL OR NEW.invite_code = '' THEN
        -- Try up to 10 times to generate a unique code
        FOR i IN 1..10 LOOP
            NEW.invite_code := generate_lab_invite_code();
            IF NOT EXISTS (SELECT 1 FROM public.labs WHERE invite_code = NEW.invite_code) THEN
                EXIT;
            END IF;
        END LOOP;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_labs_set_invite_code
    BEFORE INSERT ON public.labs
    FOR EACH ROW
    EXECUTE FUNCTION set_lab_invite_code();

-- Update updated_at on labs
CREATE TRIGGER tr_labs_updated_at
    BEFORE UPDATE ON public.labs
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX idx_labs_owner ON public.labs(owner_user_id);
CREATE INDEX idx_labs_invite_code ON public.labs(invite_code);

COMMENT ON TABLE public.labs IS 'Lab facilities that can process soil samples for users';
COMMENT ON COLUMN public.labs.invite_code IS '6-character code users enter to connect to this lab';
COMMENT ON COLUMN public.labs.owner_user_id IS 'User who created/owns the lab';

-- ============================================================================
-- LAB CONNECTIONS TABLE (User <-> Lab relationships)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.lab_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    lab_id UUID NOT NULL REFERENCES public.labs(id) ON DELETE CASCADE,
    status lab_connection_status DEFAULT 'active',
    sample_visibility lab_sample_visibility DEFAULT 'all',
    connected_at TIMESTAMPTZ DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, lab_id)
);

CREATE TRIGGER tr_lab_connections_updated_at
    BEFORE UPDATE ON public.lab_connections
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX idx_lab_connections_user ON public.lab_connections(user_id);
CREATE INDEX idx_lab_connections_lab ON public.lab_connections(lab_id);
CREATE INDEX idx_lab_connections_status ON public.lab_connections(status);

COMMENT ON TABLE public.lab_connections IS 'Links users to labs they have connected with';
COMMENT ON COLUMN public.lab_connections.sample_visibility IS 'Controls which samples the lab can see: all or only explicitly shared';

-- ============================================================================
-- LAB OPERATORS TABLE (Lab staff/admins)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.lab_operators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lab_id UUID NOT NULL REFERENCES public.labs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role lab_operator_role DEFAULT 'operator',
    added_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(lab_id, user_id)
);

CREATE TRIGGER tr_lab_operators_updated_at
    BEFORE UPDATE ON public.lab_operators
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX idx_lab_operators_lab ON public.lab_operators(lab_id);
CREATE INDEX idx_lab_operators_user ON public.lab_operators(user_id);

COMMENT ON TABLE public.lab_operators IS 'Staff members who can operate the lab and process samples';
COMMENT ON COLUMN public.lab_operators.role IS 'admin can manage lab settings and operators; operator can only process samples';

-- ============================================================================
-- ADD LAB FIELDS TO SAMPLES TABLE
-- ============================================================================
-- Note: The table may be named 'samples' or 'soil_samples' depending on migration order
-- We'll use DO block to handle both cases

DO $$
BEGIN
    -- Add processing_lab_id
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' AND table_name = 'samples' AND column_name = 'processing_lab_id') THEN
        ALTER TABLE public.samples ADD COLUMN processing_lab_id UUID REFERENCES public.labs(id) ON DELETE SET NULL;
    END IF;
    
    -- Add lab_received_at
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' AND table_name = 'samples' AND column_name = 'lab_received_at') THEN
        ALTER TABLE public.samples ADD COLUMN lab_received_at TIMESTAMPTZ;
    END IF;
    
    -- Add lab_status
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' AND table_name = 'samples' AND column_name = 'lab_status') THEN
        ALTER TABLE public.samples ADD COLUMN lab_status lab_processing_status;
    END IF;
    
    -- Add link_code for direct sample linking (edge cases without full lab connection)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' AND table_name = 'samples' AND column_name = 'link_code') THEN
        ALTER TABLE public.samples ADD COLUMN link_code TEXT UNIQUE;
    END IF;
    
    -- Add desktop_session_id for tracking which desktop session processed the sample
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' AND table_name = 'samples' AND column_name = 'desktop_session_id') THEN
        ALTER TABLE public.samples ADD COLUMN desktop_session_id TEXT;
    END IF;
END $$;

-- Indexes for new sample columns
CREATE INDEX IF NOT EXISTS idx_samples_processing_lab ON public.samples(processing_lab_id);
CREATE INDEX IF NOT EXISTS idx_samples_lab_status ON public.samples(lab_status);
CREATE INDEX IF NOT EXISTS idx_samples_link_code ON public.samples(link_code);

COMMENT ON COLUMN public.samples.processing_lab_id IS 'Lab currently processing this sample';
COMMENT ON COLUMN public.samples.lab_received_at IS 'When the lab claimed/received this sample for processing';
COMMENT ON COLUMN public.samples.lab_status IS 'Processing status at the lab: pending, in_progress, complete';
COMMENT ON COLUMN public.samples.link_code IS 'Optional direct link code for one-off desktop linking without full lab connection';
COMMENT ON COLUMN public.samples.desktop_session_id IS 'Desktop microscope session ID that processed this sample';

-- ============================================================================
-- ADD SOURCE TRACKING TO SLIDES TABLE
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' AND table_name = 'slides' AND column_name = 'source') THEN
        ALTER TABLE public.slides ADD COLUMN source entity_source DEFAULT 'cloud';
    END IF;
    
    -- Add metadata JSONB for desktop-specific fields
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' AND table_name = 'slides' AND column_name = 'metadata') THEN
        ALTER TABLE public.slides ADD COLUMN metadata JSONB DEFAULT '{}';
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_slides_source ON public.slides(source);

COMMENT ON COLUMN public.slides.source IS 'Where this slide was created: cloud (web app) or desktop (microscope system)';
COMMENT ON COLUMN public.slides.metadata IS 'Additional metadata from desktop system';

-- ============================================================================
-- ADD SOURCE TRACKING TO FRAMES TABLE
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' AND table_name = 'sample_analysis_frames' AND column_name = 'source') THEN
        ALTER TABLE public.sample_analysis_frames ADD COLUMN source entity_source DEFAULT 'cloud';
    END IF;
    
    -- Add metadata JSONB for desktop-specific fields (gridPosition, depth_level, image_number)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' AND table_name = 'sample_analysis_frames' AND column_name = 'metadata') THEN
        ALTER TABLE public.sample_analysis_frames ADD COLUMN metadata JSONB DEFAULT '{}';
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_frames_source ON public.sample_analysis_frames(source);

COMMENT ON COLUMN public.sample_analysis_frames.source IS 'Where this frame was created: cloud or desktop';
COMMENT ON COLUMN public.sample_analysis_frames.metadata IS 'Desktop-specific fields: gridPosition, depth_level, image_number, etc.';

-- ============================================================================
-- HELPER FUNCTION: Check if user is connected to lab
-- ============================================================================
CREATE OR REPLACE FUNCTION is_user_connected_to_lab(p_user_id UUID, p_lab_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.lab_connections
        WHERE user_id = p_user_id 
          AND lab_id = p_lab_id 
          AND status = 'active'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- HELPER FUNCTION: Check if user is lab operator
-- ============================================================================
CREATE OR REPLACE FUNCTION is_lab_operator(p_user_id UUID, p_lab_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.lab_operators
        WHERE user_id = p_user_id AND lab_id = p_lab_id
    ) OR EXISTS (
        SELECT 1 FROM public.labs
        WHERE id = p_lab_id AND owner_user_id = p_user_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- HELPER FUNCTION: Get lab's connected user IDs
-- ============================================================================
CREATE OR REPLACE FUNCTION get_lab_connected_users(p_lab_id UUID)
RETURNS SETOF UUID AS $$
BEGIN
    RETURN QUERY
    SELECT user_id FROM public.lab_connections
    WHERE lab_id = p_lab_id AND status = 'active';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- AUTO-CREATE LAB OPERATOR ENTRY FOR OWNER
-- ============================================================================
CREATE OR REPLACE FUNCTION auto_add_lab_owner_as_operator()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.lab_operators (lab_id, user_id, role)
    VALUES (NEW.id, NEW.owner_user_id, 'admin')
    ON CONFLICT (lab_id, user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_labs_auto_add_owner_operator
    AFTER INSERT ON public.labs
    FOR EACH ROW
    EXECUTE FUNCTION auto_add_lab_owner_as_operator();
