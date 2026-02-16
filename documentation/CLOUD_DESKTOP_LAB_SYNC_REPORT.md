# Cloud–Desktop Lab Sync & Sample Merge Report

**Date:** 2026-02-16  
**Owner:** Backend/Infra – DeepSoil  
**Scope:** Cloud sample system, desktop microscope app, lab workflow

---

## 1. Objectives

- Allow cloud-created samples (GPS, metadata) to be merged with desktop microscope data.
- Support both personal microscopes and shared/commercial labs that service many clients.
- Give labs controlled visibility into client samples (all vs explicit-only).
- Maintain a clear, testable contract for the desktop app team.

---

## 2. Data Model Changes (Supabase / Postgres)

### 2.1 Labs System (new tables)

- **labs**
  - `id` (UUID, PK)
  - `name`
  - `description`
  - `invite_code` (unique, short, human-shareable)
  - `owner_user_id` (FK → auth.users)
  - `is_active` (bool, default true)
  - Timestamps

- **lab_connections** (user ↔ lab relationship)
  - `id` (UUID, PK)
  - `lab_id` (FK → labs)
  - `user_id` (FK → profiles/auth.users)
  - `status` enum: `pending | active | revoked`
  - `sample_visibility` enum: `all | explicit_only`
  - `connected_at`

- **lab_operators** (staff that can process samples)
  - `id` (UUID, PK)
  - `lab_id` (FK → labs)
  - `user_id` (FK → profiles/auth.users)
  - `role` enum: `admin | operator`
  - `added_at`

### 2.2 Samples + Analysis Entities

- **samples** (existing)
  - Added fields:
    - `processing_lab_id` (FK → labs, nullable)
    - `lab_received_at` (timestamp, nullable)
    - `lab_status` enum: `pending | in_progress | complete`, nullable
    - `link_code` (short code for ad‑hoc link flows, nullable)
    - `desktop_session_id` (string/UUID from desktop system, nullable – used for correlation)

- **slides** (existing)
  - Added: `source` enum: `cloud | desktop` (nullable) – origin of slide data.

- **sample_analysis_frames** / **frames** (existing)
  - Added: `source` enum: `cloud | desktop` (nullable).

### 2.3 Helper Functions (Supabase SQL)

- `is_user_connected_to_lab(p_user_id, p_lab_id) → boolean`
  - True if the user has an `active` lab_connection.

- `is_lab_operator(p_user_id, p_lab_id) → boolean`
  - True if user is owner or in lab_operators for that lab.

- `generate_lab_invite_code() → text`
  - Generates unique, human-shareable invite_code for labs.

### 2.4 RLS Policies (High-Level)

- **labs**
  - Owner: full read/write.
  - Operators: read.

- **lab_connections**
  - Row visible to:
    - The user (`user_id`) and
    - Operators of the referenced lab.

- **lab_operators**
  - Owner can add/remove operators.
  - Operators can read operators for labs they work in.

- **samples** (lab-related access)
  - Lab operators can read samples whose owners have an `active` lab_connection to that lab.
  - Sample owner still retains full control according to existing rules.

---

## 3. Backend API Changes (deepsoilbackendv4)

### 3.1 Labs Routes

File: `src/routes/labsRoutes.ts`

Mounted under `/api/labs` with auth required.

#### 3.1.1 Lab Management

- `POST /api/labs`
  - Body: `{ name, description? }`
  - Auth: any user.
  - Creates a lab with caller as `owner_user_id` and generates `invite_code`.

- `GET /api/labs`
  - Returns labs where caller is owner or operator.

- `POST /api/labs/:labId/regenerate-invite`
  - Owner-only.
  - Rotates `invite_code`.

#### 3.1.2 Lab Connections (Clients)

- `POST /api/labs/connect`
  - Body: `{ inviteCode, visibilityMode }` where `visibilityMode ∈ { "all", "explicit_only" }`.
  - Looks up lab by `invite_code`, creates/updates `lab_connections` row for the calling user.

