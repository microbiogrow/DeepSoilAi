# Phase 3 Start: Write Sync & Reconciliation

Goal: Enable desktop-to-cloud writes with conflict detection, finalize alignment for frames/media, and prepare production mirroring.

## Objectives
- Write sync client: queue local changes (samples, slides, frames, media metadata) and push via API.
- Conflict detection: implement 409 on stale write (version or `updatedAt` check), client retries with merge.
- Reconciliation: close gaps in frames/media alignment; surface actionable hints and auto-fix helpers.
- Production mirroring: mirror `/sync/delta` and write endpoints in production backend.
- Observability: add metrics and logs for sync attempts, conflicts, and resolution outcomes.

## API Work
- `POST /api/v1/sync/changes`: accept batches of created/updated/deleted records (with `version`/`updatedAt`).
- `GET /api/v1/sync/delta`: already defined; ensure compatibility with write side.
- Error codes: `STALE_WRITE`, `VALIDATION_ERROR`, `CONFLICT_DETECTED`.

## Desktop Client
- Change queue: local table `sync_outbox` (id, type, op, payload, version, createdAt, retries).
- Sync worker: periodic push, backoff on failure, mark success, retry conflicts.
- Conflict UI: show unresolved conflicts with suggested actions.

## Reconciliation Extensions
- Grid coverage: detect missing frames per slide and suggest capture plan.
- Orphan media: list media without frames; add quick fix (create minimal frame).
- Integrity checks: cross-validate counts and IDs; warn on duplicates.

## Production Tasks
- Add write sync endpoints to backend; protect with auth.
- Nginx routes: expose `/api/v1/sync/*` over TLS.
- Rolling deploy & smoke tests using curl and script.

## Milestones
- M1: Outbox + worker + basic POST `/sync/changes` (mock backend).
- M2: 409 stale write handling, conflict resolution.
- M3: Reconciliation hints + quick fixes in UI.
- M4: Mirror to production, monitoring, and final polish.
