# Phase L2 Desktop Implementation Guide
**Lab Queue & Claim Flows**

*Status:* Ready to implement  
*Prerequisites:* Phase L1 (Core Sync) ✅ Complete  
*Target:* Enable lab operators to manage multi-client sample queues and claim samples for microscopy processing  
*Date:* February 17, 2026

---

## Executive Summary

Phase L2 brings **lab-specific workflows** to the Desktop app. With Phase L1's core sync engine validated, Desktop can now:

1. **Display multi-client lab queues** with samples awaiting or undergoing microscopy
2. **Claim samples** for processing using lab operator credentials
3. **Track lab-specific status** independently from sample lifecycle status
4. **Maintain tenant context** to safely serve many growers from a single lab

This phase does **not** include slide/frame creation or the lab-specific media pipeline (`/sync/presign`/`/sync/confirm-upload`) — those are Phase L3.

---

## What's New in Phase L2

### 1. Tenant Context API

**Base path:** `/api/v1/tenant`  
**Purpose:** Provide stable org/farm/project hierarchy for Desktop context pickers

Desktop must call **on startup or login:**

```http
GET /api/v1/tenant/hierarchy
Authorization: Bearer <jwt-with-sync-scope>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "organization": {
      "id": "user-uuid",
      "name": "Acme Farms",
      "type": "business",
      "created_at": "2025-01-01T00:00:00Z",
      "metadata": { "email": "...", "role": "..." }
    },
    "farms": [
      {
        "id": "farm-uuid",
        "organization_id": "user-uuid",
        "name": "North Valley",
        "description": "Primary growing site",
        "location": "38.5816° N, 121.4944° W",
        "created_at": "...",
        "updated_at": "..."
      }
    ],
    "projects": [
      {
        "id": "project-uuid",
        "organization_id": "user-uuid",
        "farm_id": "farm-uuid",
        "name": "Field 12 - Corn",
        "type": "field",
        "location": "Block A",
        "created_at": "...",
        "updated_at": "..."
      }
    ]
  },
  "counts": { "farms": 1, "projects": 3 }
}
```

**Desktop Actions:**
- Cache this hierarchy locally (IndexedDB/SQLite)
- Populate farm/project dropdowns
- Use `organization_id`, `farm_id`, `project_id` for local data partitioning
- Refresh on login, periodically (e.g., every 30 minutes), or when explicitly requested

**Additional Endpoints (if needed):**
- `GET /api/v1/tenant/organization` - Just the organization
- `GET /api/v1/tenant/farms` - List all farms
- `GET /api/v1/tenant/farms/:farmId` - Single farm
- `GET /api/v1/tenant/farms/:farmId/projects` - Projects for a farm
- `GET /api/v1/tenant/projects/:projectId` - Single project

---

### 2. Lab Queue View

**Purpose:** Show samples awaiting or undergoing lab processing, grouped by client/farm/project.

**Data Source:** Use existing `/api/v1/sync/delta` to fetch samples with lab-related fields:
- `processing_lab_id` - Which lab is processing this sample (if any)
- `lab_status` - `pending | in_progress | complete`
- `lab_received_at` - When lab first claimed/received the sample
- `desktop_session_id` - Correlation ID for this Desktop session

**UI Requirements:**

#### Queue List
- **Columns:**
  - Sample Name
  - Client Name (from sample metadata or tenant context)
  - Farm / Project (use `farm_id`, `project_id` to look up names from tenant context)
  - Sample Status (lifecycle: `planned`, `collected`, `validated`)
  - Lab Status (`pending`, `in_progress`, `complete`)
  - Last Updated
  - Actions (Claim / Open / Mark Complete)

- **Filters:**
  - Lab Status: All / Pending / In Progress / Complete
  - Client: All / [Client A] / [Client B] / ...
  - Farm: All / [Farm list from tenant context]
  - Project: All / [Project list from tenant context]
  - Sample Status: All / Planned / Collected / Validated / Synced