- `GET /api/labs/connections`
  - Returns all connections for the calling user.

#### 3.1.3 Sample Queue

- `GET /api/labs/:labId/sample-queue`
  - Auth: lab operator.
  - Returns recent samples for **all users connected to that lab**.
  - Filters can include `status` (pending/in_progress/complete) when provided.
  - Backed by `is_lab_operator` + `lab_connections` + `samples.processing_lab_id/lab_status`.

- `POST /api/labs/:labId/claim-sample`
  - Body: `{ sampleId }`.
  - Auth: lab operator.
  - Conditions:
    - sample owner has `active` connection to lab, via `is_user_connected_to_lab`.
    - sample not already claimed by another lab (processing_lab_id either null or this lab).
  - On success:
    - Sets `processing_lab_id = :labId`, `lab_status = 'in_progress'`, `lab_received_at = now()`.

#### 3.1.4 Operators

- `POST /api/labs/:labId/operators`
  - Body: `{ email, role }` where role ∈ { `admin`, `operator` }.
  - Owner-only.
  - Looks up user by email in `profiles` and inserts into `lab_operators`.

- `DELETE /api/labs/:labId/operators/:operatorId`
  - Owner-only, cannot remove self.

### 3.2 Sync Routes (Desktop-Facing)

File: `src/routes/sync.ts`

New/extended endpoints (names aligned with earlier plan):

- `POST /api/v1/sync/claim-sample`
  - For desktop operators to claim a sample for a lab (mirror of HTTP lab claim endpoint, but oriented around desktop workflow and enriched context).

- `POST /api/v1/sync/link-sample`
  - For linking a desktop-created sample to an existing cloud sample using `link_code` when full lab connection is not available.

- `POST /api/v1/sync/generate-link-code`
  - For a cloud user to generate a short-lived `link_code` on a sample so that desktop can attach frames without a persistent lab_connection.

- `POST /api/v1/sync/presign`
  - Returns pre-signed URLs / storage paths for desktop image uploads.

- `POST /api/v1/sync/confirm-upload`
  - Desktop confirms upload completion, service creates `slides` / `frames` records, tagging `source = 'desktop'`.

### 3.3 Desktop Field Mapping Utility

File: `src/utils/desktopFieldMapper.ts`

Key responsibilities:

- Map desktop entities into cloud shape:
  - `gridPosition` → `frameCoordinate` (e.g. `A1`, `C3`).
  - `sampleId`, `slideId`, `frameId` mapping with `desktop_session_id` as correlation ID.
- Attach `source = 'desktop'` on `slides` and `frames` produced from desktop data.
- Parse location metadata from desktop payload into cloud sample fields.

---

## 4. Frontend Changes (frontendv4)

### 4.1 Settings → Lab Connections

File: `src/app/settings/labs/page.tsx`

Features:

- **Connect to Lab**
  - Form for invite code and visibility mode.
  - Calls server action backed by `/api/labs/connect`.
  - Shows success/error banners.

- **Your Lab Connections**
  - Lists all `lab_connections` for current user with:
    - Lab name, status, sample visibility, connected date.
  - Option to disconnect (where supported by backend).

- **My Labs (Owned)**
  - Lists labs where user is owner.
  - Shows invite code, copy/regenerate actions.
  - Link: `Manage Lab →` → `/lab/[labId]`.

Navigation:

- Settings quick actions updated in `src/app/settings/page.tsx` to include:
  - "🔬 Lab Connections" → `/settings/labs`.

### 4.2 Lab Admin Dashboard

File: `src/app/lab/[labId]/page.tsx` with server actions in `src/app/lab/[labId]/actions.ts`.

Tabs & behavior:

- **Header & Stats**
  - Lab name + Owner badge.
  - Stats: active connected clients, operator count, pending samples count, invite code (click-to-copy).

