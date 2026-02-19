# Cloud Auth Alignment

Objective: Ensure DeepSoilAI Desktop can reliably upload samples, slides, and media to the cloud by aligning authentication across environments.

## Supported Auth Modes

## Contract (Pick One or Support Both)
  - Header: `X-API-Key`
  - Scope: Write access to current tenant/project
  - Rotation: Supported via admin portal or SRE process
  - Error codes: `401 UNAUTHORIZED` (missing/invalid), `403 FORBIDDEN` (revoked)
  - Header: `Authorization: Bearer <token>`
  - Issuer: Supabase project at `VITE_SUPABASE_URL`
  - Audience: As configured by backend (e.g., `authenticated` role)
  - Error codes: `401 UNAUTHORIZED`, body `{ "error": "INVALID_TOKEN" }`

## Provisioning Steps (Cloud Team)
1. Decide primary auth: API key or Supabase JWT (or both).
2. If API key:
   - Create a production API key for the desktop account/tenant.
   - Share securely with desktop app operators.
   - Enable audit + rotation procedures.
3. If JWT:
   - Confirm backend validates tokens from the target Supabase project.
   - Share accepted issuer/audience and required claims.

## Desktop App Configuration
- API Key
  - Paste at runtime: Monitoring → "Set API Key" (no restart required).
  - Persist optionally: add `API_KEY=<key>` or `VITE_API_KEY=<key>` to `.env.local`.
- JWT
  - Sign in via Login. The app stores `authToken` and sends `Authorization: Bearer`.
  - Ensure `VITE_SUPABASE_URL` matches backend’s expected issuer.

## Validation
- Health
  - `curl -i https://api.deepsoil.ai/api/v1/health` → expect reachable (200/401).
- API Key
  - `curl -s -o /dev/null -w "%{http_code}\n" -X POST https://api.deepsoil.ai/api/v1/sync/changes -H "Content-Type: application/json" -H "X-API-Key: YOUR_KEY" --data '{"created":[],"updated":[],"deleted":[]}'` → expect `200/204`.
- JWT
  - Sign in, then: `curl -s -o /dev/null -w "%{http_code}\n" -X POST https://api.deepsoil.ai/api/v1/sync/changes -H "Content-Type: application/json" -H "Authorization: Bearer <TOKEN>" --data '{"created":[],"updated":[],"deleted":[]}'` → expect `200/204`.

## Acceptance Criteria
- Desktop outbox sends with valid auth and receives `200/204`.
- Monitoring shows zero Auth Errors after flush.
- New samples/slides/media appear in cloud and reconcile back if needed.

## Notes
- The app sends both headers when available; backend may accept either.
- For JWT-only setups, mismatched Supabase projects will cause `INVALID_TOKEN`. Align `VITE_SUPABASE_URL` or update backend validation.

## API Key vs JWT

Desktop may use either API key or JWT depending on the route and deployment environment.

### API Key Scopes

- Keys can be provisioned with limited scopes. As of 2026-02-05, default keys include `sync` scope only.
- Calls to `/api/v1/storage/*` and `/api/v1/monitor/*` with an API key that lacks the corresponding scopes will return `403 INSUFFICIENT_SCOPES`.
- Options:
  - Continue using JWT (`Authorization: Bearer <token>`) for these routes.
  - Request scope elevation via an admin change to include `storage` and/or `monitor` scopes.

### Desktop Behavior

- The app prefers JWT for storage and monitor routes when a JWT is available.
- For other routes (e.g., `/sync/*`), API key is preferred when present.
- Monitoring UI will display `insufficient scopes` on 403 to help diagnose configuration.
