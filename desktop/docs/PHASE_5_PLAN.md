# Phase 5: Production Rollout Plan

Date: 2026-02-03

## Goals
- Mirror write-sync and monitoring to production behind Nginx/TLS.
- Ensure secure auth, correct CORS, and observability.
- Validate end-to-end behavior under real conditions.

## Scope
- Routes: `/api/v1/sync/delta`, `/api/v1/sync/changes`, storage endpoints.
- Auth: bearer token (JWT/opaque), expiry/refresh policy.
- CORS: origin whitelist, allow `Authorization`, `Content-Type`.
- Nginx: reverse proxy + `client_max_body_size`, timeouts, gzip.
- Observability: structured logs + metrics; dashboard feed; alerts.

## Tasks
1. Configure Nginx
   - Proxy `/api/v1` to backend.
   - Set `client_max_body_size 25m`.
   - Enable HTTP/2 + TLS; strict security headers.
2. Auth & Tokens
   - Issue tokens via login route; validate on write endpoints.
   - Expiry and refresh logic (12h dev → production policy).
3. CORS
   - Allow `Authorization` and required methods/headers.
   - Restrict origins to desktop app and admin domains.
4. Observability
   - Structured logs for sync changes/delta, auth failures, server errors.
   - Metrics: accepted counts, conflicts, latencies.
   - Monitoring endpoint (read-only) and dashboard wiring.
5. Verification
   - Health: `/api/v1/health`.
   - Storage: signed download/presigned upload/proxy upload.
   - Sync: delta pagination; write success; 409 conflict.
   - Monitoring: events and counters visible.
6. Rollout
   - Stage in dev, then canary in prod.
   - Backout: disable write-sync endpoints, rollback config.

## Acceptance Criteria
- All endpoints reachable and secured under `https://api.deepsoil.ai/api/v1`.
- Auth enforced for write endpoints; unauthorized attempts return 401/403.
- Monitoring dashboard shows production events within 5–10s.
- Test cases pass for success and conflict flows.
