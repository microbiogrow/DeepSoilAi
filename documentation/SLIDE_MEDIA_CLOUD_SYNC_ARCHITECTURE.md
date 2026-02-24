# Slide Media & Cloud Sync Architecture

**Last updated:** February 24, 2026  
**Status:** Production-deployed, working end-to-end  
**Author:** Engineering session — documented from code as-built

---

## 1. Purpose

This document describes the full end-to-end architecture for how microscope capture frames taken on the **desktop Electron app** flow through cloud storage, the backend API, and finally appear in the **cloud frontend grid view** (SlideView). It covers every layer: the desktop capture guard, the upload/link pipeline, the backend bridge logic, the database tables involved, and the Realtime notification path. Any future work touching this system should start here.

---

## 2. High-Level Data Flow

```
Desktop Camera Capture
        │
        ▼
[Camera.tsx] captureCurrentFrame()
  - UUID guard: validates sampleId + slideId before any capture
  - Calls window.electronAPI.captureImage(metadata)
        │
        ▼
[Main Process: index.ts] IPC → camera service
  - Saves image to local disk (DSAI_{timestamp}_{sampleId}_{slideId}_{grid}_{depth}.ext)
  - Queues upload job into outbox
        │
        ▼
[Outbox Worker: index.ts]
  - Picks up pending upload jobs
  - Calls cloudSync.uploadAndLinkMedia()
        │
        ▼
[cloudSync.ts] uploadAndLinkMedia()
  ├─ Step 1: uploadMediaToCloud()
  │    - Tries presigned PUT via POST /storage/presigned-upload
  │    - Falls back to multipart proxy POST /storage/upload
  │    - Auth: tries API key first, then Bearer JWT
  │
  └─ Step 2: linkMediaToFrame()
       - POST /api/v1/media/link  (backend)
       - Auth: tries API key first, then Bearer JWT on 401/403
        │
        ▼
[Backend: media.ts] POST /media/link
  ├─ Insert row into media_assets
  ├─ Lookup or auto-create sample_analysis_frames row
  │    - Queries by (slide_id, frame_coordinate, depth_level, image_number)
  │    - If not found: INSERTs new frame with correct frame_number
  │       (frame_number = max(frame_number) for that sample + 1)
  │
  └─ Insert row into sample_frame_media
       - On success: broadcast 'media_linked' on 'desktop-sync' Realtime channel
        │
        ▼
[Supabase Realtime]
  - Broadcast event: channel='desktop-sync', event='media_linked'
  - Payload: { slideId, frameId, gridPosition }
        │
        ▼
[Cloud Frontend: SlideView.tsx]
  - Subscribed to 'desktop-sync' channel, event 'media_linked'
  - Filters by slideId match → re-fetches slide data
  - Polling fallback: re-fetches every 5 seconds regardless
  - Tab-visibility refresh: re-fetches on tab focus
        │
        ▼
[Backend: analysisDataService.ts] getSlideDetails()
  - Joins: slides → sample_analysis_frames → sample_frame_media
  - Signs each media_url (1-hour signed Supabase storage URL)
  - Returns enriched slide object with nested frames + media
        │
        ▼
[Cloud Frontend: FrameGrid + FrameMediaManager]
  - Renders grid cells populated with captured images
```

---

## 3. Database Tables

### 3.1 `storage.objects` (Supabase managed)
Raw file storage. One row per uploaded file.
- **bucket**: e.g., `deepsoil-media`
- **name** (= path): e.g., `users/{userId}/samples/{sampleId}/slides/{slideId}/{gridPos}/{depth}/{filename}`
- No foreign keys to domain tables — this is the raw binary layer.

### 3.2 `media_assets`
Bridges a storage file to a domain entity (sample, slide, or frame).
```
id          uuid PK
entity_type enum('sample', 'slide', 'frame')
entity_id   uuid  -- points to the relevant ID
bucket      text
path        text
mime        text nullable
size        int  nullable
created_at  timestamptz
```
One row is inserted here for every successful `POST /api/v1/media/link` call. This is the **ownership/cataloguing record** — it records *what* was uploaded *where* and *for which entity*.