- **Grouping:**
  - By Client (default recommended)
  - By Farm
  - By Project
  - By Lab Status

- **Empty States:**
  - "No samples in queue" — show when no samples match filters
  - "Connect to a lab" — if operator has no lab assignments

#### Sample Context Header (Always Visible)
When working on a sample (detail view, capture screen, etc.), display:

```
┌─────────────────────────────────────────────────────────────┐
│ 🔬 Lab: Acme Soil Lab                                       │
│ Sample: NS-2026-001                                         │
│ Client: GreenField Organics                                 │
│ Farm: North Valley → Field 12 - Corn                        │
│ Status: Collected ✅  |  Lab Status: In Progress 🔬         │
└─────────────────────────────────────────────────────────────┘
```

---

### 3. Claim Sample Flow

**Endpoint:** `POST /api/v1/sync/claim-sample`

**When to use:**
- Operator clicks "Claim" button on a pending or unclaimed sample
- Desktop wants to associate a sample with the current microscope session

**Request:**
```json
{
  "sampleId": "sample-uuid",
  "labId": "lab-uuid",  // Optional; inferred from JWT lab context if omitted
  "desktopSessionId": "desktop-session-abc123"  // Optional; correlation ID
}
```

**Success Response (200):**
```json
{
  "claimed": true,
  "sample": {
    "id": "sample-uuid",
    "processing_lab_id": "lab-uuid",
    "lab_status": "in_progress",
    "lab_received_at": "2026-02-17T10:30:00Z",
    "desktop_session_id": "desktop-session-abc123",
    "version": 5,
    "updatedAt": "2026-02-17T10:30:00Z",
    // ... rest of sample fields
  }
}
```

**Desktop Actions:**
1. Call `/sync/claim-sample` with `sampleId` and optional `desktopSessionId`
2. On success:
   - Update local sample record with new `processing_lab_id`, `lab_status`, `lab_received_at`, `desktop_session_id`, `version`
   - Move sample to "In Progress" section of queue
   - Open sample detail/capture view
3. On error:
   - `401 UNAUTHORIZED` → Prompt re-auth
   - `403 NOT_OPERATOR` → Show "You are not authorized to claim samples for this lab"
   - `404 NOT_FOUND` → Show "Sample not found"
   - `409 ALREADY_CLAIMED` → Show "This sample is already being processed by [Lab Name]"

**UI Flow:**
```
[Queue List] → User clicks "Claim" on sample
   ↓
Desktop calls POST /sync/claim-sample
   ↓
Backend verifies operator, updates sample
   ↓
Desktop updates local record, opens sample
   ↓
[Sample Detail View with Context Header]
```

---

### 4. Link Sample via Code Flow

**Endpoint:** `POST /api/v1/sync/link-sample`

**When to use:**
- Ad-hoc linking when no persistent lab connection exists
- Client generates a `link_code` in cloud app and shares it with operator
- Operator enters the code in Desktop to link sample to session

**Request:**
```json
{
  "linkCode": "SOIL2026",  // 6-20 character code, case-insensitive
  "desktopSessionId": "desktop-session-xyz789"  // Optional
}
```

**Success Response (200):**
```json
{
  "linked": true,
  "sampleId": "sample-uuid",
  "sample": {
    "id": "sample-uuid",
    "lab_status": "in_progress",
    "lab_received_at": "2026-02-17T10:45:00Z",
    "desktop_session_id": "desktop-session-xyz789",
    "version": 3,
    "updatedAt": "2026-02-17T10:45:00Z",
    // ... rest of sample fields
  }
}
```

**Desktop Actions:**
1. Show "Link Sample" dialog with input field for link code
2. Call `/sync/link-sample` with code and optional session ID
3. On success:
   - Fetch full sample via `/sync/delta` (or use returned `sample` object)
   - Store locally with updated lab fields and `version`
   - Open sample detail/capture view
