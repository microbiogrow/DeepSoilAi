# Cloud Team API Requirements — Multi-Farm Lab Architecture

> **Purpose:** The DeepSoilAI Desktop app is evolving from a single-user tool into a **lab workstation** that services multiple client farms. This document describes the API endpoints the cloud backend must provide so the desktop app can fully support the multi-farm workflow.

---

## 1. Context & Architecture

### Lab Concept
- A **lab** is a physical location (or operator) that receives soil samples from multiple farms, processes them through microscopy analysis, and returns results.
- One desktop installation = one lab.
- A lab operator logs in with their **Supabase JWT** and can see all farms/organizations they are authorized to service.
- Farms send samples via the cloud; the lab "pulls" incoming samples, processes them locally, and pushes results back.

### Subscription Gating
- Multi-farm features require **GroPro** or **Enterprise** plan.
- The plan identifier should be included in the JWT `app_metadata` or returned via the user profile endpoint.
- Desktop checks `app_metadata.plan` (or the profile endpoint) to gate multi-farm UI.

### Desktop Auth
- Desktop authenticates via **Supabase Auth** (email/password → JWT).
- All API calls use `Authorization: Bearer <access_token>`.
- The desktop also has an `ApiKey` (`dsa_pk_live_…`) used as a fallback for sync-scoped endpoints only.
- **Important:** JWT-based auth must be accepted on all endpoints listed below.

---

## 2. Required Endpoints

### 2.1 `GET /me/profile`

> Return the authenticated user's profile including plan, role, and organization memberships.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "id": "uuid",
  "email": "lab@example.com",
  "role": "lab_operator",
  "plan": "gro_pro",
  "organizations": [
    {
      "id": "org-uuid",
      "name": "Org Name",
      "role": "lab_operator",
      "farms": [
        {
          "id": "farm-uuid",
          "name": "Farm Name",
          "location": "Region",
          "status": "active",
          "pending_samples": 3
        }
      ]
    }
  ],
  "lab": {
    "id": "lab-uuid",
    "name": "My Lab",
    "registered_at": "2025-01-15T00:00:00Z"
  }
}
```

**Why:** Desktop needs to populate the workspace context, farm switcher dropdown, and gated features. The `pending_samples` count is used for badge indicators.

---

### 2.2 `GET /me/organizations`

> List all organizations the authenticated user belongs to, with nested farms.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
[
  {
    "id": "org-uuid",
    "name": "Org Name",
    "role": "admin | lab_operator | member",
    "farms": [
      {
        "id": "farm-uuid",
        "name": "Farm Name",
        "location": "Region, State",
        "status": "active | inactive",
        "pending_samples": 3
      }
    ]
  }
]
```

**Why:** The farm switcher and Workspace page need the full org→farm tree. `pending_samples` drives the incoming samples badge count.

---

### 2.3 `GET /farms/:farmId/samples`

> List samples for a specific farm, optionally filtered by lab status.

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `lab_status` | `pending \| in_progress \| complete` | Filter by lab processing status |
| `since` | ISO 8601 timestamp | Only return samples created/updated after this time |
| `limit` | integer | Max results (default 50) |
| `offset` | integer | Pagination offset |

**Response (200):**
```json
{
  "samples": [
    {
      "id": "sample-uuid",
      "name": "Field A - Plot 3",
      "farm_id": "farm-uuid",
      "organization_id": "org-uuid",
      "sample_type": "soil",
      "status": "collected",
      "lab_status": "pending",
      "collection_date": "2025-07-10",
      "location": "40.7128,-74.0060",
      "created_at": "2025-07-10T14:30:00Z",
      "updated_at": "2025-07-10T14:30:00Z",
      "created_by": {
        "id": "user-uuid",
        "email": "farmer@example.com",
        "name": "John Farmer"
      }
    }
  ],
  "total": 12,
  "limit": 50,
  "offset": 0
}
```

