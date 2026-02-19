# Cloud System Specification (DeepSoilAI Desktop Alignment)

Status: Authoritative (based on cloud team responses)
Created: 2026-02-02
Owner: Desktop Engineering

---

## 1. Overview

- Purpose: Define authoritative contracts and behaviors for Desktop ↔ Cloud sync
- Scope: Auth, API endpoints, data models, sync strategy, storage, errors, monitoring
- References:
  - Alignment Plan: /docs/DEEPSOILAI_ALIGNMENT_PLAN.md
  - Implementation Plan: /docs/CLOUD_SYNC_IMPLEMENTATION_PLAN.md
  - Questions: /docs/CLOUD_TEAM_QUESTIONS.md

---

## 2. Authentication & Authorization

- Provider: Supabase Auth (GoTrue)
- OAuth Flow: Authorization Code with PKCE (primary); Device Code Flow (fallback)
- Client Credentials: Public client via Supabase (no confidential client)
- Redirect Handling:
  - Primary: deepsoilai://auth-callback
  - Fallback: http://127.0.0.1:<port>/auth/callback (loopback)
- Scopes: openid, email, profile
- Token Lifetimes:
  - Access token: ~60 minutes (configurable)
  - Refresh token: long-lived (weeks), rotation enabled
- Refresh Strategy:
  - Silent refresh supported (middleware uses X-Refresh-Token)
  - Auto re-login: no (re-login required if refresh fails)
  - Refresh when <5 minutes to expiry
- Org/Team Model: Single-tenant per user (orgs/teams planned)
- Offline Auth Policy: Allowed; upon reconnect use stored refresh token to restore session and sync queued ops

---

## 3. API Endpoints

- Base URLs:
  - Production: https://api.deepsoil.ai/v1 (preferred) or https://www.deepsoil.ai/api/v1
  - Staging: https://staging.api.deepsoil.ai/v1 (placeholder)
  - Development: http://localhost:8000/api
- Versioning: No versioning currently; recommendation to move to URL-based (/v1)
- Rate Limits: No global RL; plan/feature limits enforced via 403 LIMIT_REACHED; file upload capped at 10MB per file

### 3.1 Samples
- List: GET (returns all; pagination not yet available)
- Get: GET (by id)
- Create: POST
- Update: PATCH (preferred)
- Delete: Not exposed; recommendation: soft delete with tombstones
- Filters: None currently; recommended: sample_type, collection_date range

### 3.2 Slides
- List: GET (by sample)
- Create: POST
- Update: Not exposed yet (recommend PATCH for status/notes)
- Delete: Not exposed (recommend soft delete)

### 3.3 Media
- Upload: POST (multipart/form-data via API; no presigned URLs)
- Metadata Upsert: POST/PATCH
- Get: GET (returns CDN-backed URL)
- Delete: Not exposed; recommend soft delete and storage removal

### 3.4 Sync
- Delta: GET ?since=<timestamp> (ISO 8601; recommended)
- Status: GET returns { status, timestamp, requestId }
- Health: POST returns { status, timestamp, requestId }
- Batch Ops: Not supported; use individual requests; small batches recommended per upload group

---

## 4. Data Models (Authoritative)

Define fields, types, required/optional, validation rules per cloud.

### 4.1 Sample
- id: uuid (server-side; Supabase/Postgres uuid_generate_v4)
- name*: string (≤ 256)
- sample_type*: enum ('soil' | 'compost' | 'vermicast' | 'compost_tea_brew' | 'compost_extract')
- description: string (≤ 2048)
- collection_date*: ISO 8601
- gps_coordinates: { latitude: number [-90,90], longitude: number [-180,180], altitude_m?: number, accuracy_m?: number } (stored with Sample; decimal degrees)
- status: enum ('pending' | 'in_progress' | 'complete' | 'cancelled')
- facility_id: uuid (optional)
- bed_id: uuid (optional)
- planting_id: uuid (optional)
- user_id*: uuid (owner)
- assigned_consultant: uuid | null
- analysis_report_id: uuid | null
- created_at*: ISO 8601
- updated_at: ISO 8601
- other fields: core_count, core_lat_min/max, core_lon_min/max, core_notes (when cores added)

### 4.2 Slide
- id: uuid
- sample_id: uuid
- slide_number: int (auto-sequenced)
- notes: string
- status: enum ('draft' | 'processing' | 'complete')
- created_at: ISO 8601
- other fields: frame_count, media_count (aggregated; recommended to store)

### 4.3 Frame/Grid
- Table: sample_analysis_frames
- id: uuid
- slide_id: uuid
- sample_id: uuid
- frame_number: int (global per sample)
- frame_coordinate: string (e.g., "A1", regex /^[A-Z]\d+$/ recommended)
- created_at: ISO 8601