4. On error:
   - `401 UNAUTHORIZED` → Prompt re-auth
   - `404 INVALID_CODE` → Show "Invalid or expired link code"
   - `409 ALREADY_LINKED` → Show "This sample is already linked to a Desktop session"

**UI Flow:**
```
[Menu/Toolbar] → User clicks "Link Sample via Code"
   ↓
Desktop shows dialog: [Enter Code: ______] [Link]
   ↓
User enters code, clicks Link
   ↓
Desktop calls POST /sync/link-sample
   ↓
Backend validates code, updates sample
   ↓
Desktop fetches sample, opens detail view
```

---

### 5. Lab Status Transitions

Desktop operators drive lab status through these states:

```
pending → in_progress → complete
```

**State Changes:**

- **pending → in_progress:**
  - Triggered by: `/sync/claim-sample` or `/sync/link-sample`
  - Sets: `lab_received_at`, `desktop_session_id`

- **in_progress → complete:**
  - Triggered by: Operator clicks "Mark Lab Work Complete" button
  - Desktop updates local sample: `lab_status = 'complete'`
  - Syncs via `POST /sync/changes`:
    ```json
    {
      "updated": [
        {
          "id": "sample-uuid",
          "type": "sample",
          "version": 5,  // Current version from local record
          "updatedAt": "2026-02-17T11:00:00Z",
          "data": {
            "lab_status": "complete"
          }
        }
      ]
    }
    ```

**Notes:**
- Never transition back from `complete` to `in_progress` without explicit user action
- If cloud changes `lab_status` while Desktop has pending changes, handle via normal conflict resolution (409 → diff UI → resolve)

---

## Implementation Checklist

### Phase L2 Tasks

#### 1. Tenant Context Integration
- [ ] On login/startup, call `GET /api/v1/tenant/hierarchy`
- [ ] Store organization, farms, and projects in local cache (IndexedDB/SQLite table)
- [ ] Implement cache refresh logic (periodic or on-demand)
- [ ] Add error handling for tenant context fetch failures (fallback to empty/offline mode)
- [ ] Build tenant context service/module to expose cached data to UI components

#### 2. Lab Queue View UI
- [ ] Create Lab Queue screen/view component
- [ ] Fetch samples via existing `/sync/delta` with `since` param
- [ ] Filter samples where `processing_lab_id` is set or operator's labs match
- [ ] Implement filter controls: Lab Status, Client, Farm, Project, Sample Status
- [ ] Implement grouping options: By Client (default), By Farm, By Project, By Lab Status
- [ ] Display queue table with columns: Sample Name, Client, Farm/Project, Status, Lab Status, Last Updated, Actions
- [ ] Add "Claim" button per sample (disabled if already claimed by different lab)
- [ ] Add "Open" button to view sample details
- [ ] Show empty states when no samples match filters

#### 3. Sample Context Header Component
- [ ] Build reusable header component showing: Lab Name, Sample Name, Client, Farm→Project, Status Pills
- [ ] Display on sample detail view
- [ ] Display during capture/microscopy sessions
- [ ] Auto-update when sample metadata changes

#### 4. Claim Sample Flow
- [ ] Implement handler for "Claim" button click
- [ ] Call `POST /api/v1/sync/claim-sample` with `sampleId`, optional `labId`, optional `desktopSessionId`
- [ ] On success (200):
  - Update local sample record with returned lab fields and `version`
  - Refresh queue view
  - Open sample detail view
- [ ] On error (401/403/404/409):
  - Show appropriate error message
  - Log error with structured data (sample ID, status code, message)

#### 5. Link Sample via Code Flow
- [ ] Add "Link Sample" menu item or toolbar button
- [ ] Create "Link Sample" dialog with code input field
- [ ] Call `POST /api/v1/sync/link-sample` with `linkCode` and optional `desktopSessionId`
- [ ] On success (200):
  - Store returned sample locally with lab fields and `version`
  - Close dialog
  - Open sample detail view