### 3.3 `sample_analysis_frames`
Each row represents one captured position in the slide grid (e.g., A1 at depth 100µm).
```
id               uuid PK
slide_id         uuid FK → slides
sample_id        uuid FK → samples
frame_number     int  NOT NULL  -- sequential, per-sample, auto-calculated at insert
frame_coordinate text           -- "A1", "B3", etc.
depth_level      int  nullable  -- depth in µm
image_number     int  nullable  -- for multi-image-per-position support
source           entity_source enum -- 'desktop', 'mobile', etc.
created_at       timestamptz
updated_at       timestamptz
```
**Critical note:** `frame_number` is NOT NULL. Prior to February 24, 2026, this column was omitted during auto-creates from the backend, causing silent INSERT failures. The fix calculates `max(frame_number) + 1` for the sample before each insert.

### 3.4 `sample_frame_media`
The join table that connects a frame to its actual media file(s). The cloud frontend reads this via FK constraint `sample_frame_media_frame_id_fkey`.
```
id          uuid PK
frame_id    uuid FK → sample_analysis_frames
media_url   text   -- at insert time: storage:// URI or signed URL; re-signed at read time
media_type  text   -- 'photo', 'video', 'file'
bucket      text
path        text
created_at  timestamptz
```
**If a row is missing here, the frame will not appear in the cloud grid.** This is the table that the `getSlideDetails()` query joins to, and what the `SlideView` component renders.

### 3.5 `slides`
Parent entity for a grid session. Has a `sample_id` FK. The frontend loads a slide by ID and then walks `sample_analysis_frames → sample_frame_media` through the Supabase PostgREST relational query.

---

## 4. Layer-by-Layer Implementation Details

### 4.1 Desktop — Capture Guard (`Camera.tsx`)

**File:** `desktop/src/renderer/pages/Camera.tsx`  
**Function:** `captureCurrentFrame()` (line ~933)

Before any capture action is taken, two checks must pass:

1. **`validateSystemState()`** — checks camera connected, sample selected, slide selected, grid position set, depth in range (50–200µm).
2. **UUID guard** — inline regex validates both `sampleInfo.id` and `selectedSlide.id` are legitimate v1-v5 UUIDs:
   ```typescript
   const isUuid = (value?: string | null) =>
     Boolean(value) && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value as string);
   
   if (!sampleInfo?.id || !selectedSlide?.id || !isUuid(sampleInfo.id) || !isUuid(selectedSlide.id)) {
     // Show error, open context selector modal — do NOT capture
     return false;
   }
   ```

If both pass, the capture IPC call is made with full metadata:
```typescript
await window.electronAPI.captureImage({
  metadata: {
    sampleId, sampleName, slideId, slideNumber, slideDescription,
    gridPosition, depthLevel, mediaNumber, userId, organisms, organismDetails
  }
});
```

### 4.2 Desktop — Cloud Sync Service (`cloudSync.ts`)

**File:** `desktop/src/main/services/cloudSync.ts`

Three exported functions:

#### `initCloudSync(config)` / `updateAuthToken(token)` / `updateApiKey(key)`
Called at startup and at every auth state change (keychain load, `auth:set-token`, `auth:refresh-token`, `api:store-key`, `api:remove-key`, `api:set-key`) to keep the module's `API_BASE`, `API_KEY`, and `AUTH_TOKEN` current. These are module-level vars — not React state.

#### `uploadMediaToCloud(params)`
1. Tries `POST /storage/presigned-upload` to get a signed S3-style PUT URL.
2. On success: reads file as buffer, PUTs bytes directly to signed URL with correct `Content-Type`.
3. On presigned failure (non-auth): falls back to `POST /storage/upload` (multipart `FormData`).
4. Auth fallback order: **API key first** (`X-API-Key` + `Authorization: ApiKey …`), then **Bearer JWT** on 401/403.

#### `linkMediaToFrame(params)`
Calls `POST /api/v1/media/link` with the following body:
```json
{
  "entityType": "slide",
  "entityId": "<slideId>",
  "bucket": "deepsoil-media",
  "path": "users/.../DSAI_..._A1_100.jpg",
  "mime": "image/jpeg",
  "size": 245678,
  "sampleId": "<sampleId>",
  "slideId": "<slideId>",
  "gridPosition": "A1",
  "depthLevel": 100,
  "mediaNumber": 1
}
```
Prevalidates: if neither `slideId` nor `sampleId` is a valid UUID, returns error without network call.  
Auth fallback order: same API key → Bearer JWT pattern.