### 4.4 Media
- id: uuid
- sample_id: uuid (via slide/frame chain)
- slide_id: uuid
- frame_id: uuid
- file_name: string (stored internally; client consumes media_url)
- file_path: string (Supabase Storage path)
- file_type: enum ('photo' | 'video')
- file_size: number (bytes; ≤ 10MB per file; recommended to persist)
- grid_position: string (optional; maps to frame_coordinate)
- depth_level: int (optional)
- media_number: int (optional)
- capture_date: ISO 8601 (recommended)
- checksum: string (SHA-256 recommended; not yet stored server-side)
- metadata: JSON (free-form microscope metadata; recommended)
- created_at: ISO 8601

### 4.5 Organism Annotation
- id: uuid
- frame_id: uuid
- organism_type: enum ('bacteria' | 'actinobacteria' | 'fungi' | 'flagellate' | 'amoeba' | 'ciliate' | 'nematode_*')
- count: int
- bacteria_dilution_factor: int
- fungal_diameter_micrometers: number
- fungal_length_micrometers: number
- qualitative_notes: string

### 4.6 Microscope Settings
- Not tracked in cloud currently (desktop sidecar only; recommended future fields: objective, tube_magnification, total_magnification, exposure_ms, gain, white_balance, illumination)

---

## 5. Sync Strategy & Conflict Resolution

- Conflict Strategy: Last-write-wins (timestamp-based) initially; field-specific strategies recommended later (e.g., GPS/notes)
- Deletion Handling: Soft delete recommended (is_deleted + tombstones); deletion endpoints not yet exposed
- Delta Logic: Timestamp-based using updated_at > last_sync
- Duplicate Detection: By id (UUID); cloud rejects duplicates with conflict
- Arrays: Replace entire array currently; union merge may be introduced later

---

## 6. Storage & Media Management

- Storage Provider: Supabase Storage (CDN-backed)
- Upload Mechanism: Direct to API (multipart/form-data); no presigned URLs
- Chunk Size: N/A (chunked/resumable not implemented; recommendation: 5–10MB chunks for large videos in future)
- Resumable Support: Not currently supported
- Checksum: SHA-256 recommended; send in metadata; reject on mismatch
- CDN Strategy: Public Supabase CDN URLs
- Thumbnails/Previews: Not available; client must generate (recommend server-side in future)
- Quotas/Limits: Plan-based (TBD); enforce via 403 LIMIT_REACHED; 10MB per-file cap

---

## 7. Error Handling & Monitoring

- Error Codes:
  - 200/201 Success
  - 400 Bad Request (validation via Zod)
  - 401 Unauthorized
  - 402 Payment Required (subscription/token checks)
  - 403 Forbidden (plan limits; LIMIT_REACHED)
  - 404 Not Found
  - 409 Conflict (e.g., duplicate frame/slide)
  - 429 Rate Limited (reserved; not used)
  - 500 Server Error
- Error Response Format:
  - { error: { code: 'INVALID_TOKEN|LIMIT_REACHED|...', message: 'Human-friendly message', details: 'Optional diagnostics' } }
- Application Codes:
  - DUPLICATE_RESOURCE, LIMIT_REACHED, INVALID_TOKEN, INVALID_COORDINATES, FILE_TOO_LARGE, TOKEN_EXPIRED, AUTH_REQUIRED
- Retry Strategy:
  - Exponential backoff with jitter
  - Max retries: 3
  - Initial delay: ~1s
  - Retry-After: not provided (ignore)
- Telemetry:
  - Endpoint recommended: /api/telemetry/desktop
  - Payloads: sync events, performance metrics, error summaries, usage analytics (opt-in)
- Webhooks:
  - Stripe payments only (/api/stripe/webhook; signature verification)
  - No sync-specific webhooks required

---

## 8. Testing & Sandbox

- Staging URL: Coming soon
- Development API: http://localhost:8000/api
- Test Accounts: desktop-test@deepsoil.ai (password set by auth admin)
- Data Reset: Supabase SQL scripts / truncate test tables (staging)
- Fixtures/Sample Data: scripts/seed-sample.js (dev seeding)
- Error Simulation: Network drop/throttle; hit plan limits (403); expire token/invalid JWT; concurrent edits for conflicts

---

## 9. Decisions & Open Questions

- Decisions:
  - Use PKCE for desktop auth; deep link + loopback fallback
  - Staged sync: metadata first, then media
  - Sync unit is timestamp-based (updated_at)
  - Desktop may generate UUID v4 offline; cloud rejects duplicates
  - Preserve cloud GPS; prompt on conflict
  - 10MB per-file cap; client-side compression for images; large video upload strategy deferred
