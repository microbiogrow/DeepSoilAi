-- Seed common content media placement keys with deterministic placeholder media.
-- These seeds are draft/inactive so they are visible to admins but do not render publicly.

INSERT INTO public.content_media (
  id,
  title,
  description,
  media_type,
  external_url,
  tags,
  metadata,
  status,
  is_deleted
)
VALUES
  (
    '9e3af219-8f42-4122-a5a4-fde70d6f4f01',
    'Seed Placeholder - Guide Tutorials',
    'Placeholder media record for guide tutorial placement slots.',
    'video',
    'https://example.com/deepsoilai/placeholder-guide-tutorial',
    ARRAY['seed', 'guide', 'tutorial'],
    jsonb_build_object('seeded', true, 'purpose', 'placement-bootstrap'),
    'draft',
    FALSE
  ),
  (
    '9e3af219-8f42-4122-a5a4-fde70d6f4f02',
    'Seed Placeholder - Guide Hero',
    'Placeholder media record for guide hero placement slot.',
    'image',
    'https://example.com/deepsoilai/placeholder-guide-hero',
    ARRAY['seed', 'guide', 'hero'],
    jsonb_build_object('seeded', true, 'purpose', 'placement-bootstrap'),
    'draft',
    FALSE
  ),
  (
    '9e3af219-8f42-4122-a5a4-fde70d6f4f03',
    'Seed Placeholder - Auth Background',
    'Placeholder media record for auth background placement slot.',
    'image',
    'https://example.com/deepsoilai/placeholder-auth-background',
    ARRAY['seed', 'auth', 'background'],
    jsonb_build_object('seeded', true, 'purpose', 'placement-bootstrap'),
    'draft',
    FALSE
  ),
  (
    '9e3af219-8f42-4122-a5a4-fde70d6f4f04',
    'Seed Placeholder - Feature Hero',
    'Placeholder media record for feature hero placement slots.',
    'image',
    'https://example.com/deepsoilai/placeholder-feature-hero',
    ARRAY['seed', 'features', 'hero'],
    jsonb_build_object('seeded', true, 'purpose', 'placement-bootstrap'),
    'draft',
    FALSE
  ),
  (
    '9e3af219-8f42-4122-a5a4-fde70d6f4f05',
    'Seed Placeholder - Marketing Homepage',
    'Placeholder media record for homepage marketing placement slots.',
    'image',
    'https://example.com/deepsoilai/placeholder-marketing-homepage',
    ARRAY['seed', 'marketing', 'homepage'],
    jsonb_build_object('seeded', true, 'purpose', 'placement-bootstrap'),
    'draft',
    FALSE
  ),
  (
    '9e3af219-8f42-4122-a5a4-fde70d6f4f06',
    'Seed Placeholder - Equipment Banner',
    'Placeholder media record for equipment category banner placements.',
    'image',
    'https://example.com/deepsoilai/placeholder-equipment-banner',
    ARRAY['seed', 'equipment', 'banner'],
    jsonb_build_object('seeded', true, 'purpose', 'placement-bootstrap'),
    'draft',
    FALSE
  )
ON CONFLICT (id) DO UPDATE
SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  media_type = EXCLUDED.media_type,
  external_url = EXCLUDED.external_url,
  tags = EXCLUDED.tags,
  metadata = EXCLUDED.metadata,
  status = EXCLUDED.status,
  is_deleted = EXCLUDED.is_deleted,
  deleted_at = NULL,
  updated_at = NOW();

INSERT INTO public.content_media_placements (
  media_id,
  placement_key,
  display_order,
  config,
  is_active
)
VALUES
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f01', 'guide.tutorials.1', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f01', 'guide.tutorials.2', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f01', 'guide.tutorials.3', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f02', 'guide.getting-started.hero', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f03', 'auth.login.background', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f04', 'features.compost-management.hero', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f04', 'features.garden-planning.hero', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f04', 'features.sample-analysis.hero', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f04', 'features.track-and-map.hero', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f05', 'marketing.homepage.hero', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f05', 'marketing.homepage.social-proof', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f05', 'marketing.homepage.cta', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f06', 'equipment.lab-microscopy.banner', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f06', 'equipment.composting.banner', 0, jsonb_build_object('seeded', true), FALSE),
  ('9e3af219-8f42-4122-a5a4-fde70d6f4f06', 'equipment.soil-sampling.banner', 0, jsonb_build_object('seeded', true), FALSE)
ON CONFLICT (placement_key, display_order) DO UPDATE
SET
  media_id = EXCLUDED.media_id,
  config = EXCLUDED.config,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();
