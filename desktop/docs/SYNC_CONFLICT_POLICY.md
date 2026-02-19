# Sync Conflict & Tombstone Policy

**Date:** 2026-02-03

## Objectives
- Define deterministic rules for resolving concurrent edits across desktop and cloud.
- Ensure safe deletion with tombstones and predictable reconciliation.

## Versioning Model
- **Record fields:** `id`, `type`, `version`, `updatedAt`, `deletedAt?`, `data`.
- **Version:** monotonically increasing integer per record; increment on each write.
- **Clock:** server assigns `updatedAt` (ISO 8601). Desktop keeps local `lastSyncedAt`.

## Conflict Resolution
- **Primary rule:** Last-Write-Wins (LWW) by `(version, updatedAt)`.
  - Prefer higher `version`.
  - If equal `version`, prefer latest `updatedAt`.
- **Mergeable fields:** For structured metadata (e.g., tags), optionally merge sets when safe. Otherwise, apply LWW.
- **Rejected writes:** If client writes with stale `version`, return `409 CONFLICT` including latest server record.

## Tombstones (Soft Delete)
- **Creation:** On delete, emit a tombstone `{ id, type, deletedAt }` and retain server-side tombstone.
- **Retention:** Keep tombstones for **30 days** (configurable). After retention, hard-delete.
- **Visibility:** Delta endpoint includes tombstones so clients can mark local records deleted.
- **Recreate after delete:** New create with same `id` resets `version=1`, clears `deletedAt`.

## Delta Sync Semantics
- **Endpoint:** `GET /api/v1/sync/delta?since&cursor&limit`.
- **Categories:** `created[]`, `updated[]`, `tombstones[]`.
- **Pagination:** Use `cursor` (opaque timestamp or token) and `hasMore`.
- **Ordering:** Server orders by internal log timestamp; clients apply categories independently.

## Client Reconciliation (Desktop)
1. Fetch deltas (`since` or `cursor`).
2. For each `created`:
   - Insert if not exists; else treat as `updated` using LWW.
3. For each `updated`:
   - Compare local `(version, updatedAt)`; if server wins, apply.
   - If client wins (rare), queue an upsync write with latest data.
4. For each `tombstone`:
   - Mark local record deleted; suppress display.
   - If local has unsynced changes, resolve per product policy (most often discard).
5. Persist `lastSyncedCursor` for next delta.

## Errors & Status Codes
- `400 INVALID_REQUEST`: malformed params.
- `409 CONFLICT`: stale client `version` on writes.
- `422 UNPROCESSABLE_ENTITY`: validation errors.
- `500 INTERNAL_ERROR`: unexpected server error.

## Notes
- LWW is pragmatic and predictable for this phase. Future phases can adopt CRDTs or field-level merges where valuable.
- Tombstone retention ensures safe multi-client deletion propagation without permanent data loss during typical sync windows.
