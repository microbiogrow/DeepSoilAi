# Production Mirroring Prep — Write Sync + Auth/CORS

This checklist outlines steps to mirror the write-sync capability from mock to production, including auth and CORS.

## Backend (API server)
- Routes:
  - `POST /api/v1/sync/changes` (protected)
  - `POST /api/v1/auth/login` (if using local auth) or external provider (OIDC/Supabase Auth)
- Auth:
  - Choose JWT (preferred) or opaque token.
  - Validation middleware: reject when missing/invalid; issue 401/403 accordingly.
  - Token TTL ~12h; support refresh or re-login.
  - Logging: record userId, IP, requestId, entity counts.
- CORS:
  - Allow methods: `GET, POST, DELETE, OPTIONS`.
  - Allow headers: `Content-Type, Authorization`.
  - Origin: `deepsoil.ai` desktop app loads via file:// in Electron; for HTTP tests allow `*` or specific origins.
- Nginx:
  - Add location `^~ /api/v1/sync/changes` → upstream node container.
  - Ensure `client_max_body_size` >= 25m.
  - Pass through `Authorization` header.
  - TLS enabled; HSTS maintained.
- Monitoring:
  - Emit counters: accepted.created/updated/deleted.
  - Emit conflicts count and details (rate, types).
  - Error rates and latencies.

## Desktop App
- Token management:
  - Login screen stores token in localStorage; sets main process token via IPC.
  - On startup, read token and set IPC; show status in Login page.
- Outbox worker:
  - Include `Authorization: Bearer <token>` header when present.
  - Handle 401/403 → surface sign-in required.
- UI:
  - Optional badge in sidebar to display signed-in state.

## Testing
- Expand `scripts/verify-endpoints.sh`:
  - Production: confirm `/sync/changes` returns 401 without token.
  - With token: simulate minimal payload (200) and stale (409).
- Curl examples:
  - Add auth header examples for write endpoints.

## Rollout Checklist
- Staging environment mirrors routes.
- Validate Nginx config with test payloads.
- Rate-limit write endpoints and add request size caps.
- Security review: logs redact sensitive fields.
- Backups: change-log and entities snapshots enabled.