- [ ] On error (401/404/409):
  - Show error message in dialog
  - Allow retry or cancel

#### 6. Lab Status Transitions
- [ ] Add "Mark Lab Work Complete" button on sample detail view (visible when `lab_status = 'in_progress'`)
- [ ] On click:
  - Update local sample: `lab_status = 'complete'`
  - Enqueue outbox item for sync via `POST /sync/changes`
  - Update UI immediately (optimistic update)
- [ ] Handle conflict (409) if cloud changed `lab_status` concurrently:
  - Show diff UI
  - Let operator resolve: keep local, accept server, or merge

#### 7. Local Data Partitioning
- [ ] Ensure local DB queries filter by `organization_id`, `farm_id`, `project_id` from tenant context
- [ ] Prevent cross-tenant data leakage in UI and sync payloads
- [ ] Add tenant metadata to outbox items

#### 8. Testing & Validation
- [ ] Unit test tenant context caching logic
- [ ] UI test queue filtering and grouping
- [ ] Integration test claim flow: call backend, verify local update
- [ ] Integration test link code flow: enter code, verify sample fetched and linked
- [ ] Conflict test: concurrent lab_status changes → 409 → resolve
- [ ] Multi-client test: verify operator sees samples from multiple clients correctly grouped
- [ ] Performance test: queue with 100+ samples loads within 2 seconds

---

## API Reference Summary

| Endpoint | Method | Purpose | Request Body | Success Response |
|----------|--------|---------|--------------|------------------|
| `/api/v1/tenant/hierarchy` | GET | Get org/farms/projects | N/A | `{ data: { organization, farms[], projects[] }, counts }` |
| `/api/v1/sync/claim-sample` | POST | Claim sample for lab | `{ sampleId, labId?, desktopSessionId? }` | `{ claimed: true, sample }` |
| `/api/v1/sync/link-sample` | POST | Link via code | `{ linkCode, desktopSessionId? }` | `{ linked: true, sampleId, sample }` |
| `/api/v1/sync/changes` | POST | Update lab_status | `{ updated: [{ id, type, version, data: { lab_status } }] }` | `{ accepted: { updated: [...] } }` |

**Auth:** All endpoints require `Authorization: Bearer <jwt>` with `sync` scope.

**Error Codes:**
- `401 UNAUTHORIZED` - Invalid or expired token
- `403 FORBIDDEN` - User not authorized (e.g., not a lab operator)
- `404 NOT_FOUND` - Sample or code not found
- `409 CONFLICT` - Already claimed, already linked, or version conflict
- `422 INVALID_REQUEST` - Malformed request body or params
- `500 SERVER_ERROR` - Backend failure; retry with exponential backoff

---

## Data Model Updates

### Local Sample Schema (Desktop DB)

Add/ensure these fields in your local samples table:

```typescript
interface Sample {
  // ... existing sample fields ...
  
  // Tenant context (from /tenant/hierarchy)
  organization_id: string;    // UUID
  farm_id?: string;           // UUID, optional
  project_id?: string;        // UUID, optional
  
  // Lab processing fields (from sync/delta or claim/link responses)
  processing_lab_id?: string; // UUID of lab processing this sample
  lab_status?: 'pending' | 'in_progress' | 'complete';
  lab_received_at?: string;   // ISO8601, when lab first received
  desktop_session_id?: string; // Correlation ID for this session
  
  // Sync metadata
  version: number;            // Optimistic concurrency control
  updatedAt: string;          // ISO8601, last update timestamp
  is_deleted: boolean;        // Soft delete flag
  deleted_at?: string;        // ISO8601, deletion timestamp
}
```

### Local Tenant Context Cache

Create a new table/store for tenant context:

