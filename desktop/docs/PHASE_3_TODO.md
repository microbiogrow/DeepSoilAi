# Phase 3 TODOs — Write Sync, Conflicts, Reconciliation

This list captures concrete tasks for Phase 3. It mirrors the in-editor TODO tracker and adds brief acceptance notes.

## Scope
- Write-side synchronization from desktop to cloud
- Conflict detection, surfacing, and resolution workflow
- Alignment quick fixes to reduce drift
- Preparation to mirror write endpoints to production

## Tasks
1. Sync writes for frames/media
   - Extend outbox enqueue paths to frames and media metadata operations.
   - Worker payloads cover samples, slides, frames, and media.
   - Acceptance: Outbox contains items for all entity types; worker pushes them.

2. Outbox UI controls
   - View queue, manually flush, retry failed items, cancel/reschedule.
   - Acceptance: UI reflects realtime queue status and actions succeed.

3. Sync changes OpenAPI
   - Add docs/SYNC_CHANGES_OPENAPI.yaml for POST /api/v1/sync/changes.
   - Include examples and error responses (409 conflicts, 400 validation).
   - Acceptance: Documented schemas align with mock API and desktop payloads.

4. Conflict UI enhancements
   - Diff viewer and merge suggestions (server vs client).
   - Acceptance: Users can choose per-field resolution with preview.

5. Reconciliation quick fixes
   - Create frames for orphan media; helper to capture missing grid plan.
   - Acceptance: Alignment metrics improve after applying fixes.

6. Production mirroring prep
   - Backend tasks and Nginx routes for write endpoints; rollout checklist.
   - Acceptance: Staging plan ready with risk mitigations.

7. Monitoring & metrics
   - Logs/metrics for sync attempts, conflicts, resolutions; simple dashboard.
   - Acceptance: Operators can see rates and drill into failures.

8. Update verification scripts
   - Extend scripts/verify-endpoints.sh to include POST /sync/changes.
   - Cover 200 OK and 409 conflict paths.
   - Acceptance: Script exits non-zero on failures; prints concise summaries.

9. Auth & CORS for writes
   - Define auth (JWT or API key) and CORS headers for write endpoints.
   - Acceptance: Desktop can write with auth; unauthorized attempts fail with 401/403.

## Notes
- Keep edits minimal and focused; avoid changing unrelated modules.
- Follow existing TypeScript style across main/renderer.
- Document any new IPC channels in preload and index.
