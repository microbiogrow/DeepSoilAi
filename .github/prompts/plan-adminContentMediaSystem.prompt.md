## Plan: Admin Content Media Management System

**TL;DR** — Build a centralized content media library with a hybrid organization model: a flat, tag-based library for browsing/managing, plus a **placements** table that maps media to named page slots for programmatic injection. This follows the proven equipment admin CMS pattern (CRUD routes, Supabase bucket, RLS policies, `adminFetch` API client, shadcn/ui admin page) and extends it to support images, videos (uploaded + YouTube/Vimeo), Lottie animations, and PDFs. Admin users get a full media management dashboard; frontend pages consume media via a `useContentMedia()` hook and a universal `ContentMediaRenderer` component.

**Steps**

### Phase 1: Supabase Artifacts

**1. Create content-media storage bucket migration**
- New file: [supabase/migrations/2026030XXXXX_create_content_media_bucket.sql](supabase/migrations/)
- Use the `INSERT INTO storage.buckets ... ON CONFLICT DO UPDATE` pattern from [20260301120000_create_equipment_media_bucket.sql](supabase/migrations/20260301120000_create_equipment_media_bucket.sql) (per the [storage workaround](documentation/SUPABASE_STORAGE_ISSUE_WORKAROUND.md))
- Set `public = true`, file size limit 524288000 (500MB for videos), allowed MIME types: `image/jpeg, image/png, image/gif, image/webp, image/svg+xml, video/mp4, video/webm, application/json, application/pdf`
- Add storage RLS policies: public SELECT for all, INSERT/UPDATE/DELETE restricted to authenticated users with admin role (following equipment bucket pattern)

**2. Create content_media table migration**
- New file: [supabase/migrations/2026030XXXXX_create_content_media_tables.sql](supabase/migrations/)
- **`content_media`** table:
  - `id` UUID PK, `title` TEXT NOT NULL, `description` TEXT
  - `media_type` TEXT CHECK (`image`, `video`, `animation`, `document`)
  - `storage_path` TEXT (for uploaded files), `external_url` TEXT (for YouTube/Vimeo embeds)
  - `thumbnail_path` TEXT (preview thumbnail in storage)
  - `mime_type` TEXT, `file_size` BIGINT
  - `tags` TEXT[] DEFAULT '{}' (e.g., `{'marketing', 'hero', 'guide'}`)
  - `metadata` JSONB DEFAULT '{}' (alt_text, dimensions, duration, video_id, etc.)
  - `status` TEXT CHECK (`draft`, `published`, `archived`) DEFAULT `draft`
  - `uploaded_by` UUID FK → `profiles.id`
  - `created_at`, `updated_at` TIMESTAMPTZ with auto-update trigger
  - `is_deleted` BOOLEAN DEFAULT FALSE, `deleted_at` TIMESTAMPTZ (soft delete, matching [media_assets](supabase/migrations/20260205101500_create_media_assets_table.sql) pattern)
- **`content_media_placements`** table:
  - `id` UUID PK, `media_id` UUID FK → `content_media.id` ON DELETE CASCADE
  - `placement_key` TEXT NOT NULL (dotted notation: `guide.getting-started.hero`, `auth.login.background`, `features.compost.gallery.1`)
  - `display_order` INT DEFAULT 0, `config` JSONB DEFAULT '{}' (alt_text, caption, sizing hints, link_url)
  - `is_active` BOOLEAN DEFAULT TRUE
  - `created_at`, `updated_at` TIMESTAMPTZ
- Indexes: `content_media(status, media_type)`, `content_media USING GIN(tags)`, `content_media_placements(placement_key)`, unique constraint on `(placement_key, display_order)`
- RLS: Public SELECT on published/active items, admin-only write using the exact [equipment catalog RLS](supabase/migrations/20260301120100_create_equipment_catalog.sql) pattern (`EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND user_role = 'admin')`)
- Grants: `SELECT` to `anon, authenticated`; `INSERT, UPDATE, DELETE` to `authenticated`

### Phase 2: Backend API Routes