- **Sample Queue Tab**
  - Filter by `pending | in_progress | complete`.
  - For each sample:
    - Name, sample type, client (owner profile), collection date.
    - Lab status badge (pending/in progress/complete).
    - Actions:
      - `Claim` – sets `processing_lab_id` and `lab_status = 'in_progress'`.
      - `✓ Mark Complete` – sets `lab_status = 'complete'`.
      - `View →` – deep link to `/samples/[sampleId]`.

- **Connected Clients Tab**
  - Shows all `lab_connections` for this lab:
    - Client name/email, `sample_visibility`, connected date, status.

- **Operators Tab (Owner-only)**
  - List of operators with email, role, added date.
  - `+ Add Operator` dialog – owner can invite by email as `admin` or `operator`.
  - Remove non-owner operators.

Auth/guarding:

- Uses Supabase server client to ensure:
  - User is authenticated.
  - User is `is_lab_operator` for the lab.
  - Owner-only actions enforced where required.

### 4.3 Sample Detail Enhancements

Files:

- Server page: `src/app/samples/[sampleId]/page.tsx`.
- Client detail: `src/components/features/soil/SampleDetailClient.tsx`.

Changes:

- `SoilSampleDetails` type (in `src/lib/types.ts`) extended with lab fields:
  - `processingLabId`, `processingLabName`, `labStatus`, `labReceivedAt`, `linkCode`.

- `SampleDetailClient` header now shows:
  - Primary sample status (existing behavior).
  - **Lab status pill** when `labStatus` or `processingLabId` are present:
    - `in_progress` → blue pill: `🔬 {labName} - In Progress`.
    - `complete` → green pill: `✅ {labName} - Complete`.
    - Otherwise (non-null) → yellow pill: `⏳ Pending Lab`.
  - Optional "Lab received: {date}" line using `labReceivedAt`.

- Slides list (file: `src/components/features/soil/SlideList.tsx`):
  - Each slide shows a **source badge** when `slide.source` is set:
    - `desktop` → `🖥️ desktop` (purple background).
    - `cloud` → `☁️ cloud` (sky-blue background).

### 4.4 Samples List – Lab Status Pill

File: `src/app/samples/page.tsx`.

- Sample list item type extended to include:
  - `labStatus?: 'pending' | 'in_progress' | 'complete' | null`.
  - `processingLabId?: string | null`.

- Status line now includes a compact lab pill when applicable:
  - `in_progress` → `🔬 Lab In Progress`.
  - `complete` → `✅ Lab Complete`.
  - Otherwise (non-null) → `⏳ Sent to Lab`.

Backend alignment required: list endpoint must return `lab_status` and `processing_lab_id` (snake_case) so our `toCamelCase` mapping feeds these fields.

---

## 5. Desktop App Integration Contract

This section is intended for the desktop team to align their implementation.

### 5.1 Identity & Lab Context

- Desktop operators should authenticate as regular DeepSoil users.
- When acting on behalf of a lab:
  - Provide `lab_id` (or rely on claim endpoints that infer from operator + lab association).
- Two main flows:
  1. **Connected lab flow** (preferred)
     - Client connects to lab via invite code in the cloud UI.
     - Lab operators use the Lab Admin dashboard or sync endpoints to claim samples.
  2. **Ad-hoc link_code flow** (fallback)
     - Cloud user generates a `link_code` for a sample.
     - Desktop app uses that code with `/sync/link-sample` to attach data without persistent lab_connection.

### 5.2 Entity Shape Expectations

Desktop entities should, at minimum, respect the following fields so mapping is predictable:

- **Sample (desktop)**
  - `id` – desktop sample ID.
  - `version` – monotonically increasing for conflict detection.
  - `updatedAt` – ISO timestamp.
  - `isDeleted` – soft delete.
  - `data` – payload with sample metadata.
  - `labId` – optional, if desktop user is tied to a specific lab.
  - `cloudSampleId` – optional, once linked.

- **Slide (desktop)**
  - `id`, `sampleId`.
  - `version`, `updatedAt`, `isDeleted`.
  - `data` includes slide-level metadata.