#### `uploadAndLinkMedia(params)`
Convenience wrapper that runs upload then link in sequence. Returns `{ ok: false, error }` on either failure.

### 4.3 Desktop — Outbox Worker (`index.ts`)

**File:** `desktop/src/main/index.ts`

The main process maintains an outbox queue of pending upload jobs. The worker loop:
1. Pulls queued jobs from the SQLite-backed outbox.
2. Builds auth headers. Auth priority: Bearer JWT first (preferred; backend checks API key first and mixing headers breaks JWT auth), falls back to API key on 401/403.
3. Calls `uploadAndLinkMedia()` from `cloudSync.ts`.
4. Marks job complete or re-queues on failure with exponential backoff.

Runtime auth globals in `index.ts`:
```typescript
let API_KEY: string | null = resolveApiKey();   // env vars: API_KEY, VITE_API_KEY, DEEPSOIL_DESKTOP_API_KEY
let AUTH_TOKEN: string | null = null;            // set from keychain / IPC auth events
let REFRESH_TOKEN: string | null = null;
```
`refreshCloudSyncAuthState()` is called whenever these change to keep `cloudSync.ts` in sync.

### 4.4 Backend — Media Link Route (`media.ts`)

**File:** `deepsoilbackendv4/src/routes/media.ts`  
**Route:** `POST /api/v1/media/link`  
**Auth:** `requireAuth` + `enforceScopes(['storage'])`

**Step-by-step execution:**

1. **Zod validation** of request body against `LinkSchema`.
2. **UUID coercion**: resolves `slideId` from either `body.slideId` or `entityId` (when `entityType === 'slide'`).
3. **Optional dedup check**: if tenant is in `MEDIA_DEDUPE_TENANTS` env, queries `media_assets` for existing (entity, bucket, path) — returns 409 if found.
4. **`media_assets` INSERT**: inserts the link record. Returns `{ id }` at 201.
5. **Best-effort bridge** (wrapped in try/catch — never fails the HTTP response):

   a. **Signed URL**: creates a 1-hour signed URL for `media_url`.  
   b. **Frame lookup**: queries `sample_analysis_frames` by `(slide_id, frame_coordinate)` + optional `depth_level` and `image_number`.  
   c. **Frame auto-create** (if not found):
      - Resolves `sample_id` from the `slides` table if not passed in body.
      - Queries `max(frame_number)` for the sample to calculate `nextFrameNumber = max + 1`.
      - Inserts new `sample_analysis_frames` row with `frame_number`, `frame_coordinate`, `slide_id`, `sample_id`, `source: 'desktop'`.
      - Falls back to re-querying by `(slide_id, frame_coordinate)` if insert fails (handles race conditions/duplicates).
   d. **`sample_frame_media` INSERT**: idempotent — checks for existing `(frame_id, bucket, path)` before inserting.
   e. **Realtime broadcast**: on successful insert, broadcasts on `desktop-sync` channel:
      ```json
      { "type": "broadcast", "event": "media_linked", "payload": { "slideId", "frameId", "gridPosition" } }
      ```
   f. **Error logging**: if `sample_frame_media` insert fails, logs full context (`frameId`, `slideId`, `gridPosition`, `bucket`, `path`) — no longer swallowed silently.

**Singleton broadcast channel:**
```typescript
const broadcastChannel = supabase.channel('desktop-sync', {
  config: { broadcast: { ack: false } },
});
broadcastChannel.subscribe(); // established once at module load, reused for all requests
```
No Supabase Replication/publication configuration required — works on all project tiers.

### 4.5 Backend — Data Query (`analysisDataService.ts`)

**File:** `deepsoilbackendv4/src/services/analysisDataService.ts`  
**Function:** `getSlideDetails(slideId, userId)`

Two-step query:

1. **Ownership check:**
   ```sql
   SELECT id FROM slides
   JOIN samples ON samples.id = slides.sample_id
   WHERE slides.id = $slideId AND samples.user_id = $userId
   ```