**3. Create admin content media routes**
- New file: [deepsoilbackendv4/src/routes/adminContentMediaRoutes.ts](deepsoilbackendv4/src/routes/)
- Follow the exact Express router pattern from [adminEquipmentRoutes.ts](deepsoilbackendv4/src/routes/adminEquipmentRoutes.ts): import `requireAdmin` from [adminAuth.ts](deepsoilbackendv4/src/middleware/adminAuth.ts), Zod validation schemas, `multer` memoryStorage for uploads, Supabase service-role client
- **Media CRUD endpoints:**
  - `GET /` — list all media with query filters: `?type=image&status=published&tag=marketing&search=keyword&page=1&limit=20`
  - `POST /` — create media entry. Accepts `multipart/form-data` with optional file upload. If file provided, upload to `content-media` bucket at `{media_type}/{uuid}-{filename}`, store path; if `external_url` provided, validate and extract metadata (YouTube video ID, thumbnail)
  - `GET /:id` — single entry with placements
  - `PUT /:id` — update metadata (title, description, tags, status, metadata)
  - `DELETE /:id` — soft delete (set `is_deleted = true`), optionally remove from storage
  - `POST /:id/thumbnail` — upload/replace thumbnail (separate endpoint for video/doc previews)
- **Placement endpoints:**
  - `GET /placements` — list placements with filter `?key_prefix=guide.getting-started`
  - `POST /placements` — assign media to a placement key (media_id, placement_key, display_order, config)
  - `PUT /placements/:id` — update placement config/order
  - `DELETE /placements/:id` — remove placement
- **Bulk operations:**
  - `POST /bulk-status` — update status of multiple media items at once
  - `POST /bulk-tag` — add/remove tags from multiple items

**4. Create public content media routes**
- New file: [deepsoilbackendv4/src/routes/contentMediaRoutes.ts](deepsoilbackendv4/src/routes/)
- No auth required (public read)
- `GET /api/content-media` — list published media with type/tag filters
- `GET /api/content-media/:id` — single published item
- `GET /api/content-media/placements/:key` — get all active media for a placement key prefix (e.g., `/placements/guide.getting-started` returns all media placed under that prefix, ordered by `display_order`)

**5. Mount routes in server.ts**
- In [deepsoilbackendv4/src/server.ts](deepsoilbackendv4/src/server.ts), add imports and mount:
  - `app.use('/api/admin/content-media', adminContentMediaRoutes)` (near line 157 with other admin routes)
  - `app.use('/api/content-media', contentMediaRoutes)` (near line 170 with other public routes)

**6. Add Zod validation schemas**
- New file: [deepsoilbackendv4/src/schemas/contentMedia.ts](deepsoilbackendv4/src/schemas/)
- Schemas for: create media, update media, create placement, update placement, query params

### Phase 3: Frontend Admin UI

**7. Create content media API client**
- New file: [frontendv4/src/lib/api/contentMedia.ts](frontendv4/src/lib/api/)
- Follow the exact `publicFetch`/`adminFetch` pattern from [equipment.ts](frontendv4/src/lib/api/equipment.ts)
- Export functions: `listContentMedia()`, `getContentMedia()`, `createContentMedia()`, `updateContentMedia()`, `deleteContentMedia()`, `uploadContentMediaFile()`, `listPlacements()`, `createPlacement()`, `updatePlacement()`, `deletePlacement()`, `getPlacementMedia()`
- File upload uses `FormData` + raw `fetch` (same as `uploadEquipmentProductImage()`)

**8. Create admin content media page**
- New file: [frontendv4/src/app/admin/content-media/page.tsx](frontendv4/src/app/admin/)
- Follow the structure of [admin/equipment/page.tsx](frontendv4/src/app/admin/equipment/page.tsx) but with better component decomposition (avoid 968-line monolith)
- **Tab-based layout** using shadcn `Tabs` component:
  - **Library tab**: Grid of media cards with filters (type dropdown, tag multi-select, status, search). Each card shows thumbnail, title, type badge, tags. Click opens detail panel
  - **Upload tab**: Drag-and-drop zone (`react-dropzone`), metadata form (title, description, media_type, tags, status). For video type, show fields for both file upload and external URL. Preview before save
  - **Placements tab**: Tree/list view of all placement keys. Drag to reorder. Click a placement to see/change which media item it points to. "Add placement" form with key input + media picker
- **Detail/edit panel** (slide-over or modal): Edit metadata, replace file, manage placements for this item, preview media, copy public URL/embed code

**9. Add Content Media card to admin dashboard**
- In [frontendv4/src/app/admin/page.tsx](frontendv4/src/app/admin/page.tsx), add a new card to the grid (after Equipment card) following the existing card pattern:
  - Icon: `ImageIcon` or `Film` from lucide-react, color: `brand-purple`
  - Title: "Content Media"
  - Description: "Upload and manage photos, videos, animations, and documents for guides, marketing pages, and more."
  - Button: `<Link href="/admin/content-media">Manage Media</Link>`
  - Bullets: "• Images & Videos • Lottie Animations • Page Placements"