**Why:** Lab needs to see samples clients have submitted. The `lab_status=pending` filter is the primary use case — shows "incoming" samples waiting for the lab to process.

---

### 2.4 `PATCH /samples/:sampleId/lab-status`

> Update the lab processing status of a sample.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "lab_status": "in_progress",
  "lab_received_at": "2025-07-11T09:00:00Z",
  "processing_lab_id": "lab-uuid"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `lab_status` | `pending \| in_progress \| complete` | Yes | New lab status |
| `lab_received_at` | ISO 8601 | No | When lab acknowledged receipt |
| `lab_completed_at` | ISO 8601 | No | When lab finished processing |
| `processing_lab_id` | UUID | No | Lab that processed the sample |
| `notes` | string | No | Lab processing notes |

**Response (200):**
```json
{
  "id": "sample-uuid",
  "lab_status": "in_progress",
  "lab_received_at": "2025-07-11T09:00:00Z",
  "processing_lab_id": "lab-uuid",
  "updated_at": "2025-07-11T09:00:00Z"
}
```

**Why:** When a lab operator "accepts" an incoming sample, the desktop sends this to notify the cloud (and the farm client) that the sample is being processed.

---

### 2.5 `POST /labs/register`

> Register the current desktop installation as a lab.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "name": "My Soil Analysis Lab",
  "location": "City, State",
  "capabilities": ["microscopy", "chemical_analysis"],
  "device_info": {
    "platform": "darwin",
    "app_version": "1.0.0",
    "hostname": "lab-workstation-01"
  }
}
```

**Response (201):**
```json
{
  "id": "lab-uuid",
  "name": "My Soil Analysis Lab",
  "registered_at": "2025-07-11T09:00:00Z",
  "api_key": "lab_key_..."
}
```

**Why:** One-time lab registration so the cloud knows which desktop installations are labs vs. field devices. The returned `lab_id` is stored locally and sent with lab-status updates.

---

### 2.6 `GET /labs/:labId/stats` *(nice to have)*

> Return processing statistics for a registered lab.

**Response (200):**
```json
{
  "total_processed": 142,
  "pending": 5,
  "in_progress": 2,
  "completed_this_month": 28,
  "avg_turnaround_hours": 4.2
}
```

**Why:** Dashboard statistics for the lab operator. Low priority — desktop can compute locally.

---

## 3. JWT Claims Requirements

The Supabase JWT `app_metadata` should include:

```json
{
  "plan": "gro_pro",
  "organization_id": "org-uuid",
  "farm_id": "farm-uuid",
  "role": "lab_operator",
  "lab_id": "lab-uuid"
}
```

| Claim | Purpose |
|-------|---------|
| `plan` | Gate multi-farm features (require `gro_pro` or `enterprise`) |
| `organization_id` | Default org context for tenant isolation |
| `farm_id` | Default farm context (if user belongs to one farm) |
| `role` | Distinguish lab operators from farm users |
| `lab_id` | Identify the registered lab (after POST /labs/register) |

**Note:** If the user belongs to multiple orgs/farms, the desktop fetches the full list from `GET /me/organizations` and lets the operator choose. The JWT claims provide the *default* context.

---

## 4. Auth & Error Handling

### Token Lifecycle
- Access tokens expire in **~60 minutes** (Supabase default).
- Desktop stores and uses a **refresh token** to get new access tokens via `supabase.auth.refreshSession()`.
- On **401** or **403**, the desktop will attempt one token refresh before showing an error.

### Expected Error Responses

| Code | When | Body |
|------|------|------|
| `401` | Token expired or invalid | `{ "error": "unauthorized", "message": "..." }` |
| `403` | User lacks permission for this farm/org | `{ "error": "forbidden", "message": "..." }` |
| `404` | Farm/sample/lab not found | `{ "error": "not_found", "message": "..." }` |
| `422` | Invalid status transition | `{ "error": "validation_error", "message": "...", "details": {...} }` |
| `429` | Rate limited | `{ "error": "rate_limited", "retry_after": 30 }` |

### Required: Consistent Error Format
```json
{
  "error": "error_code",
  "message": "Human-readable description",
  "details": {}
}
```
The desktop parses `error` (code) and `message` for display. Inconsistent error formats make debugging difficult.

---

## 5. Existing Sync Endpoints — Confirmation Needed

The desktop currently calls these sync endpoints. Please confirm they accept **Bearer JWT auth** (not just ApiKey):

| Endpoint | Method | Current Auth |
|----------|--------|-------------|
| `/sync/delta` | GET | ApiKey ✅, JWT ❓ |
| `/sync/push` | POST | ApiKey ✅, JWT ❓ |
| `/sync/presigned-url` | POST | ApiKey ✅, JWT ❓ |
| `/upload/chunked/*` | POST/PATCH | ApiKey ✅, JWT ❓ |

**Action needed:** Ensure all sync endpoints accept `Authorization: Bearer <token>` in addition to `Authorization: ApiKey <key>`.

---

## 6. Data Model Additions

### `samples` table
New columns needed (if not already present):

| Column | Type | Description |
|--------|------|-------------|
| `farm_id` | UUID FK | Links sample to a farm |
| `organization_id` | UUID FK | Links sample to an org |
| `lab_status` | ENUM(`pending`, `in_progress`, `complete`) | Lab processing status |
| `processing_lab_id` | UUID FK | Lab that is processing this sample |
| `lab_received_at` | TIMESTAMP | When lab acknowledged the sample |
| `lab_completed_at` | TIMESTAMP | When lab finished processing |

### `labs` table (new)

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID PK | Lab identifier |
| `user_id` | UUID FK | Owner (lab operator) |
| `name` | VARCHAR | Lab display name |
| `location` | VARCHAR | Lab physical location |
| `capabilities` | JSONB | What the lab can do |
| `device_info` | JSONB | Desktop device metadata |
| `registered_at` | TIMESTAMP | Registration timestamp |
| `status` | ENUM(`active`, `inactive`) | Lab status |

---

## 7. Implementation Priority

| Priority | Endpoint | Blocking? |
|----------|----------|-----------|
| **P0 — Critical** | Confirm JWT auth on `/sync/delta`, `/sync/push` | Yes — 403 errors currently block sync |
| **P1 — High** | `GET /me/organizations` | Yes — farm switcher needs it |
| **P1 — High** | `GET /farms/:farmId/samples?lab_status=pending` | Yes — incoming samples workflow |
| **P2 — Medium** | `PATCH /samples/:sampleId/lab-status` | Needed for lab accept/complete flow |
| **P2 — Medium** | `GET /me/profile` | Needed for plan gating, lab identity |
| **P3 — Low** | `POST /labs/register` | Can be deferred; desktop works without formal lab registration |
| **P3 — Low** | `GET /labs/:labId/stats` | Nice to have |

---

## 8. Questions for Cloud Team

1. **JWT on sync endpoints:** Do `/sync/delta` and `/sync/push` currently accept `Authorization: Bearer <token>`? This is the most likely cause of 403 errors.
2. **Organization/farm model:** Is there an existing `organizations` or `farms` table? What's the current data model for multi-tenancy?
3. **Plan field:** Where is the user's subscription plan stored? Is it in Supabase `app_metadata` or a separate `subscriptions` table?
4. **Farm-scoped samples:** Does the `samples` table already have a `farm_id` column?
5. **Webhook/realtime:** Should the desktop subscribe to Supabase Realtime for new incoming samples, or poll `GET /farms/:farmId/samples`?
6. **RBAC:** What role/permission model is in place? The desktop needs to know if a user can read samples for a farm vs. update lab status.
7. **Timeline:** What's a realistic timeline for P0 (JWT on sync) and P1 (organizations endpoint)?

---

*Generated by DeepSoilAI Desktop — Phase 4 Multi-Farm Lab Implementation*
*Date: July 2025*
