# DeepSoilAI — Samples Alignment Report for Desktop Team

## Executive Summary
- We aim to make "Samples" a first-class, offline-capable workflow in the Desktop app: create, collect, validate, sync, analyze, and archive, with media capture and robust audit trails.
- This report lays out the data model, UX flows, sync/permissions, performance, accessibility, and delivery milestones, aligned with the Desktop deliverables.
- Objective: Ship an MVP that technicians can rely on in the field and that analysts can trust for consistent, high-quality data.

## Goals
- Consistent sample schema across Desktop ↔ Backend ↔ Mobile.
- Offline-first collection with reliable conflict resolution.
- Fast batch import/export; scalable to 10k+ samples per project.
- Clear validation, QC flags, and audit history.
- Media capture (photos/video/audio) with metadata and efficient upload.

## References
- Data contracts: [cloud-deliverables-from-desktop-team/data-contracts.json](cloud-deliverables-from-desktop-team/data-contracts.json)
- Sample dataset (example): [cloud-deliverables-from-desktop-team/sample-dataset.json](cloud-deliverables-from-desktop-team/sample-dataset.json)
- Accessibility: [cloud-deliverables-from-desktop-team/accessibility.md](cloud-deliverables-from-desktop-team/accessibility.md)
- Auth: [cloud-deliverables-from-desktop-team/auth.md](cloud-deliverables-from-desktop-team/auth.md)
- Components: [cloud-deliverables-from-desktop-team/components.md](cloud-deliverables-from-desktop-team/components.md)
- Layouts: [cloud-deliverables-from-desktop-team/layouts.md](cloud-deliverables-from-desktop-team/layouts.md)
- Media handling: [cloud-deliverables-from-desktop-team/media.md](cloud-deliverables-from-desktop-team/media.md)
- Performance expectations: [cloud-deliverables-from-desktop-team/performance.md](cloud-deliverables-from-desktop-team/performance.md)
- Sync: [cloud-deliverables-from-desktop-team/sync.md](cloud-deliverables-from-desktop-team/sync.md)
- Design tokens: [cloud-deliverables-from-desktop-team/tokens.json](cloud-deliverables-from-desktop-team/tokens.json)
- Monitor feed: [cloud-deliverables-from-desktop-team/monitor-feed.json](cloud-deliverables-from-desktop-team/monitor-feed.json)

## Data Model (Samples)
- Identity: `sample_id` (UUID), `organization_id`, `project_id`, `farm_id`, `field_id` (optional), `plot_id` (optional), `site_id` (optional), `device_id` (optional)
- Location: `latitude`, `longitude`, `elevation` (optional), `depth_start_cm`, `depth_end_cm`
- Time & Actor: `collection_datetime` (ISO8601), `operator_id`, `team_id`
- Classification: `sample_type` (e.g., core, grab), `material` (soil, water), `tags` (array)
- Measurements (extensible): `moisture_pct`, `bulk_density_g_cm3`, `compaction_index`, `organic_matter_pct`, `ph`, `custom_fields` (KV map)
- QC & Validation: `status` (draft|collected|validated|synced|archived), `qc_flags` (array), `validation_notes`
- Media: `attachments` (array of `{id, type, uri, size_bytes, checksum, exif}`)
- Audit: `created_at`, `updated_at`, `version`, `history` (event log)
- Relationships: `linked_readings` (IDs to sensor/monitor feed), `parent_sample_id` (optional), `derived_sample_ids` (optional)
- Tenant Hierarchy: `organization_id` → `farm_id` → `field_id` → `plot_id` → `sample_id`

## Lifecycle & UX Flows
- Create: New sample from template or blank; auto-assign `sample_id`.
- Collect: Guided form with validation; quick media capture inline.
- Validate: Required fields check; highlight QC flags; resolve before sync.
- Sync: Background enqueue, retry with exponential backoff; progress indicator; idempotent operations.
- Analyze: Filter/search, batch operations, export (CSV/JSON), link to monitors.
- Archive: Protect from edits; allow restore with audit entry.

## Offline & Sync
- Local store: IndexedDB/SQLite with write-ahead log for reliability.
- Conflict policy: Last-write-wins on non-critical fields; merge strategy for arrays/maps; explicit prompts for hard conflicts with diff view.
- Delta sync: Upload minimal changes (versioned patches) to reduce bandwidth.
- Queueing: Per-project outbound queue; retry (1s → 5s → 30s → 5m), cap at 10m.
- Telemetry: Sync successes/failures, queue length, average time-to-sync.

## Permissions & Roles
- Roles: Viewer, Technician, Analyst, Admin (from RBAC in backend).
- Matrix:
  - Viewer: read-only samples, export
  - Technician: create/collect/edit own, upload media
  - Analyst: validate, batch edit, tag, link monitors
  - Admin: delete/archive, schema changes, permission management
- Session: Respect SSO + token refresh per [cloud-deliverables-from-desktop-team/auth.md](cloud-deliverables-from-desktop-team/auth.md).

### Lab Roles (Cloud & Desktop)
- **Lab Owner (cloud)**
  - Any cloud user can create a lab; they become the `owner_user_id` for that lab.
  - Can manage invite codes, add/remove lab operators, and deactivate the lab.
- **Lab Operator / Lab Admin (cloud + desktop)**
  - Users added to a lab via `lab_operators` with role `admin` or `operator`.
  - These are the people who operate microscopes / the Desktop app on behalf of the lab.
  - A lab operator is *in addition* to their normal RBAC role (Technician/Analyst/Admin), not a replacement.
- **Connected Client (cloud)**
  - Regular cloud users who connect their account to a lab via invite code (`lab_connections`).
  - Control visibility of their samples to the lab via `sample_visibility` (e.g., `all` vs `explicit_only`).

> Desktop app assumption: the Desktop app always runs as a *lab operator* user. It never impersonates connected clients; instead, it sees their samples through the lab connection model.

---

**🎯 TL;DR FOR DESKTOP TEAM:**

Labs, invite codes, and connections are **cloud-only** concepts. Desktop doesn't manage them.

**What Desktop Does:**
1. Sign in with `supabase.auth.signInWithPassword()` (same email/password as cloud)
2. Fetch samples via `GET /api/v1/sync/delta` (backend automatically filters by lab ownership)
3. Process samples (capture images, update `lab_status`)
4. Sync changes via `POST /api/v1/sync/changes`
5. Send heartbeat via `POST /api/labs/:labId/heartbeat` every 60s