### Phase 4: Reusable Frontend Components

**10. Create `ContentMediaRenderer` component**
- New file: [frontendv4/src/components/content-media/ContentMediaRenderer.tsx](frontendv4/src/components/content-media/)
- Universal renderer that handles all media types based on `media_type`:
  - `image` → Next.js `<Image>` with responsive sizing, `alt` from metadata
  - `video` (uploaded) → HTML5 `<video>` player with controls
  - `video` (external) → Reuse existing `VideoPlayerModal`/`VideoCard` pattern from [guide page](frontendv4/src/app/guide/page.tsx), extract YouTube/Vimeo ID from URL
  - `animation` → `<Lottie>` from `lottie-react` (already a dependency)
  - `document` → PDF preview with download link
- Props: `media` object, `className`, `size` (thumbnail/medium/full), `onClick`

**11. Create `useContentMedia` hook**
- New file: [frontendv4/src/hooks/useContentMedia.ts](frontendv4/src/hooks/)
- `useContentMedia(placementKey: string)` — fetches media for a placement key prefix via the public API, returns `{ media, loading, error }`
- `useContentMediaLibrary(filters)` — fetches published media library with filters
- Includes SWR-style caching or simple `useState`/`useEffect` with dedup

**12. Create `MediaPicker` component for other admin pages**
- New file: [frontendv4/src/components/admin/MediaPicker.tsx](frontendv4/src/components/admin/)
- Modal dialog that opens the media library in a picker mode
- Props: `onSelect(media)`, `mediaType` filter, `multiple` boolean
- Can be embedded in equipment admin, guide admin, or any future admin page for selecting media from the central library

### Phase 5: Integration with Existing Pages

**13. Update guide page to use CMS-driven content**
- In [frontendv4/src/app/guide/page.tsx](frontendv4/src/app/guide/page.tsx), replace the hardcoded `tutorialVideos` array with a `useContentMedia('guide.tutorials')` call
- Keep existing `VideoCard` and `VideoPlayerModal` components — just change the data source
- Map CMS media items to the same shape: `{ id: media.external_url_video_id, title: media.title, description: media.description, thumbnailUrl: media.thumbnail_url }`

**14. Add equipment admin integration**
- In [frontendv4/src/app/admin/equipment/page.tsx](frontendv4/src/app/admin/equipment/page.tsx), add an optional "Select from Media Library" button alongside the existing direct upload, using the `MediaPicker` component
- Non-breaking: existing direct upload still works; media library is an additional source

**15. Create placement seed data**
- New migration or seed script to pre-populate common placement keys the team will use:
  - `guide.tutorials.{n}` — tutorial video slots
  - `guide.getting-started.hero` — hero image on guide page
  - `auth.login.background` — login page background
  - `features.{feature-name}.hero` — feature page hero images
  - `marketing.homepage.{section}` — homepage sections
  - `equipment.{category}.banner` — equipment category banners

**Verification**
1. Run the Supabase migration locally: `supabase db reset` or `supabase migration up` — verify tables and bucket exist in Supabase Studio
2. Test backend routes with curl/Postman: upload an image, create a placement, fetch by placement key
3. Verify RLS: unauthenticated requests can read published media; non-admin authenticated users cannot write
4. Admin UI: navigate to `/admin`, see Content Media card, click through to manage media, upload a test image, assign it to `guide.tutorials.1`, verify it appears on the guide page
5. Run existing tests to ensure no regressions: `npm test` in both `deepsoilbackendv4/` and `frontendv4/`
6. Check file size limits: upload a large video (>10MB, <500MB) to confirm bucket accepts it

**Decisions**
- **Hybrid organization over pure flat/hierarchical**: Flat library with tags for browsing + dotted-key placements for page injection — gives flexibility without complex folder management
- **Separate `content_media` table over extending `media_assets`**: The existing `media_assets` table has a CHECK constraint limiting `entity_type` to `('sample','slide','frame')` and is tightly coupled to lab sample workflows. A new table avoids migration conflicts and allows a purpose-built schema
- **Soft delete**: Matches existing `media_assets` pattern — `is_deleted` + `deleted_at` rather than hard delete, so referenced placements don't break
- **500MB bucket limit**: Accommodates video uploads while preventing abuse; external embeds recommended for longer content
- **Storage path convention**: `{media_type}/{uuid}-{filename}` (e.g., `video/a1b2c3-intro.mp4`) — simple, collision-free, auto-organized by type
- **Phase 5 is incremental**: Existing pages work unchanged until explicitly updated to consume CMS content — no breaking changes