2. **Full data fetch with nested join:**
   ```
   slides (*)
   └── sample_analysis_frames (*)       FK: slide_id
       └── sample_frame_media (*)       FK: frame_id (uses named constraint sample_frame_media_frame_id_fkey)
   ```

3. **Data enrichment**: for each `media` row, re-signs the storage URL for a fresh 1-hour token and normalizes legacy Supabase URL hostname typos.

**Return shape:**
```typescript
{
  id: string,
  slide_number: number,
  // ... all slide columns ...
  frames: Array<{
    id: string,
    frame_coordinate: string,   // "A1", "B3", etc.
    frame_number: number,
    depth_level: number,
    // ...
    media: Array<{
      id: string,
      media_url: string,        // fresh signed URL
      media_type: string,
      bucket: string,
      path: string,
      alt: string,              // enriched: "Microscope image for frame A1"
      src: string,              // enriched: alias for media_url
    }>
  }>
}
```

### 4.6 Cloud Frontend — SlideView (`SlideView.tsx`)

**File:** `frontendv4/src/components/features/soil/SlideView.tsx`

Three concurrent refresh mechanisms ensure the grid is always up to date:

| Mechanism | Trigger | Notes |
|-----------|---------|-------|
| **Realtime broadcast** | `media_linked` event on `desktop-sync` channel | Instant; filtered to `payload.slideId === slideId` |
| **Polling fallback** | Every 5 seconds (`POLL_INTERVAL_MS = 5000`) | Handles WebSocket unavailability |
| **Tab visibility** | `document.visibilitychange` → `visible` | Re-fetches on tab focus |

All three call the same `fetchSlideData()` function which calls the Next.js Server Action `getSlideDetailsAction(slideId)` → `getSlideDetails()` in `analysisDataService.ts`.

The grid is rendered by `<FrameGrid>` and `<FrameMediaManager>` components using the `frames` array from the slide object.

---

## 5. Auth Architecture

### 5.1 Auth Credentials in the Desktop

Two credential types exist in parallel:

| Credential | Storage | Used For |
|------------|---------|----------|
| **API Key** | Environment variable (`.env`, `DEEPSOIL_DESKTOP_API_KEY`) | Machine-to-machine, persisted across sessions |
| **Bearer JWT** | In-memory (`AUTH_TOKEN`), sourced from macOS Keychain | User-session auth, expires / refreshes |

`cloudSync.ts` tries **API key first** for upload and link calls (more reliable, no expiry). Falls back to Bearer if API key absent. On 401/403, automatically retries with the next credential type.

The sync/changes routes (sample sync) use **JWT first** because the backend's auth middleware checks API key before JWT, and mixing both headers into one request breaks the JWT path.

### 5.2 Auth State Propagation

Whenever auth state changes in the main process, `refreshCloudSyncAuthState()` is called, which calls `initCloudSync({ apiBase, apiKey, authToken })`. This keeps the `cloudSync.ts` module vars in sync with the main process state. This happens at:
- App startup (keychain load)
- `auth:set-token` IPC event
- `auth:refresh-token` IPC event
- `api:store-key` IPC event
- `api:remove-key` IPC event
- `api:set-key` IPC event

---

## 6. Storage Path Convention

Uploaded files follow this path pattern in the `deepsoil-media` bucket:

```
users/{userId}/samples/{sampleId}/slides/{slideId}/{gridPosition}/{depthLevel}/{filename}
```

Filename format:
```
DSAI_{timestamp}_{sampleId}_{slideId}_{gridPosition}_{depth}.{ext}
```

Example:
```
users/18f555ac-f0ff-4876-83f1-6a2d83e182a7/samples/5d262b86-cbdc-4eef-9053-791e0da8345e/
  slides/de5a62f2-a1ee-47b8-9ebb-60e78436bb68/A1/100/
  DSAI_20260224T153042_5d262b86_de5a62f2_A1_100.jpg
```

The `gridPosition` segment in the path is the same string used as `frame_coordinate` in `sample_analysis_frames` (e.g., `"A1"`, `"B3"`).

---

## 7. Critical Fix: frame_number Bug (February 24, 2026)

### What Broke
Every desktop capture since November 2025 was successfully uploading to Supabase storage and inserting into `media_assets`, but **never appearing in the cloud grid**.