**What Desktop Does NOT Do:**
- ❌ Create labs
- ❌ Generate or enter invite codes
- ❌ Manage lab connections
- ❌ Call `/api/labs/connect` (that's for cloud web UI only)

**Multi-client labs work automatically:** When you sign in as a lab owner, `/sync/delta` returns samples from all farmers connected to your lab. You don't need special logic to handle multiple clients — the backend does the filtering.

**See "Desktop's Role in the Lab Ecosystem" section below for full visual explanation.**

---

### Subscription Tiers & Lab Patterns

| Tier | Labs | Samples | Multi-Client | Price |
|------|------|---------|--------------|-------|
| **Free** | 1 (home-lab, self-only) | 3 lifetime | No | $0 |
| **Beginner** | 1 (home-lab, self-only) | Unlimited | No | $5/mo |
| **GroPro** | Unlimited | Unlimited | Yes | $15/mo |

We support three subscription patterns for labs:

- **Free (Try-Before-You-Buy)**
  - Same lab structure as Beginner — one personal lab, self-only connections.
  - Limited to **3 total soil samples** to experience the full cloud → Desktop → results flow.
  - Upgrade trigger: "You've used 3/3 free samples. Upgrade to Beginner ($5/mo) for unlimited samples."
  - Goal: let users hit the "aha moment" (sample flows to Desktop, gets processed, results come back) before asking for payment.

- **Beginner (Self‑Lab Farmer)**
  - Intended for a single farm or small operation using its **own** microscope.
  - Typical shape:
    - One organization / farm.
    - One lab owned by that same user/org ("My Farm Lab").
    - The primary user is usually **Lab Owner + Lab Operator + Connected Client** all at once.
  - Behavioral expectations:
    - Lab services only that organization’s samples.
    - `lab_connections` are effectively "self‑connections" (owner and teammates).
    - `sample_visibility` usually `all`, so the lab can see all samples from that farm.

- **GroPro (Multi‑Client Lab)**
  - Intended for commercial or shared labs that serve **multiple independent client organizations/farms**.
  - Typical shape:
    - A dedicated "lab org" on GroPro (may also have its own farms/projects).
    - One or more labs under that org (e.g., by location or instrument).
    - Multiple **Lab Operators** (technicians) via `lab_operators` for each lab.
    - Many external **Connected Clients** across different organizations via `lab_connections`.
  - Behavioral expectations:
    - Each client controls whether the lab sees **all** of their samples or only ones they explicitly send (`sample_visibility = 'all' | 'explicit'`).
    - Lab queues in cloud + Desktop group/filter samples by client org/farm and lab processing state.

#### Role Overlap Rules

- A single user account **can** simultaneously be:
  - Lab Owner (`labs.owner_user_id`),
  - Lab Operator (`lab_operators` row), and
  - Connected Client (`lab_connections` row) for the **same** lab.
- This is the **expected** configuration for Beginner "self‑lab" users.
- For GroPro labs, operators are typically distinct staff accounts, but the founder/owner may still also be a connected client to their own lab (for their own farm projects).

Plans constrain **how many labs and clients** a user/org can have, not the underlying role model:

- Beginner – usually: one lab, servicing only the owner’s organization.
- GroPro – multiple labs, each able to service many client orgs via `lab_connections`.

## Cloud Alignment: Multi-Farm Tenancy
- Hierarchy & Scoping: Support organizations with multiple farms, fields, and plots. Every sample carries `organization_id`, `farm_id`, optional `field_id`/`plot_id`, and `project_id`.
- Desktop Context Switching: Visible active context selector (Org → Farm → Project) in the app chrome; operations (create, list, export) default to the active context.
- Local Store Partitioning: Separate local databases/partitions per `organization_id`+`farm_id` to ensure clear data isolation and faster queries; enable optional cross-farm aggregated views.
- Sync Queues: Maintain one outbound queue per `organization_id`+`farm_id`+`project_id` with concurrency caps to avoid starving any single farm; respect server rate limits.
- Data Isolation & Security: Enforce tenant isolation in UI and storage; encrypt local data at rest where supported; redact PII in logs and exports.
- Global Search (Optional): Provide a cross-farm search with clear labeling of farm context in results; default filters to the active farm.
- Batch Import/Export: Allow CSV/JSON import/export scoped by farm/project; include manifest with `organization_id`/`farm_id` for cloud ingestion.
- Monitor Linking: Link samples to monitor feeds per farm; prevent cross-tenant leakage.
- Error Handling: Warn on ambiguous context (e.g., trying to edit a sample from a different farm than the active one); offer safe context switch.
- Telemetry: Emit per-farm metrics (queue length, sync latency, throughput) and per-project success/failure counts.

## Cloud-First Sample Creation & Alignment
- Source of Truth: The cloud app is authoritative for sample identity and lifecycle. Desktop and mobile push deltas to align with the cloud record.
- Creation Flow (Planned → Collected):
  1) Cloud creates a sample “shell” with minimal required metadata: `sample_id` (UUID), `organization_id`, `farm_id`, `project_id`, optional `field_id`/`plot_id`, `assigned_operator_id` (optional), `intended_collection_window`, `status=planned`.
  2) Desktop fetches assigned/planned samples for the active context; operators collect measurements/media offline.
  3) Desktop pushes changes (PATCH) to the cloud using optimistic concurrency (`version`/ETag) and idempotency keys; cloud merges updates and transitions `status=collected|validated`.
- Identifiers & Idempotency:
  - `sample_id`: Globally unique and assigned by cloud at creation.
  - `idempotency_key`: Required per write operation from Desktop to ensure safe retries.
  - `source`: `desktop|mobile|cloud` for provenance; stored in audit events.
  - `version`: Monotonic counter on the cloud record, returned with each read; clients send `If-Match` or `version` on PATCH.
- Payloads & Merge Policy:
  - Measurements/media sent as partial updates (PATCH). Non-critical scalar fields use last-write-wins with version checks; arrays/maps merge by key where possible.
  - Attachments uploaded via chunked endpoints with server-side checksum verification; attachment metadata referenced in the sample record.
- Offline Fallback (No Pre-Created Shell):
  - Desktop may create a local sample with `local_temp_id` when offline. On first sync, it sends a `reconciliation_hint` (e.g., external_ref, timestamp, operator) allowing cloud to either link to an existing planned sample or create a new one.
  - Once the cloud record exists, Desktop remaps `local_temp_id` → `sample_id` and continues normal PATCH flow.
- Lifecycle States (Cloud):
  - `planned` → `in_progress` (desktop opened) → `collected` → `validated` → `synced` → `archived`.
  - Transitions recorded in `history` with actor, timestamp, and diff summary.
- Minimal API Surface (Indicative):
  - POST /samples (cloud creation of planned shells)
  - GET /samples?context=org:farm:project&status=planned|in_progress|collected
  - PATCH /samples/{sample_id} (measurements, metadata; requires `version` and `idempotency_key`)
  - POST /samples/{sample_id}/attachments (chunked upload with checksum)
  - POST /samples/batch (batched PATCH for throughput, respects per-farm queues)
  - GET /samples/changes?since=cursor (delta feed for rehydration/consistency)
  
## Desktop ↔ Cloud Alignment Invariants
- Single Identity: Exactly one cloud record per `sample_id` across all clients.
- Concurrency Safety: Clients must include `version`/ETag; cloud rejects stale writes with a clear conflict payload to drive Desktop’s diff UI.
- Idempotent Writes: Repeating the same `idempotency_key` results in the same server effect.
- Media Integrity: Attachments are content-addressed (checksum) and deduplicated.
- Tenant Safety: All operations scoped by `organization_id` and `farm_id`; cross-tenant writes are rejected.

## Canonical Cloud API Contracts (Desktop)

This section pins down the **actual backend endpoints** the Desktop app should use today, matching the current implementation in the backend service.

### Auth, Scopes & Base Path
- Base path: all endpoints are under `/api/v1`.
- Auth: `Authorization: Bearer <jwt>` (Supabase user token, verified via Supabase JWKs) **or** API key with `sync` scope.
  - The `sync` router applies `requireAuth` (accepts either API key or JWT) and `enforceScopes(['sync'])`.
  - When using JWTs (Desktop default), `enforceScopes` is a no-op; when using API keys, the key must include the `sync` scope.
- Tenancy: tenant is derived from the authenticated user/org; the Desktop app must still route requests per-tenant locally as described earlier.

### Desktop Auth Quickstart

- **Sign-in method**: Desktop calls `supabase.auth.signInWithPassword({ email, password })` using **the same credentials** as the cloud web app. No pairing ceremony, no QR codes, no separate API keys.
- **Token source**: Supabase user JWT returned by `signInWithPassword()`.
- **Token refresh**: Use `supabase.auth.onAuthStateChange()` to auto-refresh tokens.
- **Headers for sync calls**:
  - `Authorization: Bearer <supabase_jwt>`
  - `Content-Type: application/json`
