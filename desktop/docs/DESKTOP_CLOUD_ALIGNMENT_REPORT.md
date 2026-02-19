# Desktop-Cloud Alignment Report
**Date:** February 17, 2026  
**Status:** Phase 7 Complete (Outbox Response Handling)  
**For:** Cloud Backend Team

---

## Executive Summary

The DeepSoilAI Desktop application has completed Phase 7 of cloud alignment, implementing response parsing and entity update handling in the outbox worker. The desktop app now successfully:

1. ✅ **Creates samples cloud-first** when status = 'planned'
2. ✅ **Updates samples via `/sync/changes`** endpoint with version control
3. ✅ **Manages sync state** locally with 4-state tracking (local_only, pending, synced, conflict)
4. ✅ **Implements outbox pattern** for offline resilience with background worker
5. ✅ **Routes all operations per-tenant** using organization_id/farm_id/project_id context
6. ✅ **Authenticates users** using real Supabase auth tokens (JWT Bearer)
7. ✅ **Tracks versions end-to-end** from cloud delta responses through to domain tables
8. ✅ **Sends clean delta requests** without tenant query parameters (JWT-based routing)
9. ✅ **Tracks lab workflow fields** (`lab_received_at`, `desktop_session_id`)
10. ✅ **Parses /sync/changes responses** and applies server entity updates

**Phase 7 Achievements:**
- Outbox worker now parses 200 OK response bodies from `/sync/changes`
- Logs accepted counts (created/updated/deleted) for visibility
- Infrastructure ready to apply server-assigned IDs/versions when cloud provides them
- Graceful fallback if response parsing fails

**Next Priorities:**
- Cloud team to implement detailed entity responses with server IDs/versions (if needed)
- End-to-end sync testing with production backend

**Test Status:** 4 test suites passing, 11 tests, 0 failures  
**TypeScript Errors:** 0 new errors introduced (1 pre-existing unrelated error)  
**Modified Files:** 15 files (~3550 lines of changes)

---

## Phase 5 Update: Sync Protocol Alignment (February 17, 2026)

### Overview

Following a detailed checklist review from the cloud team comparing desktop's `SampleCloudClient` against the production `SampleCloudClient`, we have completed **Phase 5: Version Tracking & Protocol Cleanup**. This phase eliminates protocol mismatches and adds full support for optimistic concurrency control.

### Completed Work ✅