### Root Cause
`sample_analysis_frames.frame_number` has a `NOT NULL` constraint. The backend's auto-create code for frames omitted this column entirely. The INSERT silently failed (exception caught and swallowed in the outer try/catch), so no frame row was created. With no frame row, `sample_frame_media` had nothing to reference. With no `sample_frame_media` row, `getSlideDetails()` returned frames array empty. Grid: blank.

### Fix Applied
In `media.ts`, before auto-creating a frame:
```typescript
// Calculate next frame number to satisfy NOT NULL constraint
const { data: latestFrameRows } = await supabase
  .from('sample_analysis_frames')
  .select('frame_number')
  .eq('sample_id', resolvedSampleId)
  .order('frame_number', { ascending: false })
  .limit(1);

const latestFrameNumber = latestFrameRows?.[0]?.frame_number;
const nextFrameNumber = typeof latestFrameNumber === 'number' && Number.isFinite(latestFrameNumber)
  ? latestFrameNumber + 1
  : 1;
```
Then `frame_number: nextFrameNumber` is included in the INSERT.

Additionally: error is now logged with full context if `sample_frame_media` INSERT fails. Realtime broadcast is only fired on confirmed success.

### Backfill
All uploads before this fix are in `storage.objects` and `media_assets` but missing from `sample_analysis_frames` / `sample_frame_media`. A backfill SQL is required to restore historical data. See the backfill script below.

---

## 8. Backfill SQL for Historical Data

Run this in Supabase SQL Editor to create missing `sample_analysis_frames` and `sample_frame_media` rows for existing uploads that pre-date the fix. The query is idempotent — safe to re-run.

```sql
-- Step 0: Check valid enum values for entity_source
-- SELECT enumlabel FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
-- WHERE t.typname = 'entity_source' ORDER BY e.enumsortorder;

-- Step 1: Find orphaned storage objects (in storage, linked in media_assets,
--         but missing from sample_frame_media)
WITH orphaned_assets AS (
  SELECT
    ma.id            AS asset_id,
    ma.entity_id     AS slide_id,
    ma.bucket,
    ma.path,
    ma.created_at
  FROM media_assets ma
  WHERE ma.entity_type = 'slide'
    AND ma.entity_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM sample_frame_media sfm
      JOIN sample_analysis_frames saf ON saf.id = sfm.frame_id
      WHERE saf.slide_id = ma.entity_id
        AND sfm.bucket   = ma.bucket
        AND sfm.path     = ma.path
    )
),

-- Step 2: Parse grid coordinate and depth from storage path
parsed AS (
  SELECT
    oa.asset_id,
    oa.slide_id,
    oa.bucket,
    oa.path,
    oa.created_at,
    -- Path pattern: users/{uid}/samples/{sid}/slides/{slideId}/{grid}/{depth}/{filename}
    split_part(oa.path, '/', 6)  AS grid_position,
    split_part(oa.path, '/', 7)::int AS depth_level
  FROM orphaned_assets oa
  WHERE array_length(string_to_array(oa.path, '/'), 1) >= 8
),

-- Step 3: Resolve sample_id from slides table
resolved AS (
  SELECT
    p.*,
    s.sample_id
  FROM parsed p
  JOIN slides s ON s.id = p.slide_id
  WHERE p.grid_position IS NOT NULL
    AND p.grid_position != ''
),

-- Step 4: Build frame rows to insert (per unique slide+grid+depth)
frames_to_insert AS (
  SELECT DISTINCT ON (r.slide_id, r.grid_position, r.depth_level)
    gen_random_uuid()  AS frame_id,
    r.slide_id,
    r.sample_id,
    r.grid_position    AS frame_coordinate,
    r.depth_level,
    r.created_at
  FROM resolved r
  WHERE NOT EXISTS (
    SELECT 1 FROM sample_analysis_frames saf
    WHERE saf.slide_id         = r.slide_id
      AND saf.frame_coordinate = r.grid_position
      AND (r.depth_level IS NULL OR saf.depth_level = r.depth_level)
  )
),

-- Step 5: Calculate frame_number per sample (max existing + dense rank of new)
frames_with_numbers AS (
  SELECT
    fti.frame_id,
    fti.slide_id,
    fti.sample_id,
    fti.frame_coordinate,
    fti.depth_level,
    fti.created_at,
    COALESCE(
      (SELECT MAX(frame_number) FROM sample_analysis_frames WHERE sample_id = fti.sample_id),
      0
    ) + ROW_NUMBER() OVER (PARTITION BY fti.sample_id ORDER BY fti.created_at) AS frame_number
  FROM frames_to_insert fti
)

-- Step 6: Insert missing frames (omit 'source' column to use column default)
INSERT INTO sample_analysis_frames (
  id, slide_id, sample_id, frame_number, frame_coordinate,
  depth_level, created_at, updated_at
)
SELECT
  frame_id, slide_id, sample_id, frame_number, frame_coordinate,
  depth_level, created_at, now()
FROM frames_with_numbers
ON CONFLICT DO NOTHING;

-- Step 7: Insert missing sample_frame_media rows
-- Run this after the INSERT above in the same transaction or separately

INSERT INTO sample_frame_media (frame_id, media_url, media_type, bucket, path)
SELECT
  saf.id                      AS frame_id,
  'storage://' || r.bucket || '/' || r.path AS media_url,
  'photo'                     AS media_type,
  r.bucket,
  r.path
FROM resolved r
JOIN sample_analysis_frames saf
  ON saf.slide_id         = r.slide_id
 AND saf.frame_coordinate = r.grid_position
 AND (r.depth_level IS NULL OR saf.depth_level = r.depth_level)
WHERE NOT EXISTS (
  SELECT 1 FROM sample_frame_media sfm
  WHERE sfm.frame_id = saf.id
    AND sfm.bucket   = r.bucket
    AND sfm.path     = r.path
);

-- Verification
-- SELECT COUNT(*) FROM sample_frame_media ORDER BY created_at DESC;
-- SELECT frame_id, bucket, path, created_at FROM sample_frame_media ORDER BY created_at DESC LIMIT 50;
```