- **Endpoints that require this auth**:
  - `GET /api/v1/sync/delta`
  - `POST /api/v1/sync/delta`
  - `POST /api/v1/sync/changes`
  - `POST /api/v1/sync/claim-sample` (lab operators only)
  - `GET /api/labs/:labId/health` (connection health diagnostics)
  - `POST /api/labs/:labId/heartbeat` (desktop heartbeat, called every ~60s)
- **Failure modes**:
  - `401 TOKEN_MISSING` – Desktop did not send a Bearer token or API key.
  - `401 TOKEN_EXPIRED` / `403 INVALID_TOKEN` – Supabase JWT is invalid or expired; prompt user to sign in again.
  - `403 INSFFICIENT_SCOPES` – only applicable for API keys that do not include the `sync` scope.
- **Expected environment** (cloud):
  - `SUPABASE_URL` configured so JWK verification can fetch `auth/v1/jwks`.
  - Optional `SUPABASE_JWT_AUD` when using a non-default audience (defaults to `authenticated`).

### Desktop Heartbeat & Health Monitoring

Desktop should start a heartbeat loop immediately after sign-in:

```ts
// Desktop pseudocode
const HEARTBEAT_INTERVAL = 60_000; // 60 seconds
let heartbeatTimer: NodeJS.Timer;

async function startHeartbeat(labId: string, jwt: string) {
  heartbeatTimer = setInterval(async () => {
    await fetch(`${API_BASE}/api/labs/${labId}/heartbeat`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${jwt}` },
    });
  }, HEARTBEAT_INTERVAL);
}
```

The cloud UI's **ConnectionHealthPanel** reads heartbeat timestamps to show:
- **Green** — heartbeat within the last 2 minutes (Desktop is online).
- **Yellow** — heartbeat between 2–10 minutes ago (Desktop may be idle/sleeping).
- **Red** — heartbeat older than 10 minutes (Desktop is offline or disconnected).
- **Gray** — no heartbeat ever recorded (Desktop has never connected).

### Desktop's Role in the Lab Ecosystem — IMPORTANT CLARIFICATION

**Question from Desktop Team:** "Based on `POST /api/labs/connect`, the flow seems to be: Lab generates an invite code, then gives it to a client/farmer who enters it to connect. Which direction is it??"

**Answer:** Labs, lab connections, and invite codes are **100% cloud-to-cloud** operations. Desktop **never** handles invite codes. Here's the complete picture:

#### Lab Connection Flow (Cloud Only)
1. **Lab Owner (Cloud User A)** creates a lab in the cloud web app at [/settings/labs](frontendv4/src/app/settings/labs/page.tsx)
2. Lab is created with a 6-character `invite_code` (e.g., `ABC123`)
3. **Lab Owner** shares that code with **Farmer (Cloud User B)** via email, text, etc.
4. **Farmer** signs into the cloud web app, goes to Settings → Labs, enters `ABC123` in the "Connect to Another Lab" section
5. Backend `POST /api/labs/connect` creates a `lab_connections` row: `{ lab_id, user_id: farmer_id, status: 'active', sample_visibility: 'all' }`
6. **Now:** When Farmer creates samples in the cloud, the lab can see them (if `sample_visibility = 'all'`) or Farmer can explicitly share them

#### Desktop's Role (Zero Lab Management)
Desktop **does not**:
- ❌ Generate invite codes
- ❌ Enter invite codes
- ❌ Create labs
- ❌ Manage lab connections
- ❌ Handle any `/api/labs/*` endpoints except health/heartbeat

Desktop **does**:
- ✅ Sign in as the lab owner/operator using `signInWithPassword()` (same credentials as cloud)
- ✅ Automatically see all samples from farmers connected to that lab (via `lab_connections`)
- ✅ Call `/api/v1/sync/delta` to fetch samples with `processing_lab_id` matching the operator's lab(s)
- ✅ Send heartbeats to `/api/labs/:labId/heartbeat` to show "Desktop is online" status in cloud UI
- ✅ Process samples (capture microscope images, update `lab_status`)

#### Example Scenario
**Cloud (before Desktop):**
- Alice owns "Alice's Microscopy Lab" (lab_id = `lab-123`, invite_code = `XYZ789`)
- Bob (a farmer) connects to Alice's lab using code `XYZ789` via cloud web app
- Bob creates soil sample `sample-456` in the cloud
- Because Bob is connected with `sample_visibility = 'all'`, the backend knows `lab-123` can access `sample-456`

**Desktop (Alice's computer):**
- Alice opens Desktop app, signs in with her email/password (same as cloud)
- Desktop fetches samples via `GET /api/v1/sync/delta`
- Backend sees Alice owns `lab-123`, returns all samples from farmers connected to `lab-123` (including Bob's `sample-456`)
- Alice processes the sample in Desktop, captures microscope images
- Desktop syncs changes via `POST /api/v1/sync/changes`
- Bob sees the microscope images in the cloud web app

**ZERO invite codes touched by Desktop.** All lab setup happens in the cloud web app. Desktop is just a specialized viewer/editor for the lab owner.

#### Summary for Desktop Team
- **You are building a microscope control app, not a lab management app.**
- **Authentication:** `supabase.auth.signInWithPassword()` — done.
- **Data access:** Automatic via the authenticated user's lab ownership/operator status.
- **No invite code logic needed in Desktop.**
- **Your sync endpoints already handle multi-client data** via the existing `requireAuth` + tenant scoping.

The confusion likely arose because you saw `POST /api/labs/connect` in the backend code and thought Desktop needed to call it. **It doesn't.** That endpoint is called by the **cloud web frontend** when a farmer clicks "Connect" after entering an invite code.

#### Visual Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                      CLOUD WEB APP ONLY                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. Lab Owner Alice                                             │
│     └─→ Creates "Alice's Lab" in cloud                          │
│         └─→ Backend generates invite_code = "XYZ789"            │
│                                                                 │
│  2. Lab Owner Alice                                             │
│     └─→ Shares "XYZ789" with Farmer Bob (SMS, email, etc.)     │
│                                                                 │
│  3. Farmer Bob                                                  │
│     └─→ Enters "XYZ789" in cloud UI                             │
│         └─→ Frontend calls POST /api/labs/connect               │
│             └─→ Backend creates lab_connections row             │
│                                                                 │
│  4. Farmer Bob                                                  │
│     └─→ Creates sample-456 in cloud                             │
│         └─→ Backend sees Bob connected to Alice's Lab           │
│             └─→ Sample is visible to Alice's Lab                │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      DESKTOP APP (Alice)                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. Desktop on Alice's computer                                 │
│     └─→ Alice signs in: supabase.auth.signInWithPassword()     │
│         Email: alice@example.com                                │
│         Password: (same as cloud)                               │
│                                                                 │
│  2. Desktop fetches data                                        │
│     └─→ GET /api/v1/sync/delta                                  │
│         Authorization: Bearer <alice_jwt>                       │
│         └─→ Backend sees Alice owns lab-123                     │
│             └─→ Returns Bob's sample-456 (+ others)             │
│                                                                 │
│  3. Alice processes sample-456                                  │
│     └─→ Captures microscope images → creates slides/frames     │
│         └─→ Desktop syncs: POST /api/v1/sync/changes            │
│             └─→ Backend stores slides with source='desktop'     │
│                                                                 │
│  4. Desktop sends heartbeat every 60s                           │
│     └─→ POST /api/labs/lab-123/heartbeat                        │
│         └─→ Updates last_desktop_heartbeat_at                   │
│             └─→ Cloud UI shows green "Desktop Online"           │
│                                                                 │
│  ❌ NO INVITE CODE LOGIC IN DESKTOP                             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                   BACK IN CLOUD WEB APP                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  5. Farmer Bob                                                  │
│     └─→ Views sample-456 in cloud                               │
│         └─→ Sees microscope images from Alice's Desktop         │
│         └─→ Sees lab_status = "complete"                        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Key Takeaway:** Desktop never touches invite codes. It's a **data consumer/producer** that authenticates as the lab owner and syncs via the standard `/api/v1/sync/*` endpoints. All lab relationship management happens in the cloud web app.

#### Endpoint Ownership Quick Reference

| Endpoint | Called By | Purpose |
|----------|-----------|---------|
| `POST /api/labs` | ☁️ Cloud Web | Lab owner creates a new lab |
| `POST /api/labs/connect` | ☁️ Cloud Web | Farmer connects to a lab using invite code |
| `POST /api/labs/:id/disconnect` | ☁️ Cloud Web | Farmer disconnects from a lab |
| `POST /api/labs/:id/regenerate-code` | ☁️ Cloud Web | Lab owner regenerates invite code |
| `GET /api/labs/:id/health` | ☁️ Cloud Web | Cloud UI checks Desktop connection status |
| `POST /api/labs/:id/heartbeat` | 🖥️ Desktop | Desktop pings every 60s to show "online" |
| `GET /api/v1/sync/delta` | 🖥️ Desktop | Desktop fetches samples/slides/frames |
| `POST /api/v1/sync/changes` | 🖥️ Desktop | Desktop pushes local changes |
| `POST /api/v1/sync/claim-sample` | 🖥️ Desktop | Lab operator claims a sample (Phase L2) |
| `POST /api/v1/sync/presign` | 🖥️ Desktop | Desktop gets signed URL for media upload (Phase L3) |
| `supabase.auth.signInWithPassword()` | 🖥️ Desktop | Desktop authenticates (Supabase client SDK) |

**Cloud endpoints** (`/api/labs/*` except heartbeat) → handled by [frontendv4/src/app/settings/labs/](frontendv4/src/app/settings/labs/)  
**Desktop endpoints** (`/api/v1/sync/*` + heartbeat) → handled by your Desktop app

### Read-Side Delta Feed — `GET /api/v1/sync/delta`
- Purpose: Let Desktop **rehydrate** and keep up-to-date samples/slides/frames from the cloud.
- Query params:
  - `since` (required): ISO8601 timestamp; only changes strictly after this time are considered.
  - `cursor` (optional): opaque cursor string for pagination (base64-encoded offset).
  - `limit` (optional): `1–1000`, default `100`.
- Response shape:
  - `since`: echo of the `since` parameter.
  - `cursor`: new opaque cursor for the next page.
  - `hasMore`: boolean, whether more data is available.
  - `limit`: effective limit used.
  - `created`: array of `{ type, id, version, updatedAt, data }` created since `since`.
  - `updated`: array of `{ type, id, version, updatedAt, data }` modified since `since`.
  - `tombstones`: array of `{ id, type, deletedAt }` for soft-deleted rows.
- Entity types:
  - `sample` → `soil_samples`
  - `slide` → `slides`
  - `frame` → `sample_analysis_frames`

### Read-Side Delta Feed (Alt) — `POST /api/v1/sync/delta`
- Purpose: More flexible delta feed, with optional filtering by `types`/`ids`.
- Body:
  - `since`: ISO8601 timestamp (required).
  - `limit` (optional, default `100`): `1–1000`.
  - `pageToken` (optional): numeric offset encoded as string.
  - `types` (optional): subset of `['slides','frames','samples']`.
  - `ids` (optional): array of ids to filter by.
  - `includeData` (optional, default `true`): whether to include full row data.
- Response:
  - `items`: array of `{ type, id, updatedAt, data? }` (non-deleted only).
  - `tombstones`: soft-deleted rows `{ id, type, deletedAt }`.
  - `nextPageToken`: opaque offset string.
  - `meta`: `{ since, limit, types, semantics }` (including sync semantics hints).

> Desktop may use either the GET or POST delta feed; the GET form is closer to the original Desktop spec, while POST allows richer server-side filtering.

### Write-Side Changes — `POST /api/v1/sync/changes`

This is the canonical write-side endpoint that the Desktop outbox should target.

- Path: `POST /api/v1/sync/changes`
- Body (per `ChangesRequestSchema`):
  - `created`: `ChangesEntity[]` (optional, default `[]`).
  - `updated`: `ChangesEntity[]` (optional, default `[]`).
  - `deleted`: `ChangesEntity[]` (optional, default `[]`).
- `ChangesEntity` shape:
  - `id`: string (UUID for existing entities; local ids only for pure client-side items).
  - `type`: `'sample' | 'slide' | 'frame' | 'media'`.
  - `version`: integer, client’s view of the entity version.
  - `updatedAt` (optional): ISO8601 string for client-side update time.
  - `deletedAt` (optional): ISO8601 string for client-side delete time.
  - `data` (optional): flat object payload; currently **not** applied by the stubbed implementation, but included for future evolution.
- Semantics (current implementation):
  - For each `updated` or `deleted` entity, the server fetches `version` from the authoritative table and compares it to the client’s `version`.
    - If `client.version <= server.version`, that item is treated as a **stale write** and recorded in a `conflicts[]` array.
  - If any item conflicts, the endpoint responds with `409 Conflict` and **does not apply any writes**:
    - Body: `{ message: 'STALE_WRITE', conflicts: [{ id, type, clientVersion, serverVersion, message, clientData }] }`.
  - If there are no conflicts:
    - `created`: server attempts `upsert({ id }, { onConflict: 'id' })` into the appropriate table.
    - `updated`: server issues `update({ updated_at: ts })` to bump timestamps/version via DB triggers.
    - `deleted`: server issues `update({ is_deleted: true, deleted_at: ts })`.
- Response on success:
  - `200 OK` with `{ accepted: { created: string[], updated: string[], deleted: string[] }, message: 'OK' }`.
- Entity → table mapping (current):
  - `sample` → `soil_samples`
  - `slide` → `slides`
  - `frame` → `sample_analysis_frames`
  - `media` → `media_assets` (placeholder; may be refined as schema evolves).

> Desktop must treat a `409` from `/sync/changes` as a **hard conflict** and surface a diff UI to the operator, using `clientData` and a fresh read from `/sync/delta` or other read APIs to show the conflicting state.

### Tenant Context & Hierarchy — `/api/v1/tenant/*`

These endpoints provide an abstraction layer for organizational context, mapping the existing database schema (`user` → `gardens` → `facilities`) to a more intuitive org/farm/project model for Desktop consumption.

#### Design Rationale
- The backend database currently uses `user_id`, `gardens` (farms), and `facilities` (projects) tables.
- Desktop and mobile clients conceptually work with `organization` → `farm` → `project` hierarchy.
- These endpoints serve as a **stable API boundary** that won't break when the underlying schema evolves (e.g., if we later add a dedicated `organizations` table).

#### Get Organization — `GET /api/v1/tenant/organization`
- Purpose: Retrieve the organization context for the authenticated user.
- Auth: Requires JWT with `sync` scope.
- Response:
  - `{ success: true, data: <TenantOrganization> }`
  - `TenantOrganization`:
    - `id`: user ID (organization identifier).
    - `name`: user display name or email.
    - `type`: `'personal' | 'business'` (derived from user_metadata).
    - `created_at`: ISO8601 timestamp.
    - `metadata`: `{ email?, role? }`.

#### List Farms — `GET /api/v1/tenant/farms`
- Purpose: Retrieve all farms (gardens) for the authenticated user.
- Auth: Requires JWT with `sync` scope.
- Response:
  - `{ success: true, data: TenantFarm[], count: number }`
  - `TenantFarm`:
    - `id`: farm ID (garden.id).
    - `organization_id`: user ID.
    - `name`: farm name.
    - `description?`: farm description.
    - `location?`: farm location string.
    - `created_at`, `updated_at`: ISO8601 timestamps.

#### Get Farm by ID — `GET /api/v1/tenant/farms/:farmId`
- Purpose: Retrieve details for a specific farm.
- Auth: Requires JWT with `sync` scope.
- URL params: `farmId` (UUID).
- Response on success: `{ success: true, data: <TenantFarm> }`.
- Error: `404 NOT_FOUND` if farm doesn't exist or doesn't belong to user.

#### List Projects for Farm — `GET /api/v1/tenant/farms/:farmId/projects`
- Purpose: Retrieve all projects (facilities) for a specific farm.
- Auth: Requires JWT with `sync` scope.
- URL params: `farmId` (UUID).
- Response:
  - `{ success: true, data: TenantProject[], count: number }`
  - `TenantProject`:
    - `id`: project ID (facility.id).
    - `organization_id`: user ID.
    - `farm_id?`: parent farm ID (facility.garden_id).
    - `name`: project name.
    - `type?`: facility type.
    - `location?`: project location.
    - `description?`: project description.
    - `created_at`, `updated_at`: ISO8601 timestamps.
- Error: `404 NOT_FOUND` if farm doesn't exist or doesn't belong to user.

#### Get Project by ID — `GET /api/v1/tenant/projects/:projectId`
- Purpose: Retrieve details for a specific project.
- Auth: Requires JWT with `sync` scope.
- URL params: `projectId` (UUID).
- Response on success: `{ success: true, data: <TenantProject> }`.
- Error: `404 NOT_FOUND` if project doesn't exist or doesn't belong to user.

#### Get Complete Hierarchy — `GET /api/v1/tenant/hierarchy`
- Purpose: Retrieve the complete organizational hierarchy (organization + all farms + all projects) in a single call.
- Auth: Requires JWT with `sync` scope.
- Response:
  - `{ success: true, data: <TenantHierarchy>, counts: { farms: number, projects: number } }`
  - `TenantHierarchy`:
    - `organization`: `<TenantOrganization>`.
    - `farms`: `TenantFarm[]`.
    - `projects`: `TenantProject[]`.
- Use case: Ideal for initializing Desktop application state or populating tenant context pickers on startup.

> **Desktop Integration**: On startup or login, call `/tenant/hierarchy` to load the organization/farm/project tree, then cache it locally. Use this context to populate UI dropdowns, validate sample assignments, and filter data views.

### Lab & Linking Endpoints

These are specialized endpoints the Desktop app should use when operating **in a lab context**.

#### Claim Sample — `POST /api/v1/sync/claim-sample`
- Purpose: Let a lab operator claim a sample for processing.
- Body:
  - `sampleId` (required): UUID of the sample.
  - `labId` (optional): UUID of the lab; may be inferred from JWT/lab context.
  - `desktopSessionId` (optional): string correlation id for the current microscope session.
- Behavior:
  - Requires an authenticated user who is a lab operator for the given lab.
  - Verifies the sample exists and is **either unclaimed** or already assigned to this lab.
  - Verifies the sample’s owner is connected to this lab.
  - Updates sample fields:
    - `processing_lab_id = labId`
    - `lab_received_at = now()`
    - `lab_status = 'in_progress'`
    - `desktop_session_id` set if provided.
- Success response:
  - `200 OK` with `{ claimed: true, sample }` (updated sample row).
- Error patterns:
  - `401 UNAUTHORIZED` if no user.
  - `400 MISSING_LAB_ID` if lab context not resolvable.
  - `403 NOT_OPERATOR` if user is not an operator for lab.
  - `403 NOT_CONNECTED` if sample owner not connected to lab.
  - `404 NOT_FOUND` if sample missing.
  - `409 ALREADY_CLAIMED` if claimed by a different lab.

#### Link Sample via Code — `POST /api/v1/sync/link-sample`
- Purpose: Let a Desktop operator link to a sample using a short-lived `link_code` instead of a persistent lab connection.
- Body:
  - `linkCode` (required): string (6–20 chars), case-insensitive.
  - `desktopSessionId` (optional): string.
- Behavior:
  - Looks up sample by `link_code`.
  - If `desktop_session_id` already set, returns `409 ALREADY_LINKED`.
  - Otherwise sets:
    - `desktop_session_id` (provided or `direct-<timestamp>`),
    - `lab_received_at = now()`,
    - `lab_status = 'in_progress'`.
- Success: `{ linked: true, sampleId, sample }`.
- Errors: `401 UNAUTHORIZED`, `404 INVALID_CODE`, `409 ALREADY_LINKED`.

#### Generate Link Code — `POST /api/v1/sync/generate-link-code`
- Purpose: Let a cloud user (sample owner) generate a shareable `link_code`.
- Body: `{ sampleId: string (UUID) }`.
- Behavior:
  - Verifies caller owns the sample.
  - If a `link_code` already exists, returns it.
  - Otherwise generates an 8-character code and stores it on the sample; retries on rare collisions.
- Success: `{ linkCode: string }`.
- Errors: `401 UNAUTHORIZED`, `403 FORBIDDEN` (not owner), `404 NOT_FOUND`, `500 GENERATE_FAILED`.

### Media Upload Flow — `POST /api/v1/sync/presign` and `POST /api/v1/sync/confirm-upload`

This is the **canonical replacement** for the earlier Desktop placeholder endpoints (`/storage/presigned-upload`, `/storage/upload`, `/media/link`).

#### Step 1: Get Signed Upload URL — `POST /api/v1/sync/presign`
- Body:
  - `sampleId` (required): sample UUID.
  - `slideId` (optional): slide UUID.
  - `frameId` (optional): frame UUID.
  - `filename` (required): original filename; used to derive extension.
  - `mimeType` (required): MIME type string, e.g. `image/jpeg`.
  - `contentLength` (optional): positive int, max `100MB`.
- Behavior:
  - Verifies the authenticated user:
    - Owns the sample **or**
    - Is an operator of the sample’s `processing_lab_id`.
  - Chooses entity context:
    - If `frameId` present → `entity_type = 'frame'`.
    - Else if `slideId` present → `entity_type = 'slide'`.
    - Else → `entity_type = 'sample'`.
  - Constructs storage path under `sample-media` bucket, e.g. `samples/{sampleId}/slides/{slideId}/frames/{frameId}/<uniqueFilename>`.
  - Calls Supabase Storage `createSignedUploadUrl()` for that path.
  - Inserts a `media_assets` row with status `pending` and `source = 'desktop'`.
- Success response:
  - `200 OK` with:
    - `uploadUrl`: signed URL to use with `PUT`/`POST` from Desktop.
    - `assetId`: UUID of the `media_assets` record.
    - `path`: storage path.
    - `bucket`: bucket name (currently `sample-media`).
    - `expiresAt`: ISO8601 expiry time (≈1 hour).
- Errors: `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `500 PRESIGN_FAILED`.

#### Step 2: Confirm Upload — `POST /api/v1/sync/confirm-upload`
- Body:
  - `assetId` (required): UUID from the presign response.
  - `size` (optional): integer size in bytes.
- Behavior:
  - Marks the corresponding `media_assets` row as uploaded and sets `uploaded_at`.
  - Optionally records `size`.
- Success: `{ confirmed: true, asset }` (final asset row).
- Errors: `401 UNAUTHORIZED`, `500 CONFIRM_FAILED`.

> Desktop media pipeline should be updated to:
> 1) Call `/sync/presign` to get `uploadUrl` and `assetId`.
> 2) Upload the file to `uploadUrl`.
> 3) Call `/sync/confirm-upload` with `assetId` (and optional size), then associate the returned asset with the local sample/slide/frame record.

## Lab Integration Overview (Conceptual)

Labs add a **processing dimension** on top of the core sample lifecycle. Cloud remains the source of truth for samples; labs and the Desktop app provide specialized analysis (microscopy) without changing that ownership model.

- **Labs**
  - Represent physical or virtual microscope setups (personal microscopes or commercial labs).
  - Defined in the cloud with `labs` (id, name, owner_user_id, invite_code, is_active).
- **Lab Connections (Clients → Labs)**
  - Cloud users connect their accounts to labs using an invite code, creating `lab_connections`.
  - Each connection has a `status` and a `sample_visibility` mode (`all` samples vs `explicit_only`).
  - This is how a commercial lab can safely serve many growers without sharing login credentials.
- **Lab Operators (Labs → People)**
  - Lab owners assign operators (staff) via `lab_operators`.
  - Operators run the Desktop app, see lab queues, claim samples, and upload microscope media.
- **Lab-Extended Sample Model**
  - Samples gain additional lab fields (in the backend data model):
    - `processing_lab_id`: which lab, if any, is currently processing this sample.
    - `lab_status`: `pending | in_progress | complete` – the lab’s view of processing.
    - `lab_received_at`: when the lab first received/claimed the sample.
    - `link_code`: short-lived code for ad-hoc linking when no persistent lab connection exists.
    - `desktop_session_id`: correlation id used by the Desktop app when pushing frames/media.
  - Slides and frames gain a `source` field (`cloud | desktop`) so cloud UI and Desktop can clearly show provenance.

> Important: `lab_status` is **orthogonal** to the primary sample `status`. For example, a sample can be `validated` and still have `lab_status = in_progress` while a lab is working on more detailed imagery.

## UI Alignment Principles (Cloud + Desktop)

For a seamless experience, the cloud app and Desktop app must present samples, slides, frames, and lab processing in the **same mental model and vocabulary**.

- **Hierarchy & Naming**
  - Always use the same four-level hierarchy: **Sample → Slide → Frame → Media**.
  - Cloud and Desktop should both talk about “slides” and “frames” using the same labels and icons.

- **Status vs Lab Status**
  - Sample `status` covers lifecycle (`planned`, `in_progress`, `collected`, `validated`, `synced`, `archived`).
  - `lab_status` covers lab processing (`pending`, `in_progress`, `complete`).
  - Both UIs should visually separate these, e.g.:
    - Primary status: text label + color for sample lifecycle.
    - Lab status: a pill like `🔬 Lab In Progress`, `✅ Lab Complete`, `⏳ Pending Lab`.

- **Source Badges for Slides/Frames**
  - Slides/frames created in the field (cloud) vs in the lab (Desktop) should be clearly distinguishable:
    - `🖥️ desktop` for `source = 'desktop'` (microscope imagery).
    - `☁️ cloud` for `source = 'cloud'` (field/mobile uploads).
  - Both apps should use the same visuals so a user can jump between them without re-learning the meaning.

- **Consistent Filters & Lists**
  - Where possible, use the same filter concepts in cloud and Desktop:
    - By sample status.
    - By lab_status.
    - By client/grower.
    - By farm/project.
  - This makes troubleshooting ("why is this sample missing?") easier across both UIs.

- **Cross-App References (Optional but Recommended)**
  - Desktop should always show the cloud sample context (sample name, `sample_id`, client name, farm/project) so operators know exactly whose data they’re working on.
  - Cloud can show references like “Processed by: {Lab Name}” or “Microscope session: {desktop_session_id}” to help coordinate with lab teams.

## Media Handling
- Capture: Photo/video/audio with device metadata; EXIF retained.
- Limits: Default 25 MB per attachment; chunked upload > 5 MB.
- Thumbnails: Generate client-side previews; lazy-load in lists.
- Metadata: `alt_text`, `caption`, `labels` for accessibility/search.

## Performance Targets
- List view: 10k samples loads with filter in < 1.5s.
- Form open: < 300ms for recent samples.
- Sync throughput: 100 samples/min sustained on average networks.
- Memory: Keep active UI < 500MB with 10k records loaded.

## Accessibility
- Keyboard-first: Tab order, shortcuts for capture/save/sync.
- Contrast: WCAG AA; respect design tokens.
- Screen readers: Labels/descriptions on inputs and media.
- Motion: Reduce motion setting for transitions/animations.

## Error Handling & Recovery
- Offline banners + queued actions count.
- Conflict dialog with field-level diffs.
- Export local unsynced data (CSV/JSON) on fatal errors.
- Safe mode: Disable media previews if memory pressure detected.

## Multi-Client Lab Operation from Desktop

Labs often serve **many different growers/clients**, but the Desktop app should still feel simple and safe for the operator.

- **Single Operator Identity**
  - The Desktop app authenticates a **single lab operator user** at a time.
  - That operator may:
    - Belong to one or more organizations/farms/projects.
    - Be an operator for one or more labs.
  - The Desktop app never logs in as end clients and never holds their credentials.

- **Clients Connect Themselves to Labs (Cloud)**
  - Clients use the cloud app to connect to a lab using an invite code.
  - This creates `lab_connections` that authorize that lab (and its operators) to see/process their samples according to `sample_visibility`.
  - From Desktop’s perspective, “serving multiple accounts” means:
    - Seeing a queue of samples grouped by client.
    - Never directly impersonating those clients.

- **Desktop Views for Many Clients**
  - **Lab Queue View** (recommended UX):
    - Shows all claimable or in-progress samples for the labs the operator belongs to.
    - Groups or filters by:
      - Client/grower (name/email).
      - Farm/project.
      - Sample status and lab_status.
  - **Sample Context Header**:
    - Wherever the operator is working (slide grid, frame viewer), always display:
      - Sample name.
      - Client name/email.
      - Farm/project.
      - Current `lab_status` pill.

- **Local Storage & Queues**
  - Local data remains partitioned by **tenant context** (`organization_id` + `farm_id` + `project_id`) as described above.
  - Lab-related work items (claims, uploads, confirm calls) simply carry extra metadata (`lab_id`, `sample_id`, `desktop_session_id`) but still go through the same per-tenant queues.
  - This ensures:
    - No cross-tenant leakage, even when a lab works across many growers.
    - Performance remains acceptable for large multi-client labs.

- **What Desktop MUST NOT Do**
  - Do **not** maintain multiple concurrent user tokens for clients.
  - Do **not** bypass the lab model to write directly “as” a client.
  - Do **not** mix data from different organizations/farms in a single local partition.

> Summary: A single Desktop operator, acting through labs, can serve many clients. The lab connection model and per-tenant partitioning give us that flexibility without compromising security or clarity.

## Telemetry & Observability
- Events: form open/save, sync start/end, conflict encountered/resolved, media upload metrics.
- Logs: client logs rolled to file; redaction for PII.
- Monitor integration: Link sample to monitor events per [cloud-deliverables-from-desktop-team/monitor-feed.json](cloud-deliverables-from-desktop-team/monitor-feed.json).

## Batch Import/Export
- Import: CSV/JSON with mapping wizard, validation preview, rollback.
- Export: Full dataset with schema version and attachments manifest.

## Delivery Plan & Milestones
- Sprint 1 (MVP): Schema + local store, create/collect, basic sync, list view.
- Sprint 2: Validation/QC, conflict resolution, media capture/upload, batch export.
- Sprint 3: Batch import, monitor linking, performance tuning, accessibility polish.

## Desktop Core Sync Implementation Status

**Status as of February 17, 2026:** ✅ **Complete**

The Desktop team has fully aligned their sync protocol with the canonical cloud API contracts. All checklist items have been addressed:

- ✅ Base URL `/api/v1` with correct auth (JWT Bearer or API key with `sync` scope)
- ✅ `GET /api/v1/sync/delta` with required `since` parameter; tenant derived from auth (not URL params)
- ✅ `version` field persisted from delta reads and sent with writes
- ✅ `POST /api/v1/sync/changes` with proper conflict handling (409 → fetch latest → diff UI → resolve)
- ✅ Response uses `accepted.*` arrays to mark outbox items as synced
- ✅ Delta mapping includes `sample`, `slide`, and `frame` types
- ✅ Tombstones applied for soft-deleted entities
- ✅ Status-aware error handling (401/403/409/422/500+) with structured logging
- ✅ Lab fields (`processing_lab_id`, `lab_status`, `lab_received_at`, `desktop_session_id`) integrated

**Ready for:** End-to-end validation testing against production backend.

## End-to-End Validation & Testing Checklist

Now that Desktop is fully aligned, run these tests to validate the complete cloud ↔ desktop sync flow:

### Core Sync Happy Paths
- [ ] **Create sample in cloud, sync to desktop**
  - Cloud creates a sample with status `planned`
  - Desktop calls `GET /sync/delta` (with `since` before creation)
  - Desktop receives sample in `created[]` with `version`, `updatedAt`, all tenant fields
  - Desktop persists sample locally with exact `version` from server
- [ ] **Collect sample offline in desktop, sync to cloud**
  - Desktop updates sample locally (measurements, QC flags, status → `collected`)
  - Outbox enqueues update with current `version` and `updatedAt`
  - Desktop calls `POST /sync/changes` with `updated: [{ id, type: 'sample', version, updatedAt, data }]`
  - Backend returns `200 { accepted: { updated: [id] } }`
  - Desktop marks outbox item as synced
  - Cloud user sees updated sample with new measurements and status
- [ ] **Create slide/frame in desktop, sync to cloud**
  - Desktop creates slide + frames (microscope imagery)
  - Outbox enqueues with `type: 'slide'` and `type: 'frame'`, `source: 'desktop'`
  - Desktop syncs via `/sync/changes` `created: [...]`
  - Cloud receives slides/frames; UI shows desktop source badges

### Conflict Resolution
- [ ] **Concurrent edits trigger 409**
  - Cloud user edits sample (server bumps `version` to N+1)
  - Desktop has stale local copy (still at `version` N) and makes different edits offline
  - Desktop syncs via `/sync/changes` with `version: N`
  - Backend detects `clientVersion (N) <= serverVersion (N+1)`, responds `409 { message: 'STALE_WRITE', conflicts: [...] }`
  - Desktop conflict handler:
    - Marks entity as conflicted
    - Fetches latest via `/sync/delta`
    - Shows diff UI with `clientData` vs fresh `serverData`
    - Operator resolves (take server / apply local / merge)
    - Desktop retries with new `version` from server
- [ ] **Resolved conflict syncs cleanly**
  - After operator resolution, Desktop sends new write with updated `version`
  - Backend accepts and returns `200 { accepted: { updated: [...] } }`
  - Conflict cleared in Desktop UI

### Error Handling & Edge Cases
- [ ] **Auth failure (401/403)**
  - Desktop token expires or lacks `sync` scope
  - Sync calls return `401 UNAUTHORIZED` or `403 FORBIDDEN`
  - Desktop prompts re-auth and retries after token refresh
- [ ] **Invalid `since` (422)**
  - Desktop sends malformed or missing `since` param
  - Backend returns `422 INVALID_REQUEST`
  - Desktop logs error and resets to safe baseline `since`
- [ ] **Server error (500+)**
  - Backend temporarily fails
  - Desktop backs off exponentially (1s → 5s → 30s → 5m)
  - Desktop logs structured error (method, path, status, entity type/id)
  - Retries succeed once backend recovers
- [ ] **Partial accept from `/sync/changes`**
  - Desktop sends batch of 10 created/updated items
  - Backend accepts 8, rejects 2 (e.g., schema validation issues)
  - Desktop response has `accepted.created: [8 ids]`, missing the 2 failed
  - Desktop only marks those 8 as synced; logs and surfaces the 2 failures

### Multi-Tenant & Per-Farm Isolation
- [ ] **Switch farm context in Desktop**
  - Operator switches from Farm A to Farm B
  - Desktop queries local DB partition for Farm B
  - Desktop sync uses same `/api/v1/sync/*` URLs (tenant derived from auth)
  - No cross-farm data leakage in UI or sync payloads
- [ ] **Concurrent sync across farms**
  - Two farms have pending outbox items
  - Desktop syncs Farm A queue, then Farm B queue (or concurrently with rate limits)
  - Backend correctly scopes each write to authenticated tenant
  - Both farms converge without mixing data

### Tombstones & Soft Deletes
- [ ] **Cloud soft-deletes sample**
  - Cloud marks sample `is_deleted = true`, `deleted_at = <timestamp>`
  - Desktop fetches delta
  - Desktop receives sample in `tombstones: [{ id, type: 'sample', deletedAt }]`
  - Desktop marks local record as deleted (or purges if policy allows)
- [ ] **Desktop deletes slide, syncs tombstone**
  - Desktop marks slide deleted locally
  - Outbox enqueues `deleted: [{ id, type: 'slide', version, deletedAt }]`
  - Desktop syncs; backend applies soft-delete
  - Cloud no longer shows slide in active lists

### Lab Fields (Pre-Queue, Foundational)
- [ ] **Sample with lab fields syncs correctly**
  - Cloud assigns `processing_lab_id` and `lab_status = 'in_progress'` to sample
  - Desktop fetches via delta
  - Desktop persists `processing_lab_id`, `lab_status`, `lab_received_at`, `desktop_session_id`
  - Desktop can filter/group by `lab_status` in local queries
- [ ] **Desktop updates `lab_status`, syncs to cloud**
  - Desktop changes local `lab_status` from `in_progress` to `complete`
  - Syncs via `/sync/changes`
  - Cloud UI updates lab status pill accordingly

### Performance & Scale
- [ ] **Large delta fetch (1000+ items)**
  - Cloud has 1000+ samples/slides/frames changed since last sync
  - Desktop fetches with `limit=100`, paginates via `cursor`
  - Desktop processes all pages without memory issues or timeouts
- [ ] **Large outbox batch (100+ items)**
  - Desktop has 100 pending changes in outbox
  - Desktop batches appropriately (backend supports up to ~100 per call)
  - All items sync within acceptable time; partial failures handled gracefully

### Logging & Observability
- [ ] **Structured logs for all sync operations**
  - Every sync call logs: method (GET/POST), path, status, duration, entity count
  - Conflicts log: entity type/id, client version, server version
  - Errors log: status code, error message, correlation id
- [ ] **Telemetry visible for debugging**
  - Desktop operator can see sync status/history in UI or logs
  - Cloud admin can correlate Desktop sync events with backend activity logs

---

**Acceptance:** All checkboxes above pass without manual intervention or data loss. Both teams can confidently deploy Desktop + Cloud to production for core sample sync workflows.

## Desktop Lab Integration Phase Plan

This phase assumes the **core sync engine** (`/sync/delta`, `/sync/changes`) and per-tenant local stores are in place and validated. The goal is to bring Desktop to parity with the cloud lab model for multi-client microscopy workflows.

### Phase L1 — Wire to Canonical Sync & Media APIs (Hardening) ✅ **COMPLETE**

Core sync protocol is fully aligned:
- ✅ `POST /api/v1/sync/changes` for writes with `version` + conflict resolution
- ✅ `GET /api/v1/sync/delta` for reads with proper `since`/cursor handling
- ✅ Lab fields integrated into local model and sync
- ✅ Status-aware error handling and structured logging

Media pipeline status:
- Legacy endpoints (`/storage/presigned-upload`, `/storage/upload`, `/media/link`) remain active and supported for general attachments
- Lab-specific media pipeline (`/sync/presign` + `/sync/confirm-upload` → `media_assets`) deferred to Phase L2

#### Desktop Team Action Items (Right Now)

**Phase L1 is COMPLETE.** You have everything you need to build a working Desktop app that processes samples for multiple farmers. Here's what you should focus on:

**✅ Already Done (No Action Needed):**
- Authentication via `signInWithPassword()` — you already have this
- Fetching samples via `GET /api/v1/sync/delta` — already working
- Pushing changes via `POST /api/v1/sync/changes` — already working
- Lab fields (`processing_lab_id`, `lab_status`, etc.) are in the sync payload — your local DB schema already supports this

**🎯 Focus Now (Core Features):**
1. **Sample List/Grid View**
   - Show all samples from `GET /sync/delta` where `processing_lab_id` matches the signed-in user's lab(s)
   - Filter/sort by `lab_status` (`pending`, `in_progress`, `complete`)
   - Show client name (from `owner_user_id` lookup) and sample status
2. **Microscope Control & Image Capture**
   - Open a sample → capture images → create slides/frames locally
   - Set `source = 'desktop'` on created slides/frames
   - Update sample `lab_status = 'in_progress'` when work starts
3. **Sync Images**
   - Use existing media upload endpoints (`/storage/presigned-upload` or wait for Phase L2's `/sync/presign`)
   - Slides/frames sync via `/sync/changes` as `created` entities
4. **Heartbeat**
   - Start interval timer on sign-in: `POST /api/labs/:labId/heartbeat` every 60 seconds
   - Stop timer on sign-out

**❌ Do NOT Build (Cloud Handles This):**
- ❌ Lab creation UI
- ❌ Invite code generation or entry
- ❌ Lab connection management
- ❌ Lab operator assignment
- ❌ Any `/api/labs/*` endpoints except heartbeat

**The samples you fetch via `/sync/delta` already include all the farmers connected to your lab.** You don't need to do anything special to "set up" multi-client access — the backend already filters based on lab ownership and connections.

### Phase L2 — Lab Queue & Claim Flows (Future)
- Implement a **Lab Queue** view in Desktop that:
  - Lists samples with `lab_status` in `pending | in_progress` for labs where the operator is a member.
  - Groups/filters by client, farm/project, status, and lab_status.
- Use lab endpoints:
  - `POST /api/v1/sync/claim-sample` when an operator starts working a sample from the queue.
  - `POST /api/v1/sync/link-sample` for ad-hoc linking via `link_code` when no persistent connection exists.
- Keep the **Sample Context Header** up to date:
  - Sample name, client, farm/project, current `lab_status`.
- Define and implement lab-side state transitions:
  - `lab_status: pending → in_progress → complete` as the operator progresses.
  - Use `/sync/changes` to persist lab-related field updates.

### Phase L3 — Slides, Frames, and Source-Aware UX
- Extend Desktop’s local model to handle:
  - Slides and frames with `source = 'desktop' | 'cloud'`.
  - Media assets linked via `media_assets` records from `/sync/presign`/`/sync/confirm-upload`.
- Implement slide/frame sync via the same `/sync/delta` and `/sync/changes` contracts:
  - Slides/frames created in Desktop carry `source = 'desktop'`.
  - Cloud-created slides/frames appear with `source = 'cloud'` and are treated read-only where appropriate.
- Match cloud UI patterns:
  - Use desktop/cloud badges for slides/frames.
  - Show lab status pills consistently across list/detail views.

### Phase L4 — Validation, Telemetry, and Acceptance
- Validation & UX polish:
  - Confirm that all lab workflows (queue, claim, media capture, completion) are usable offline and converge correctly when back online.
  - Ensure the app never impersonates clients; all actions are taken as the lab operator.
- Telemetry:
  - Emit events around lab queue usage, claim rates, media upload performance, and conflicts.
  - Use this data to tune performance and UI defaults for high-volume labs.
- Acceptance checks (lab-focused):
  - A lab operator can:
    - See and filter a multi-client queue.
    - Claim a sample, capture microscope media, and mark lab work complete.
    - Recover cleanly from network interruptions and conflicts.
  - Cloud users see lab processing status and microscope media correctly associated with their samples.

## Acceptance Criteria (Multi-Farm)
- Desktop can switch between farms within an organization and maintain isolated local stores per farm.
- Create/collect/validate samples offline within any farm, then sync without cross-farm data leakage.
- Outbound sync uses separate queues per farm+project and respects concurrency/rate limits.
- Cross-farm search (if enabled) clearly labels farm context and remains responsive with 50k+ total samples across farms.
- Import/export operations include tenant metadata and succeed across farms with manifest validation.

## Acceptance Criteria (MVP)
- Create/collect/validate a sample offline; sync when online without data loss.
- Media capture attaches to sample and uploads with retry.
- Conflict handling presents a clear diff and resolution flow.
- 10k samples list remains responsive under performance targets.

## Acceptance Criteria (Cloud-First Creation)
- Cloud can create planned sample shells with minimal metadata and assign `sample_id`.
- Desktop can claim/open planned samples offline, collect data, and push idempotent PATCHes that align correctly when back online.
- Server enforces optimistic concurrency; Desktop handles conflict responses and resolves via diff UI.
- Offline-created Desktop samples reconcile to cloud (link or create) and remap to `sample_id` on first sync.
- Attachment uploads verify checksums, support resume on network failure, and appear in the cloud record.

## Open Questions / Decisions Needed
- Confirm hard-conflict fields requiring explicit user resolution (e.g., measurements vs. notes).
- Attachment size and type policies per environment.
- Required vs optional measurement fields by `sample_type`.
- Export formats and required metadata for downstream tools.
- Confirm per-tenant encryption-at-rest strategy for local stores and cloud manifests.
- Define quotas and performance targets per farm and cumulative across farms.
- Decide default behavior for cross-farm search and whether it is enabled by role.

## Requested Actions from Desktop Team
- Validate and adopt this schema and lifecycle.
- Confirm feasibility of offline queueing + delta sync implementation.
- Size performance work against the stated targets.
- Confirm accessibility coverage and media constraints.
- Provide timeline estimates for Sprints 1–3 and call out risks.
- Confirm multi-farm context switching UX and local store partitioning approach.
- Validate tenant metadata handling in import/export and monitor linking.
- Review cloud-first creation workflow and required API contracts (version/ETag, idempotency key, batch PATCH, attachments upload).
- Confirm reconciliation flow for locally created samples and mapping `local_temp_id` → `sample_id` with user-safe prompts.