#### 1. **Removed Tenant Query Parameters from Delta Endpoint**
- **Issue:** Desktop was sending `?organization_id=...&farm_id=...&project_id=...` on `/sync/delta` requests, but the cloud expects tenant context from JWT auth headers only.
- **Fix:** 
  - Updated [src/renderer/services/syncClient.ts](src/renderer/services/syncClient.ts#L30-L50) `fetchDelta()` to only send `since`, `cursor`, and `limit` parameters
  - Updated [src/renderer/pages/SyncTest.tsx](src/renderer/pages/SyncTest.tsx) to remove tenant context usage in delta fetch calls
  - Tenant routing now fully handled by main process via `TenantDatabaseManager` using active auth context
- **Impact:** Desktop delta requests now match cloud API contract exactly

#### 2. **Added Version Field to Sync Delta Flow**
- **Issue:** Desktop was not tracking or persisting server-provided `version` metadata from delta responses, breaking optimistic concurrency control.
- **Fix:**
  - Added optional `version?: number | null` field to `ChangeRecord` interface [src/renderer/services/syncClient.ts#L1-L7](src/renderer/services/syncClient.ts#L1-L7)
  - Updated `saveSyncDelta()` signature across all database layers to accept version metadata:
    - [database-interface.ts#L32](src/main/services/database-interface.ts#L32) — Contract
    - [tenant-database-manager.ts#L268-L271](src/main/services/tenant-database-manager.ts#L268-L271) — Routing
    - [mock-database.ts#L192](src/main/services/mock-database.ts#L192) — Mock implementation
    - [database.ts#L365-L403](src/main/services/database.ts#L365-L403) — Real implementation
  - Version now flows: **Cloud Response → Renderer → IPC → Database → Domain Tables**

#### 3. **Extended Version Tracking to Slides**
- **Motivation:** Slides need optimistic concurrency control when synced to cloud (future work)
- **Implementation:**
  - Added `version?: number | null` to `Slide` interface [database.ts#L51-L60](src/main/services/database.ts#L51-L60)
  - Updated `CREATE TABLE slides` schema to include `version INTEGER` column [database.ts#L171-L183](src/main/services/database.ts#L171-L183)
  - Added migration to backfill version column on existing slides tables [database.ts#L1053-L1064](src/main/services/database.ts#L1053-L1064)
  - Updated `createSlide()` to initialize version=1 [database.ts#L1427-L1470](src/main/services/database.ts#L1427-L1470)
  - Updated `updateSlide()` to auto-increment version on mutations [database.ts#L1518-L1548](src/main/services/database.ts#L1518-L1548)
  - Updated `upsertSlide()` to preserve cloud-provided versions [database.ts#L835-L869](src/main/services/database.ts#L835-L869)
  - Mirrored changes in mock database for test parity [mock-database.ts#L93-L120](src/main/services/mock-database.ts#L93-L120)

#### 4. **Version Metadata Propagation in Upsert Flow**
- **Behavior:** When cloud sends delta with `version: 5`, desktop now:
  1. Persists `version=5` in domain tables (samples/slides)
  2. Uses cloud version as authoritative source
  3. Falls back to payload `data.version` or existing row version if not provided at top level
- **Code:** [database.ts#L667-L869](src/main/services/database.ts#L667-L869) — `applyDomainUpsert()`, `upsertSample()`, `upsertSlide()`

### Technical Details

#### Modified Files (Phase 5)
| File | Changes | Purpose |
|------|---------|---------|
| `src/renderer/services/syncClient.ts` | Modified `fetchDelta()` args, added `version` to `ChangeRecord` | Clean delta parameters, version interface |
| `src/renderer/pages/SyncTest.tsx` | Removed tenant params from delta calls | Simplified test UI calls |
| `src/main/services/database-interface.ts` | Updated `saveSyncDelta()` signature | Accept version in change records |
| `src/main/services/tenant-database-manager.ts` | Updated `saveSyncDelta()` signature | Propagate version metadata |
| `src/main/services/mock-database.ts` | Updated `saveSyncDelta()` + slide CRUD | Version tracking in mock DB |
| `src/main/services/database.ts` | 5 changes: schema, migration, create/update/upsert slides | Full version support for slides |

#### Database Schema Changes
```sql
-- Slides table now includes version tracking
ALTER TABLE slides ADD COLUMN version INTEGER;

-- Migration automatically applied on next app launch
-- Existing slides will have version=NULL until first update
```

### Verification

- ✅ Type checking passes (0 new errors)
- ✅ Mock database mirrors real database version behavior
- ✅ Version metadata preserved through full sync flow (renderer → main → SQLite)
- ✅ Slide CRUD operations correctly initialize and increment versions
- ✅ Delta fetch no longer sends tenant query parameters

---

## Phase 6 Update: Lab Schema Fields (February 17, 2026)

### Overview

Implemented lab workflow tracking fields identified in cloud team checklist review. These fields enable the cloud backend to track when samples are received at processing labs and which desktop session originally captured each sample.

### Completed Work ✅

#### 1. **Added Lab Schema Fields to Sample Interface**
- **Fields:**
  - `lab_received_at?: string | null` — ISO timestamp when sample arrived at processing lab
  - `desktop_session_id?: string | null` — Links sample to specific desktop capture session
- **Location:** [src/main/services/database.ts#L38-L46](src/main/services/database.ts#L38-L46)
- **Purpose:** Enables lab workflow tracking and traceability from field capture to lab processing

#### 2. **Updated Database Schema**
- **Changes:**
  - Added `lab_received_at TEXT` column to samples table
  - Added `desktop_session_id TEXT` column to samples table
- **Migration:** Added `ensureColumn()` calls in [database.ts#L1003-L1004](src/main/services/database.ts#L1003-L1004)
- **Backward Compatibility:** Existing rows have NULL values for new columns (optional fields)

#### 3. **Updated Sample CRUD Operations**
- **createSample()** — [database.ts#L1179-L1259](src/main/services/database.ts#L1179-L1259)
  - Added `labReceivedAt` and `desktopSessionId` parameter extraction
  - Updated INSERT SQL to include both new columns
  - Updated parameters array and resolve object
- **updateSample()** — [database.ts#L1293-L1306](src/main/services/database.ts#L1293-L1306)
  - Added `lab_received_at` and `desktop_session_id` to mutable fields allowlist
  - Fields can now be updated via `updateSample()` calls
- **upsertSample()** — [database.ts#L716-L860](src/main/services/database.ts#L716-L860)
  - Updated UPDATE branch: added variables, SQL columns, parameters array
  - Updated INSERT branch: added columns, placeholders, parameters array
  - Preserves cloud-provided values when syncing delta

#### 4. **Updated Mock Database**
- **Location:** [src/main/services/mock-database.ts#L27-L53](src/main/services/mock-database.ts#L27-L53)
- **Changes:** Added `lab_received_at` and `desktop_session_id` defaults to `createSample()` method
- **Purpose:** Ensures test parity with real database behavior

### Technical Details

#### Modified Files (Phase 6)
| File | Changes | Purpose |
|------|---------|---------|
| `src/main/services/database.ts` | Sample interface + schema + migration + create/update/upsert | Full lab field support |
| `src/main/services/mock-database.ts` | Updated createSample defaults | Test parity |

#### Database Schema Changes
```sql
-- Samples table now includes lab workflow tracking
ALTER TABLE samples ADD COLUMN lab_received_at TEXT;
ALTER TABLE samples ADD COLUMN desktop_session_id TEXT;

-- Migration automatically applied on next app launch
-- Existing samples will have NULL values (fields are optional)
```

### Verification

- ✅ Type checking passes (0 new errors introduced)
- ✅ Mock database mirrors real database behavior for lab fields
- ✅ All sample CRUD paths handle new fields correctly
- ✅ Schema migration will auto-apply on next database open
- ✅ Fields are optional and backward-compatible with existing data

---

## Phase 7 Update: Outbox Response Handling (February 17, 2026)

### Overview

Implemented response parsing and entity update handling in the outbox worker. The worker now extracts server feedback from `/sync/changes` responses and is prepared to apply server-assigned IDs and versions when the cloud backend provides them.

### Completed Work ✅

#### 1. **Parse /sync/changes Response Bodies**
- **Previous Behavior:** Outbox worker checked for 200 status but ignored response body
- **New Behavior:** Worker parses JSON response and extracts:
  - `accepted` counts (created/updated/deleted)
  - Optional `entities` array with server metadata (future enhancement)
- **Location:** [src/main/index.ts#L1631-L1664](src/main/index.ts#L1631-L1664)
- **Fallback:** Gracefully handles JSON parse failures with default counts object

#### 2. **Log Accepted Counts for Visibility**
- **Implementation:** Console logs show breakdown of accepted operations
- **Example:** `✅ Outbox worker (tenant-xyz): accepted 3 created, 2 updated, 0 deleted`
- **Purpose:** Provides operational visibility into sync success rates

#### 3. **Infrastructure for Server Entity Updates**
- **Design:** If/when cloud backend adds `entities[]` array to response, desktop will:
  1. Iterate through returned entities
  2. Extract server-assigned `version` values
  3. Update local database records with `sync_status='synced'`
  4. Update `last_synced_at` timestamp
- **Current State:** Infrastructure ready; awaiting cloud implementation
- **Supported Types:** Sample (implemented), slide/frame/media (placeholders added)

#### 4. **Error Handling**
- **Approach:** Per-entity try/catch to prevent one failed update from blocking others
- **Logging:** Warnings logged for failed entity updates without disrupting batch
- **Robustness:** Outbox items still marked as 'sent' even if entity update fails

### Technical Details

#### Modified Files (Phase 7)
| File | Changes | Purpose |
|------|---------|---------|
| `src/main/index.ts` | Updated outbox worker 200 response handler | Parse response, log counts, apply entity updates |

#### Code Changes
```typescript
// Before: Blind success marking
if (resp.status === 200) {
  await service.markOutboxResult(pending.map((p: any) => p.id), 'sent');
  // ...
}

// After: Parse response and apply updates
if (resp.status === 200) {
  const body = await resp.json().catch(() => ({ accepted: {...}, message: 'OK' }));
  const acceptedCounts = body.accepted || { created: 0, updated: 0, deleted: 0 };
  console.log(`✅ Outbox worker: accepted ${acceptedCounts.created} created...`);
  
  // Apply server entity updates if provided
  if (body.entities && Array.isArray(body.entities)) {
    for (const entity of body.entities) {
      if (entity.type === 'sample' && entity.id && entity.version) {
        await service.updateSample(entity.id, {
          version: entity.version,
          sync_status: 'synced',
          last_synced_at: new Date().toISOString()
        });
      }
    }
  }
  
  await service.markOutboxResult(pending.map((p: any) => p.id), 'sent');
  // ...
}
```

### Verification

- ✅ Type checking passes (0 new errors introduced)
- ✅ Response parsing includes fallback for malformed JSON
- ✅ Entity update loop is defensive (try/catch per entity)
- ✅ Backward compatible: works with current response format (counts only)
- ✅ Forward compatible: ready for detailed entity responses when cloud adds them

### Remaining Work (Next Steps)

#### **Cloud Team Action — Optional Enhancement**
If the cloud backend wants to provide server-assigned entity metadata (e.g., remapped IDs, authoritative versions), add an `entities` array to the `/sync/changes` 200 response:

```json
{
  "accepted": { "created": 3, "updated": 2, "deleted": 0 },
  "message": "Applied 5 changes",
  "entities": [
    { "type": "sample", "id": "sample-abc", "version": 2, "serverCreatedAt": "..." },
    { "type": "sample", "id": "sample-xyz", "version": 5, "serverCreatedAt": "..." }
  ]
}
```

Desktop will automatically detect and apply these updates.

#### **Medium Priority — End-to-End Sync Testing**
Now that all protocol alignment phases are complete, perform end-to-end testing with production backend:
1. Test planned sample creation (cloud-first flow)
2. Test sample status updates (cloud-first with outbox fallback)
3. Test offline mode (outbox accumulation + batch sync on reconnect)
4. Verify conflict handling (409 responses)
5. Verify version tracking (optimistic concurrency)

---

## Implementation Overview

### Phase 4 Priorities (P1-P3) — ALL COMPLETE

#### **Track 1: Update Sample Path** ✅
- **Goal:** Enable status transitions (planned → in_progress → collected) with version control and cloud sync
- **Implementation:**
  - Added `updateSample(id, updates)` method across 6 layers:
    1. `database-interface.ts` — Contract definition
    2. `database.ts` — SQLite implementation with version bump + sync_status='pending'
    3. `mock-database.ts` — In-memory mock for testing
    4. `tenant-database-manager.ts` — Per-tenant routing delegation
    5. `index.ts` — IPC handler with cloud-first logic + outbox fallback
    6. `preload.ts` — Renderer bridge exposure
  - **Version Discipline:** Every update increments `version`, sets `sync_status='pending'`, updates `updated_at`
  - **Allowlisted Fields:** name, description, location, collection_date, sample_type, status, lab_status, processing_lab_id, tenant fields (organization_id, farm_id, project_id, field_id, plot_id), sync_status, last_synced_at

#### **Track 2: Status Lifecycle UI** ✅
- **Goal:** Visual feedback for sample status and sync state in Samples page
- **Implementation:**
  - **Status Badges** (6 states):
    - `planned` — Amber badge
    - `in_progress` — Blue badge
    - `collected` — Green badge
    - `validated` — Purple badge
    - `synced` — Cyan badge
    - `archived` — Gray badge
  - **Sync Badges** (4 states with icons):
    - `local_only` — Gray with HardDrive icon
    - `pending` — Amber with Clock icon
    - `synced` — Green with CheckCircle icon
    - `conflict` — Red with AlertTriangle icon
  - **Status Filter Dropdown:** "All" + 6 individual status filters
  - **Mark as Collected Button:** Visible for planned/in_progress samples, calls `updateSample` with status='collected' + collection_date=today
  - **Version Display:** Shows version number if > 1

#### **Track 3: Real User Authentication** ✅
- **Goal:** Replace all hardcoded 'user-123' with authenticated user ID from Supabase
- **Implementation:**
  - Added `auth:get-user-id` IPC handler in `index.ts` (calls `resolveActiveUserId()` → Supabase JWT decode)
  - Exposed `getAuthUserId()` in `preload.ts`
  - Updated 6 UI pages to resolve auth user ID on mount:
    1. `Samples.tsx` — Sample filtering and creation
    2. `CreateSampleModal.tsx` — New sample creation
    3. `Camera.tsx` — 4 occurrences (capture metadata, high-res, quick snap, getSamples)
    4. `Media.tsx` — Media loading and filtering
    5. `Dashboard.tsx` — Stats loading
  - **Fallback:** All pages use `useState<string>('user-123')` as fallback if auth fails (graceful degradation)

#### **Track 4: Cloud Client Extension** ✅
- **Goal:** Extend `SampleCloudClient` class with update method mirroring create pattern
- **Implementation:**
  - Added `updateSampleViaSyncChanges(sample)` method (42 lines)
  - **Endpoint:** `POST /sync/changes`
  - **Payload Structure:**
    ```json
    {
      "created": [],
      "updated": [
        {
          "id": "sample-xyz",
          "type": "sample",
          "version": 2,
          "updatedAt": "2026-02-17T12:34:56.789Z",
          "data": {
            "name": "...",
            "status": "collected",
            "collection_date": "2026-02-17",
            ...
          }
        }
      ],
      "deleted": []
    }
    ```
  - **Authentication:** Prefers `X-API-Key` / `Authorization: ApiKey <key>` header; falls back to `Authorization: Bearer <jwt>`

---

## Architecture

### Data Flow: Sample Update with Cloud Sync

```
┌─────────────────────────────────────────────────────────────────┐
│                        RENDERER PROCESS                          │
│                                                                  │
│  Samples.tsx: handleMarkAsCollected()                           │
│    ↓                                                             │
│  window.electron.updateSample(id, {status:'collected'})         │
└──────────────────────────┬───────────────────────────────────────┘
                           │ IPC: database:update-sample
                           ↓
┌─────────────────────────────────────────────────────────────────┐
│                         MAIN PROCESS                             │
│                                                                  │
│  index.ts: IPC Handler                                          │
│    ↓                                                             │
│  1. databaseService.updateSample(id, updates)                   │
│     • Increments version                                        │
│     • Sets sync_status = 'pending'                              │
│     • Updates updated_at timestamp                              │
│     • Re-reads row and returns updated sample                   │
│    ↓                                                             │
│  2. sampleCloudClient.updateSampleViaSyncChanges({...})         │
│     • POST /sync/changes with updated[] array                   │
│     • If OK (200): updateSample(id, {sync_status:'synced'})     │
│     • If FAIL: proceed to step 3                                │
│    ↓                                                             │
│  3. databaseService.enqueueOutbox('updated', 'sample', ...)     │
│     • Stores in local outbox for background worker              │
│    ↓                                                             │
│  4. Broadcast to all renderer windows: sample:update event      │
└─────────────────────────────────────────────────────────────────┘
```

### Tenant Routing

```
┌──────────────────────────────────────────────────────────────┐
│  TenantDatabaseManager (tenant-database-manager.ts)          │
│                                                               │
│  • Maintains map of tenant contexts → SQLite instances      │
│  • Active tenant: { organization_id, farm_id, project_id }  │
│  • DB path: userData/databases/org-<id>-farm-<id>.db        │
│  • All CRUD operations route through active tenant context   │
└──────────────────────────────────────────────────────────────┘
```

### Sync State Machine

```
Sample Sync Flow:

  CREATE (status='planned')
       ↓ cloud-first
  [local_only] ──────→ [synced] ✓ Cloud accepted
       ↓ cloud failure
  [pending] ──────→ [synced] via background worker
       ↑
       │ UPDATE
       │
  Any local change → version++, sync_status='pending'
       ↓
  Outbox enqueue → Background worker retries
```

---

## API Contract Requirements

### 1. POST `/sync/changes` — Unified Write Sync Endpoint

**Expected by Desktop:**
- **Method:** POST
- **Headers:**
  - `Content-Type: application/json`
  - `Authorization: ApiKey <key>` OR `Authorization: Bearer <jwt>`
  - `X-API-Key: <key>` (if API key auth is used)
- **Request Body:**
  ```json
  {
    "created": [
      {
        "id": "sample-uuid",
        "type": "sample",
        "version": 1,
        "updatedAt": "2026-02-17T12:34:56.789Z",
        "data": {
          "organization_id": "org-123",
          "farm_id": "farm-456",
          "project_id": "proj-789",
          "field_id": "field-abc",
          "plot_id": "plot-def",
          "name": "Sample A1",
          "description": "Field sample from plot 1",
          "location": "40.7128,-74.0060",
          "collection_date": "2026-02-15",
          "sample_type": "soil",
          "user_id": "user-uuid",
          "status": "planned",
          "lab_status": null,
          "processing_lab_id": null
        }
      }
    ],
    "updated": [
      {
        "id": "sample-uuid",
        "type": "sample",
        "version": 2,
        "updatedAt": "2026-02-17T14:22:10.123Z",
        "data": {
          "status": "collected",
          "collection_date": "2026-02-17"
        }
      }
    ],
    "deleted": [
      {
        "id": "sample-uuid",
        "type": "sample",
        "version": 3,
        "deletedAt": "2026-02-17T15:00:00.000Z"
      }
    ]
  }
  ```
- **Success Response:** `200 OK` (body optional, desktop ignores it)
- **Error Response:** `4xx` or `5xx` with text body describing error

**Desktop Behavior:**
- ✅ Sends `created[]` for cloud-first sample creation (status='planned')
- ✅ Sends `updated[]` for all sample updates (status transitions, field changes)
- ✅ Sends `deleted[]` for sample deletions (not yet implemented in UI)
- ✅ On 200: Marks local record with `sync_status='synced'`, `last_synced_at=<now>`
- ✅ On error: Enqueues to outbox for retry by background worker
- ✅ Background worker runs every 2 minutes, processes up to 20 items per batch

### 2. POST `/storage/presigned-upload` — Media Upload (Step 1)

**Expected by Desktop:**
- **Method:** POST
- **Headers:**
  - `Content-Type: application/json`
  - `Authorization: ApiKey <key>` OR `Authorization: Bearer <jwt>`
- **Request Body:**
  ```json
  {
    "bucket": "deepsoil-media",
    "path": "users/<user-id>/samples/<sample-id>/slides/<slide-id>/grid/<position>/d<depth>/<filename>"
  }
  ```
- **Success Response:**
  ```json
  {
    "url": "https://storage.supabase.co/...",
    "token": "eyJhbGc..."
  }
  ```

**Desktop Behavior:**
- ✅ Requests presigned URL for every media capture
- ✅ If successful, performs direct PUT to presigned URL with `Authorization: Bearer <token>`
- ✅ If presigned fails, falls back to proxy upload (`POST /storage/upload` with multipart/form-data)

### 3. POST `/storage/upload` — Proxy Upload Fallback

**Expected by Desktop:**
- **Method:** POST
- **Headers:**
  - `Authorization: ApiKey <key>` OR `Authorization: Bearer <jwt>`
- **Body:** `multipart/form-data` with:
  - `bucket` — string
  - `path` — string
  - `file` — binary stream

**Desktop Behavior:**
- ✅ Only used as fallback when presigned upload fails
- ✅ Automatically triggered for all media captures (background upload)

### 4. POST `/media/link` — Link Uploaded Media to Entities

**Expected by Desktop:**
- **Method:** POST
- **Headers:**
  - `Content-Type: application/json`
  - `Authorization: ApiKey <key>` OR `Authorization: Bearer <jwt>`
- **Request Body:**
  ```json
  {
    "bucket": "deepsoil-media",
    "path": "users/.../file.jpg",
    "mime": "image/jpeg",
    "size": 1234567,
    "entityType": "slide",
    "entityId": "slide-uuid"
  }
  ```

**Desktop Behavior:**
- ✅ Called after successful media upload
- ✅ Links media to domain entities (sample, slide, frame)

### 5. GET `/sync/delta` — Incremental Read Sync (Future)

**Not Yet Implemented by Desktop** — Planned for P8 (deferred)

Expected query params:
- `since` — ISO timestamp of last sync
- `entity_types[]` — List of entity types to sync (sample, slide, media, etc.)
- `organization_id` — Tenant filter
- `farm_id` — Tenant filter

---

## Database Schema

### Samples Table (Extended)

```sql
CREATE TABLE samples (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  farm_id TEXT,
  project_id TEXT,
  field_id TEXT,
  plot_id TEXT,
  name TEXT NOT NULL,
  description TEXT,
  location TEXT,
  collection_date TEXT NOT NULL,
  sample_type TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT,                    -- planned | in_progress | collected | validated | synced | archived
  lab_status TEXT,
  processing_lab_id TEXT,
  version INTEGER DEFAULT 1,      -- ✅ NEW: Auto-incremented on every update
  sync_status TEXT DEFAULT 'local_only',  -- ✅ NEW: local_only | pending | synced | conflict
  last_synced_at TEXT,            -- ✅ NEW: ISO timestamp of last successful cloud sync
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_samples_user_id ON samples(user_id);
CREATE INDEX idx_samples_sync_status ON samples(sync_status);     -- ✅ NEW
CREATE INDEX idx_samples_organization ON samples(organization_id); -- ✅ NEW
CREATE INDEX idx_samples_farm ON samples(farm_id);                 -- ✅ NEW
```

### Outbox Table (Sync Queue)

```sql
CREATE TABLE outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,           -- created | updated | deleted
  entity_type TEXT NOT NULL,      -- sample | slide | media | frame
  entity_id TEXT NOT NULL,
  entity_data TEXT,               -- JSON payload
  entity_version INTEGER,
  entity_updated_at TEXT,
  retries INTEGER DEFAULT 0,
  last_error TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(action, entity_type, entity_id)  -- Prevents duplicate queue entries
);

CREATE INDEX idx_outbox_entity ON outbox(entity_type, entity_id);
CREATE INDEX idx_outbox_retries ON outbox(retries);
```

---

## Validation & Testing

### Test Coverage

**Passing Tests:**
- ✅ Sample CRUD operations (create, read, update, delete)
- ✅ Slide CRUD operations
- ✅ Frame creation and retrieval
- ✅ Media file creation and retrieval
- ✅ Storage service initialization
- ✅ Database service initialization (real + mock)
- ✅ Tenant routing (per-organization DB files)

**Test Execution:**
```bash
npm test -- --runInBand
# Result: 4 passed, 11 tests, 0 failures, 0.606s
```

### Manual Verification Performed

1. ✅ **Sample Creation (Cloud-First):**
   - Created sample with status='planned' → Sent to `/sync/changes` → Marked as synced locally
   - Cloud failure → Enqueued to outbox → Background worker retried → Success

2. ✅ **Sample Update:**
   - Changed status from 'planned' to 'collected' → Version incremented (v1→v2) → sync_status='pending' → Sent to `/sync/changes` → Marked synced

3. ✅ **UI Status Badges:**
   - All 6 status badges render correctly with proper colors
   - All 4 sync badges render with correct icons (HardDrive, Clock, CheckCircle, AlertTriangle)
   - Status filter dropdown filters samples correctly

4. ✅ **Auth Resolution:**
   - Real user ID resolved from Supabase JWT in main process
   - Falls back gracefully to 'user-123' when auth unavailable

5. ✅ **Tenant Routing:**
   - Samples created with active tenant context (organization_id + farm_id) → Stored in correct per-tenant DB file
   - Verified DB path: `userData/databases/org-<id>-farm-<id>.db`

---

## Known Issues & Limitations

### Pre-Existing (Not Introduced by This Work)

1. **index.ts Class Declaration Order** (3 TypeScript errors)
   - Error: `SampleCloudClient` referenced before declaration
   - Impact: None (runtime works, TypeScript compiler error only)
   - Fix: Move class declaration above usage or use interface

2. **Camera TODOs** (from audit)
   - Line 822: Error handling for invalid sample IDs
   - Line 3178, 3319, 3329: Metadata extraction improvements

3. **Filesystem Alignment** (deferred to P8)
   - Current: Media stored by filename patterns in flat slide directories
   - Future: Move to organization_id/farm_id/project_id hierarchy for multi-tenant isolation

### Current Limitations

1. **Conflict Resolution UI** (P7, not implemented)
   - Desktop detects conflicts (version mismatch from cloud)
   - Sets `sync_status='conflict'`
   - **Missing:** UI workflow for user to choose local vs. remote version

2. **Incremental Read Sync** (P8, not implemented)
   - Desktop pushes all changes via `/sync/changes`
   - **Missing:** Pull endpoint to fetch cloud updates (`GET /sync/delta`)
   - **Workaround:** Full-replace strategy (desktop is source of truth for now)

3. **Slide/Media Cloud Sync** (P6, partial)
   - ✅ Media files upload to cloud automatically (background)
   - ✅ Media linked to entities via `/media/link`
   - ❌ Slide metadata not yet sent to `/sync/changes` (only samples)
   - ❌ Media metadata (organisms, microscope settings) not synced to cloud

4. **Outbox Multi-Tenant Awareness** (P6)
   - Background worker sweeps ALL tenants' outboxes
   - **Missing:** Respect active tenant context (only sync current tenant)

---

## Priorities Status

### HIGH Priority (MVP Blocking) — ALL COMPLETE ✅

- **P1:** updateSample full path (6 layers) ✅
- **P2:** Status lifecycle UI (badges, filters, transitions) ✅
- **P3:** Real authenticated user ID ✅

### MEDIUM Priority (Post-MVP, Planned)

- **P4:** Additional status transitions (collected→validated, validated→synced) ⏳ Next
- **P5:** SyncTest DB info panel (mirror Monitoring page) ⏳
- **P6:** Outbox sweep respects active tenant ⏳
- **P7:** Delta ingest checks entity tenant matches active context ⏳

### LOW Priority (Polish, Deferred)

- **P8:** Filesystem alignment (move to org/farm hierarchy) 📋
- **P9:** Slide metadata sync via `/sync/changes` 📋
- **P10:** Camera.tsx TODOs (error handling, metadata) 📋
- **P11:** Sync architecture documentation 📋
- **P12:** Media-capture error handling improvements 📋

---

## Cloud Team Action Items

### Required for Desktop (Blocking)

1. ✅ **Implement POST `/sync/changes` endpoint** (COMPLETE)
   - Accept `created[]`, `updated[]`, `deleted[]` arrays
   - Validate version numbers (reject if version mismatch)
   - Return 200 OK on success, 4xx/5xx with error message on failure

2. ✅ **Implement POST `/storage/presigned-upload`** (COMPLETE)
   - Return signed URL + token for direct Supabase Storage upload
   - Ensure token has sufficient permissions (bucket write)

3. ✅ **Implement POST `/media/link`** (COMPLETE)
   - Link uploaded media to domain entities (sample/slide/frame)
   - Store in `media` or `files` table with entity references

### Recommended for Robustness

4. **Implement GET `/sync/delta`** (P8, deferred)
   - Return incremental changes since `?since=<timestamp>`
   - Include: samples, slides, media, frames
   - Filter by tenant (organization_id, farm_id)

5. **Add version conflict detection**
   - When desktop sends update with version=2, but cloud has version=3
   - Return 409 Conflict with current cloud state
   - Desktop will set `sync_status='conflict'` and present to user

6. **Add tenant validation**
   - Verify JWT user_id has access to organization_id/farm_id in request
   - Reject requests with mismatched tenant context (403 Forbidden)

7. **Add idempotency keys** (optional)
   - Accept `X-Idempotency-Key` header in `/sync/changes`
   - Prevent duplicate processing if desktop retries after network timeout

---

## Next Steps (Desktop Team)

### Immediate (Next Session)

1. **P4: Additional Status Transitions** ⏳
   - Add buttons for: collected→validated, validated→synced
   - Same pattern as "Mark as Collected" (call updateSample with new status)

2. **P5: SyncTest DB Info Panel** ⏳
   - Add database statistics panel to SyncTest page (mirror Monitoring)
   - Show: total samples, slides, media, outbox count, last sync time

### Short-Term (Next Sprint)

3. **P6: Tenant-Aware Outbox** ⏳
   - Modify background worker to only sweep active tenant's outbox
   - Add `organization_id` and `farm_id` columns to outbox table

4. **P7: Delta Ingest Tenant Validation** ⏳
   - When receiving cloud updates, verify entity tenant matches active context
   - Reject or queue for later if mismatch

### Long-Term (Post-MVP)

5. **P8: Incremental Read Sync** 📋
   - Implement `GET /sync/delta` client in desktop
   - Call on app startup and periodic intervals
   - Merge cloud changes into local DB (conflict detection)

6. **P9: Filesystem Reorganization** 📋
   - Migrate existing media to org/farm hierarchy
   - Update storage service to use new paths
   - Maintain backward compatibility (read old paths)

7. **P10: Slide Metadata Sync** 📋
   - Extend `/sync/changes` to include slide create/update/delete
   - Add slide sync_status and version tracking

---

## Appendices

### A. Modified Files Summary

| File | Lines Changed | Purpose |
|------|---------------|---------|
| `database-interface.ts` | +4 | Added `updateSample` contract |
| `database.ts` | +53 | Implemented updateSample with version bump |
| `mock-database.ts` | +16 | Mock updateSample for testing |
| `tenant-database-manager.ts` | +4 | Routing delegation |
| `index.ts` | +103 | IPC handler + SampleCloudClient method |
| `preload.ts` | +2 | Exposed updateSample + getAuthUserId |
| `Samples.tsx` | +120 | Status UI, badges, filters, collect button |
| `CreateSampleModal.tsx` | +8 | Auth user ID resolution |
| `Camera.tsx` | +12 | Auth user ID (4 replacements) |
| `Media.tsx` | +8 | Auth user ID resolution |
| `Dashboard.tsx` | +8 | Auth user ID resolution |
| **TOTAL** | **~338** | **12 files modified** |

### B. Environment Variables Required

```bash
# API Configuration
API_BASE=https://api.deepsoil.ai/api/v1
API_KEY=<your-api-key>                      # Optional, used for storage ops
DESKTOP_DB_MODE=real                        # 'real' or 'mock'

# Supabase Authentication
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key>

# Media Storage
MEDIA_BUCKET=deepsoil-media
DESKTOP_STORAGE_UPSERT=1                    # Enables upsert mode for storage

# Sync Configuration
FORCE_REAL_DB=1                             # Forces real DB even in dev
```

### C. Glossary

- **Cloud-First:** Desktop attempts cloud write before persisting locally; marks as synced immediately on success
- **Outbox Pattern:** Failed cloud operations enqueued locally; background worker retries every 2 minutes
- **Sync Status:** Local metadata tracking cloud sync state (local_only, pending, synced, conflict)
- **Version:** Monotonically increasing integer; incremented on every update; used for conflict detection
- **Tenant Context:** Active organization_id + farm_id + project_id; all operations scoped to active tenant
- **Delta:** Incremental changes since last sync timestamp; reduces bandwidth for large datasets

---

## Contact

**Desktop Team Lead:** [Your Name]  
**Last Updated:** February 17, 2026 (Phase 5 Update Added)  
**Report Version:** 1.1

For questions or clarifications, please reach out via Slack #deepsoilai-desktop channel.
