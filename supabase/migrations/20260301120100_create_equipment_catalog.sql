-- Migration: Create equipment catalog schema for public recommendations and admin CMS editing

-- Ensure updated_at helper exists
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.equipment_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    icon TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    hero_image_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT equipment_categories_name_not_empty CHECK (length(trim(name)) > 0),
    CONSTRAINT equipment_categories_slug_not_empty CHECK (length(trim(slug)) > 0)
);

CREATE TABLE IF NOT EXISTS public.equipment_subcategories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES public.equipment_categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT equipment_subcategories_name_not_empty CHECK (length(trim(name)) > 0),
    CONSTRAINT equipment_subcategories_slug_not_empty CHECK (length(trim(slug)) > 0),
    CONSTRAINT equipment_subcategories_unique_per_category UNIQUE (category_id, slug)
);

CREATE TABLE IF NOT EXISTS public.equipment_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subcategory_id UUID NOT NULL REFERENCES public.equipment_subcategories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    brand TEXT,
    model TEXT,
    description TEXT,
    specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
    why_we_recommend TEXT,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    price_range TEXT,
    purchase_url TEXT,
    affiliate_url TEXT,
    affiliate_partner TEXT,
    image_path TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT equipment_products_name_not_empty CHECK (length(trim(name)) > 0)
);

CREATE TABLE IF NOT EXISTS public.equipment_product_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.equipment_products(id) ON DELETE CASCADE,
    image_path TEXT NOT NULL,
    alt_text TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.equipment_guides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID REFERENCES public.equipment_categories(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    summary TEXT,
    content TEXT NOT NULL,
    hero_image_path TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT equipment_guides_title_not_empty CHECK (length(trim(title)) > 0),
    CONSTRAINT equipment_guides_slug_not_empty CHECK (length(trim(slug)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_equipment_categories_is_active ON public.equipment_categories(is_active);
CREATE INDEX IF NOT EXISTS idx_equipment_categories_display_order ON public.equipment_categories(display_order);

CREATE INDEX IF NOT EXISTS idx_equipment_subcategories_category_id ON public.equipment_subcategories(category_id);
CREATE INDEX IF NOT EXISTS idx_equipment_subcategories_is_active ON public.equipment_subcategories(is_active);
CREATE INDEX IF NOT EXISTS idx_equipment_subcategories_display_order ON public.equipment_subcategories(display_order);

CREATE INDEX IF NOT EXISTS idx_equipment_products_subcategory_id ON public.equipment_products(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_equipment_products_is_active ON public.equipment_products(is_active);
CREATE INDEX IF NOT EXISTS idx_equipment_products_is_required ON public.equipment_products(is_required);
CREATE INDEX IF NOT EXISTS idx_equipment_products_is_featured ON public.equipment_products(is_featured);
CREATE INDEX IF NOT EXISTS idx_equipment_products_display_order ON public.equipment_products(display_order);

CREATE INDEX IF NOT EXISTS idx_equipment_product_images_product_id ON public.equipment_product_images(product_id);
CREATE INDEX IF NOT EXISTS idx_equipment_product_images_is_primary ON public.equipment_product_images(is_primary);

CREATE INDEX IF NOT EXISTS idx_equipment_guides_category_id ON public.equipment_guides(category_id);
CREATE INDEX IF NOT EXISTS idx_equipment_guides_is_published ON public.equipment_guides(is_published);
CREATE INDEX IF NOT EXISTS idx_equipment_guides_display_order ON public.equipment_guides(display_order);

DROP TRIGGER IF EXISTS trigger_equipment_categories_updated_at ON public.equipment_categories;
CREATE TRIGGER trigger_equipment_categories_updated_at
    BEFORE UPDATE ON public.equipment_categories
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_equipment_subcategories_updated_at ON public.equipment_subcategories;
CREATE TRIGGER trigger_equipment_subcategories_updated_at
    BEFORE UPDATE ON public.equipment_subcategories
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_equipment_products_updated_at ON public.equipment_products;
CREATE TRIGGER trigger_equipment_products_updated_at
    BEFORE UPDATE ON public.equipment_products
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_equipment_guides_updated_at ON public.equipment_guides;
CREATE TRIGGER trigger_equipment_guides_updated_at
    BEFORE UPDATE ON public.equipment_guides
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.equipment_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_guides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "equipment_categories_public_read" ON public.equipment_categories;
CREATE POLICY "equipment_categories_public_read" ON public.equipment_categories
    FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "equipment_subcategories_public_read" ON public.equipment_subcategories;
CREATE POLICY "equipment_subcategories_public_read" ON public.equipment_subcategories
    FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "equipment_products_public_read" ON public.equipment_products;
CREATE POLICY "equipment_products_public_read" ON public.equipment_products
    FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "equipment_product_images_public_read" ON public.equipment_product_images;
CREATE POLICY "equipment_product_images_public_read" ON public.equipment_product_images
    FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "equipment_guides_public_read" ON public.equipment_guides;
CREATE POLICY "equipment_guides_public_read" ON public.equipment_guides
    FOR SELECT USING (is_published = TRUE);

DROP POLICY IF EXISTS "equipment_categories_admin_manage" ON public.equipment_categories;
CREATE POLICY "equipment_categories_admin_manage" ON public.equipment_categories
    FOR ALL
    USING (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.user_role = 'admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.user_role = 'admin'
        )
    );

DROP POLICY IF EXISTS "equipment_subcategories_admin_manage" ON public.equipment_subcategories;
CREATE POLICY "equipment_subcategories_admin_manage" ON public.equipment_subcategories
    FOR ALL
    USING (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.user_role = 'admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.user_role = 'admin'
        )
    );

DROP POLICY IF EXISTS "equipment_products_admin_manage" ON public.equipment_products;
CREATE POLICY "equipment_products_admin_manage" ON public.equipment_products
    FOR ALL
    USING (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.user_role = 'admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.user_role = 'admin'
        )
    );

DROP POLICY IF EXISTS "equipment_product_images_admin_manage" ON public.equipment_product_images;
CREATE POLICY "equipment_product_images_admin_manage" ON public.equipment_product_images
    FOR ALL
    USING (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.user_role = 'admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.user_role = 'admin'
        )
    );

DROP POLICY IF EXISTS "equipment_guides_admin_manage" ON public.equipment_guides;
CREATE POLICY "equipment_guides_admin_manage" ON public.equipment_guides
    FOR ALL
    USING (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.user_role = 'admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.user_role = 'admin'
        )
    );

GRANT SELECT ON public.equipment_categories TO anon, authenticated;
GRANT SELECT ON public.equipment_subcategories TO anon, authenticated;
GRANT SELECT ON public.equipment_products TO anon, authenticated;
GRANT SELECT ON public.equipment_product_images TO anon, authenticated;
GRANT SELECT ON public.equipment_guides TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.equipment_categories TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.equipment_subcategories TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.equipment_products TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.equipment_product_images TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.equipment_guides TO authenticated;

COMMENT ON TABLE public.equipment_categories IS 'Top-level product recommendation categories for DeepSoilAI equipment hub.';
COMMENT ON TABLE public.equipment_subcategories IS 'Second-level grouping within equipment categories.';
COMMENT ON TABLE public.equipment_products IS 'Recommended tools and equipment products with specs and purchase links.';
COMMENT ON TABLE public.equipment_product_images IS 'Image gallery metadata for recommended equipment products.';
COMMENT ON TABLE public.equipment_guides IS 'Instructional protocol and setup guides for getting started quickly.';