**Note on `entity_source` enum:** Do NOT include `source = 'desktop-backfill'` in the INSERT — that value does not exist in the enum. Either omit the column (uses column default) or query valid values first with the commented query at the top.

---

## 9. Files Reference

| File | Role |
|------|------|
| `desktop/src/renderer/pages/Camera.tsx` | UI capture page; UUID guard, captureCurrentFrame() |
| `desktop/src/main/services/cloudSync.ts` | Upload + link service; auth fallback logic |
| `desktop/src/main/index.ts` | Main process; outbox worker, auth state management, IPC |
| `deepsoilbackendv4/src/routes/media.ts` | `POST /api/v1/media/link` — the bridge route |
| `deepsoilbackendv4/src/services/analysisDataService.ts` | `getSlideDetails()` — data query for cloud grid |
| `frontendv4/src/components/features/soil/SlideView.tsx` | Cloud grid display; Realtime + polling |
| `frontendv4/src/components/features/soil/FrameGrid.tsx` | Grid cell renderer |
| `frontendv4/src/components/features/soil/FrameMediaManager.tsx` | Per-frame media display |

---

## 10. Future Work / Constraints

- **`frame_number` uniqueness**: currently calculated as `max + 1` per sample. If two concurrent captures race on the same sample, they could get the same `frame_number`. This is safe for now (no unique constraint on `frame_number` alone) but worth revisiting if high-throughput capture becomes a use case.
- **`source` column on `sample_analysis_frames`**: is an `entity_source` enum. Valid values must be checked before inserting in any migration or backfill script. Do not hardcode unknown values.
- **Signed URL expiry**: `media_url` stored in `sample_frame_media` at insert time may be a `storage://` protocol pseudo-URL or an already-expired signed URL. `getSlideDetails()` always re-signs on read — do not use stored `media_url` values directly from the DB outside of that service function.
- **Realtime broadcast requires backend process running**: the `broadcastChannel.subscribe()` in `media.ts` is a singleton per process instance. If the backend restarts, the channel re-subscribes on next module load. There is no persistence — the 5-second polling fallback in SlideView covers any gap.
- **Backfill idempotency**: the backfill SQL above is safe to re-run (uses `ON CONFLICT DO NOTHING` and existence checks). It only creates rows that are genuinely missing.
