-- Create content media library and placement mapping tables

CREATE TABLE IF NOT EXISTS public.content_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    media_type TEXT NOT NULL,
    storage_path TEXT,
    external_url TEXT,
    thumbnail_path TEXT,
    mime_type TEXT,
    file_size BIGINT,
    tags TEXT[] NOT NULL DEFAULT '{}',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'draft',
    uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT content_media_title_not_empty CHECK (length(trim(title)) > 0),
    CONSTRAINT content_media_media_type_check CHECK (media_type IN ('image', 'video', 'animation', 'document')),
    CONSTRAINT content_media_status_check CHECK (status IN ('draft', 'published', 'archived')),
    CONSTRAINT content_media_source_check CHECK (storage_path IS NOT NULL OR external_url IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.content_media_placements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    media_id UUID NOT NULL REFERENCES public.content_media(id) ON DELETE CASCADE,
    placement_key TEXT NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT content_media_placements_key_not_empty CHECK (length(trim(placement_key)) > 0),
    CONSTRAINT content_media_placements_display_order_check CHECK (display_order >= 0)
);

CREATE INDEX IF NOT EXISTS idx_content_media_type_status
    ON public.content_media(media_type, status)
    WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_content_media_tags_gin
    ON public.content_media USING GIN(tags);

CREATE INDEX IF NOT EXISTS idx_content_media_created_at
    ON public.content_media(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_content_media_placements_key
    ON public.content_media_placements(placement_key);

CREATE INDEX IF NOT EXISTS idx_content_media_placements_media_id
    ON public.content_media_placements(media_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_content_media_placements_unique_slot
    ON public.content_media_placements(placement_key, display_order);

DROP TRIGGER IF EXISTS update_content_media_updated_at ON public.content_media;
CREATE TRIGGER update_content_media_updated_at
    BEFORE UPDATE ON public.content_media
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_content_media_placements_updated_at ON public.content_media_placements;
CREATE TRIGGER update_content_media_placements_updated_at
    BEFORE UPDATE ON public.content_media_placements
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.content_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_media_placements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS content_media_public_read ON public.content_media;
CREATE POLICY content_media_public_read ON public.content_media
    FOR SELECT
    USING (status = 'published' AND is_deleted = FALSE);

DROP POLICY IF EXISTS content_media_admin_manage ON public.content_media;
CREATE POLICY content_media_admin_manage ON public.content_media
    FOR ALL
    USING (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
                            AND profiles.user_role::text IN ('admin', 'super_admin')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
                            AND profiles.user_role::text IN ('admin', 'super_admin')
        )
    );

DROP POLICY IF EXISTS content_media_placements_public_read ON public.content_media_placements;
CREATE POLICY content_media_placements_public_read ON public.content_media_placements
    FOR SELECT
    USING (
        is_active = TRUE
        AND EXISTS (
            SELECT 1
            FROM public.content_media cm
            WHERE cm.id = content_media_placements.media_id
              AND cm.status = 'published'
              AND cm.is_deleted = FALSE
        )
    );

DROP POLICY IF EXISTS content_media_placements_admin_manage ON public.content_media_placements;
CREATE POLICY content_media_placements_admin_manage ON public.content_media_placements
    FOR ALL
    USING (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
                            AND profiles.user_role::text IN ('admin', 'super_admin')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
                            AND profiles.user_role::text IN ('admin', 'super_admin')
        )
    );

GRANT SELECT ON public.content_media TO anon, authenticated;
GRANT SELECT ON public.content_media_placements TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.content_media TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.content_media_placements TO authenticated;