- Open Questions:
  - Exact production/staging base URLs
  - Formal endpoint paths for Samples/Slides/Media/Sync (OpenAPI TBD)
  - Units for slide preparation fields (weight/volume)
  - Standardization for annotation confidence scale

---

## 10. Appendices

### 10.1 Example Requests/Responses (Illustrative; paths subject to /v1 finalization)

Assumptions:
- Base URL: {base}/v1 (TBD for production/staging)
- Auth: Bearer access token in `Authorization` header

#### Create Sample — POST /v1/samples
Request headers:
```
Authorization: Bearer <access_token>
Content-Type: application/json
```
Request body:
```json
{
  "name": "Bed A — North Corner",
  "description": "Mid-day collection; moist soil; slight odor",
  "collection_date": "2026-02-02T10:30:00Z",
  "sample_type": "soil",
  "status": "pending",
  "facility_id": "00000000-0000-0000-0000-000000000000",
  "bed_id": "00000000-0000-0000-0000-000000000000",
  "planting_id": "00000000-0000-0000-0000-000000000000",
  "user_id": "11111111-1111-1111-1111-111111111111",
  "gps_coordinates": {
    "latitude": 37.4219999,
    "longitude": -122.0840575,
    "accuracy_m": 5.0
  }
}
```
Response 201 Created:
```json
{
  "id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  "name": "Bed A — North Corner",
  "description": "Mid-day collection; moist soil; slight odor",
  "collection_date": "2026-02-02T10:30:00Z",
  "sample_type": "soil",
  "status": "pending",
  "facility_id": "00000000-0000-0000-0000-000000000000",
  "bed_id": "00000000-0000-0000-0000-000000000000",
  "planting_id": "00000000-0000-0000-0000-000000000000",
  "user_id": "11111111-1111-1111-1111-111111111111",
  "gps_coordinates": {
    "latitude": 37.4219999,
    "longitude": -122.0840575,
    "accuracy_m": 5.0
  },
  "created_at": "2026-02-02T10:31:00Z",
  "updated_at": "2026-02-02T10:31:00Z"
}
```
Error (example — invalid token):
```json
{
  "error": {
    "code": "INVALID_TOKEN",
    "message": "Your session has expired. Please sign in again.",
    "details": "JWT expired"
  }
}
```

#### Upload Media — POST /v1/media
Multipart form-data (10MB max per file):
```
Authorization: Bearer <access_token>
Content-Type: multipart/form-data; boundary=----boundary
```
Form fields:
```
file: <binary-file>
metadata: {
  "sample_id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  "slide_id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  "frame_id": "cccccccc-cccc-cccc-cccc-cccccccccccc",
  "file_type": "photo",
  "capture_date": "2026-02-02T11:00:00Z",
  "grid_position": "A1",
  "depth_level": 0,
  "media_number": 1,
  "checksum": "af134b...sha256hex...9c",
  "metadata": {
    "objective": "40x",
    "exposure_ms": 8.0,
    "gain": 1.2
  }
}
```
Response 201 Created:
```json
{
  "id": "dddddddd-dddd-dddd-dddd-dddddddddddd",
  "sample_id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  "slide_id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  "frame_id": "cccccccc-cccc-cccc-cccc-cccccccccccc",
  "file_name": "image_001.jpg",
  "file_path": "media/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/slide-bbbbbbbb/image_001.jpg",
  "media_url": "https://cdn.supabase.co/storage/v1/object/public/deepsoil/media/aaaaaaaa.../image_001.jpg",
  "file_type": "photo",
  "file_size": 2345678,
  "grid_position": "A1",
  "depth_level": 0,
  "media_number": 1,
  "capture_date": "2026-02-02T11:00:00Z",
  "checksum": "af134b...sha256hex...9c",
  "metadata": {
    "objective": "40x",
    "exposure_ms": 8.0,
    "gain": 1.2
  },
  "created_at": "2026-02-02T11:00:05Z"
}
```
Error (example — file too large):
```json
{
  "error": {
    "code": "FILE_TOO_LARGE",
    "message": "Maximum file size is 10MB.",
    "details": "Uploaded: 12.3MB"
  }
}
```

#### Delta Sync — GET /v1/sync/delta?since=2026-02-01T00:00:00Z
Response 200 OK:
```json
{
  "since": "2026-02-01T00:00:00Z",
  "samples": [ /* changed samples */ ],
  "slides": [ /* changed slides */ ],
  "media": [ /* changed media metadata only */ ],
  "deleted": {
    "samples": [],
    "slides": [],
    "media": []
  }
}
```

### 10.2 Authentication Flow Diagrams
- Desktop PKCE + deep link/loopback (TBD diagram)

### 10.3 Workflow Diagrams
- Field → Desktop, Desktop → Cloud (TBD diagram)

### 10.4 Data Mapping
- Desktop ↔ Cloud (to be maintained alongside migrations)