```typescript
interface TenantOrganization {
  id: string;                 // User ID
  name: string;               // Display name
  type: 'personal' | 'business';
  created_at: string;
  metadata?: {
    email?: string;
    role?: string;
  };
  cached_at: string;          // When this was fetched
}

interface TenantFarm {
  id: string;
  organization_id: string;
  name: string;
  description?: string;
  location?: string;
  created_at: string;
  updated_at: string;
}

interface TenantProject {
  id: string;
  organization_id: string;
  farm_id?: string;
  name: string;
  type?: string;
  location?: string;
  description?: string;
  created_at: string;
  updated_at: string;
}
```

---

## UI/UX Guidelines

### Lab Queue Design Principles
- **Clarity:** Always show which client/farm a sample belongs to
- **Safety:** Disable "Claim" if sample already claimed by different lab
- **Responsiveness:** Queue should load within 2 seconds even with 100+ samples
- **Grouping:** Default to group by client for multi-client labs
- **Filters:** Persist filter preferences across sessions

### Sample Context Header Design
- **Always visible:** Header should stick to top when scrolling detail views
- **Concise:** Single line if possible; wrap to 2 lines max
- **Status pills:** Use consistent colors/icons matching cloud UI:
  - Sample Status: `planned` (gray), `collected` (blue), `validated` (green), `synced` (purple), `archived` (dark gray)
  - Lab Status: `pending` (yellow), `in_progress` (orange), `complete` (green)

### Error Messaging
- **401/403:** "Authentication error. Please log in again."
- **404 (claim):** "Sample not found. It may have been deleted."
- **404 (link):** "Invalid or expired link code. Please check with the client."
- **409 (claim):** "This sample is already being processed by [Lab Name]."
- **409 (link):** "This sample is already linked to a Desktop session."
- **409 (conflict):** "This sample was updated elsewhere. Review changes and choose which version to keep."
- **500:** "Server error. Retrying automatically..."

---

## Testing Scenarios for Phase L2

### Scenario 1: Operator Claims Sample from Queue
1. Desktop operator logs in
2. Desktop fetches `/tenant/hierarchy`, caches org/farms/projects
3. Desktop fetches `/sync/delta`, displays lab queue
4. Operator clicks "Claim" on sample S1
5. Desktop calls `POST /sync/claim-sample` with S1's ID
6. Backend responds `200 { claimed: true, sample: {...} }`
7. Desktop updates local S1 with `lab_status = 'in_progress'`, new `version`
8. Queue refreshes, S1 moves to "In Progress" group
9. Desktop opens S1 detail view with context header

**Expected:**
- S1 shows `lab_status: in_progress` in queue
- Context header displays: Sample name, Client name, Farm→Project, Status pills
- No cross-client data leakage

### Scenario 2: Operator Links Sample via Code
1. Cloud user generates link code "SOIL2026" for sample S2
2. Desktop operator clicks "Link Sample" button
3. Dialog opens: "Enter Link Code: [______] [Link]"
4. Operator types "SOIL2026", clicks Link
5. Desktop calls `POST /sync/link-sample` with code
6. Backend responds `200 { linked: true, sampleId: S2, sample: {...} }`
7. Desktop stores S2 locally, sets `lab_status = 'in_progress'`, `desktop_session_id`
8. Dialog closes, S2 detail view opens

**Expected:**
- S2 appears in local DB with correct lab fields
- S2 shows in "In Progress" queue section
- Context header populated correctly

### Scenario 3: Operator Marks Lab Work Complete
1. Desktop has sample S3 with `lab_status = 'in_progress'`
2. Operator finishes microscopy, clicks "Mark Lab Work Complete"
3. Desktop updates local S3: `lab_status = 'complete'`
4. Desktop enqueues outbox item: `updated: [{ id: S3, type: 'sample', version: 7, data: { lab_status: 'complete' } }]`
5. Outbox processor syncs via `POST /sync/changes`
6. Backend responds `200 { accepted: { updated: [S3] } }`
7. Desktop marks outbox item as synced
8. Queue moves S3 to "Complete" section