- **Frame (desktop)**
  - `id`, `sampleId`, `slideId`.
  - `version`, `updatedAt`, `isDeleted`.
  - `data` must include:
    - `gridPosition` (e.g. `A1`, `C3`) – mapped to `frameCoordinate`.
    - Media metadata / file references.

All desktop-origin records should be tagged with `source = 'desktop'` on the cloud side; the mapper handles this.

### 5.3 Core Endpoints Desktop Should Use

1. **Claiming samples for a lab**
   - `POST /api/v1/sync/claim-sample`
   - Body: `{ sampleId, labId? }`.
   - Outcome: sample marked with `processing_lab_id` and `lab_status = 'in_progress'`.

2. **Uploading microscope images**
   - `POST /api/v1/sync/presign`
     - Request pre-signed URLs / storage paths for one or more frames.
   - Desktop uploads to storage directly.
   - `POST /api/v1/sync/confirm-upload`
     - Body includes mapping of uploaded media → frames, plus frame metadata (including `gridPosition`).
     - Service creates or updates `slides` and `frames` with `source = 'desktop'`.

3. **Linking via link_code (when no lab)**
   - `POST /api/v1/sync/link-sample`
   - Body: `{ linkCode, desktopSampleId, frames[] }`.
   - Used when a one-off desktop device needs to attach data to a user’s sample without formal lab connection.

4. **Delta / Change Sync (existing)**
   - Existing `/api/v1/sync/delta` and `/api/v1/sync/changes` remain in place for generic sync semantics; lab-aware flows build on top via the endpoints above.

### 5.4 Error Handling Expectations

- Claiming a sample can fail if:
  - User is not an operator of the lab.
  - Sample owner is not connected to that lab.
  - Sample already attached to another lab (`processing_lab_id` mismatch).
- Desktop should surface these errors clearly (e.g. "User is not authorized", "Sample already assigned to another lab").

---

## 6. Outstanding Items / Follow-Ups

These are known gaps to revisit when we return to this work:

1. **Verify samples list API fields**
   - Ensure the backend list endpoint feeding `getSoilSamples()` includes `lab_status` and `processing_lab_id` so the new list status pill is always accurate.

2. **End-to-end lab RLS validation**
   - Confirm RLS policies for `samples`, `lab_connections`, and `lab_operators` match expected access patterns (owners, operators, connected clients).

3. **Sync contract examples**
   - Provide JSON example payloads for each desktop endpoint:
     - `claim-sample`, `presign`, `confirm-upload`, `link-sample`.
   - This doc currently specifies shapes conceptually; examples will make implementation easier.

4. **Tests**
   - Add integration tests for:
     - Lab creation, connection, and operator management.
     - Sample queue visibility for operators.
     - Desktop sync flows (at least golden-path claim + upload + confirm).

5. **Metrics & Observability**
   - Add logging/metrics around lab claim, upload, and confirm flows to monitor adoption and failures.

6. **Desktop UI alignment**
   - Agree with desktop team on how operators select labs, claim samples, and see claim status within their app.

---

## 7. Quick Verification Checklist

When resuming work or rolling out to staging/production, validate:

- [ ] Users can create labs, see invite codes, and connect their account via `/settings/labs`.
- [ ] Lab owners can add/remove operators and see their labs at `/lab/[labId]`.
- [ ] Lab operators see a sample queue populated with samples from connected clients.
- [ ] Claiming a sample sets `processing_lab_id`, `lab_status = 'in_progress'`, and `lab_received_at`.
- [ ] Marking complete updates `lab_status = 'complete'` and is reflected on:
  - Sample detail header.
  - Samples list status pill.
- [ ] Slides and frames coming from desktop are tagged with `source = 'desktop'` and show badges in the UI.
- [ ] Desktop endpoints (`claim-sample`, `presign`, `confirm-upload`, `link-sample`) work with representative payloads from the desktop team.