**Expected:**
- S3 shows `lab_status: complete` locally and in cloud
- No conflicts if no concurrent changes

### Scenario 4: Concurrent Lab Status Edit (Conflict)
1. Desktop operator starts working on S4 (`version: 10`)
2. Cloud user concurrently updates S4 (bumps to `version: 11`)
3. Desktop operator marks S4 complete locally
4. Desktop syncs `POST /sync/changes` with `version: 10`
5. Backend detects stale write, responds `409 { conflicts: [{ id: S4, clientVersion: 10, serverVersion: 11, ...}] }`
6. Desktop conflict handler:
   - Fetches fresh S4 via `/sync/delta`
   - Shows diff UI: "Local: lab_status=complete | Server: lab_status=in_progress, updated_at=newer"
   - Operator chooses "Keep Local" or "Accept Server" or "Merge"
7. Desktop retries with updated `version: 11`
8. Backend accepts, responds `200`

**Expected:**
- Operator sees clear diff and can resolve safely
- After resolution, sync succeeds

### Scenario 5: Multi-Client Queue Filtering
1. Lab operator works with 3 clients: A, B, C
2. Desktop fetches samples, queue shows 15 samples total:
   - 5 from Client A (2 pending, 3 in_progress)
   - 7 from Client B (all pending)
   - 3 from Client C (1 in_progress, 2 complete)
3. Operator filters: Lab Status = "Pending"
4. Queue shows 9 samples (A:2, B:7)
5. Operator filters: Client = "Client A"
6. Queue shows 5 samples from A only
7. Operator groups: By Farm
8. Queue regroups samples by farm_id from tenant context

**Expected:**
- Filters work correctly
- No cross-client data visible inappropriately
- Grouping uses cached tenant context names

---

## Timeline & Effort Estimate

**Total Effort:** ~10-15 dev days (2-3 weeks at 1 FTE)

| Task | Effort | Dependencies |
|------|--------|--------------|
| Tenant Context Integration | 2 days | Phase L1 complete |
| Lab Queue View UI | 3 days | Tenant context |
| Sample Context Header | 1 day | Tenant context |
| Claim Sample Flow | 2 days | Queue UI |
| Link Sample Flow | 1.5 days | Queue UI |
| Lab Status Transitions | 1 day | Core sync |
| Local Data Partitioning | 1 day | Tenant context |
| Testing & Validation | 3 days | All above |
| **Total** | **14.5 days** | |

**Milestones:**
- **Week 1:** Tenant context integration + Queue UI skeleton
- **Week 2:** Claim/link flows + Status transitions
- **Week 3:** Testing, polish, E2E validation

---

## Support & Questions

For any questions or clarifications during implementation:

1. **API Contracts:** Refer to [SAMPLES_DESKTOP_ALIGNMENT_REPORT.md](SAMPLES_DESKTOP_ALIGNMENT_REPORT.md) section "Canonical Cloud API Contracts"
2. **Phase L1 Context:** Core sync protocol details in same alignment report
3. **Backend Team:** Reach out if endpoints behave unexpectedly or need schema clarifications
4. **E2E Validation:** Use checklist in alignment report to validate after implementation

---

## What's Next: Phase L3 Preview

After Phase L2 is complete and validated, Phase L3 will add:

- **Slides & Frames:** Desktop creates slides/frames with `source = 'desktop'`
- **Lab-Specific Media Pipeline:** Use `/sync/presign` + `/sync/confirm-upload` for microscope imagery
- **Source-Aware UX:** Display desktop/cloud badges on slides/frames consistently with cloud UI
- **Full Microscopy Workflow:** Capture → Upload → Associate with sample → Sync to cloud

Phase L2 lays the foundation by establishing tenant context, queue management, and lab status tracking. Phase L3 builds on this to complete the microscopy data capture loop.

---

**End of Phase L2 Implementation Guide**
