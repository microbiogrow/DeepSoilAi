# DeepSoil.ai Production Security & Deployment Overview

_Last updated: 2026-01-18_

## 1. High-Level Architecture

- **Frontend**: Next.js App Router application (`frontend-prod` service) running on port 3000.
- **Backend**: Express-based API (`backend-prod` service) running on port 8000.
- **Reverse Proxy**: NGINX vhost for `deepsoil.ai` and `www.deepsoil.ai`.
- **Network**: Both services are attached to an external Docker network `shared-network`.

### Services (docker-compose)

See [docker-compose.yml](docker-compose.yml).

- **frontend-prod**
  - Image: `ghcr.io/microbiogrow/deepsoilfrontendv4:latest`
  - Ports: `3000:3000` (host → container)
  - Environment:
    - `NODE_ENV=production`
    - `NEXT_TELEMETRY_DISABLED=1`
    - `NEXT_PUBLIC_SITE_URL=https://www.deepsoil.ai`
    - `PORT=3000`
    - `INTERNAL_BACKEND_API_URL=http://backend-prod:8000`
  - Network: `sharednet`

- **backend-prod**
  - Image: `ghcr.io/microbiogrow/deepsoilbackendv4:latest`
  - Ports: **none exposed on host** (see security notes below)
  - Environment:
    - `NODE_ENV=production`
    - All sensitive values (e.g. `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `PORT`) loaded via `.env`.
  - Network: `sharednet`

## 2. NGINX Routing

Active vhost: `/etc/nginx/sites-available/deepsoil.ai` (symlinked from `sites-enabled`).

Key behavior:

- `location /` → `http://127.0.0.1:3000`
- `location /api/auth/` → `http://127.0.0.1:3000`
- `location /api/diagnostics/` → `http://127.0.0.1:3000`
- `location /api/` → `http://127.0.0.1:3000`

**Implication**: All `/api/*` requests now hit the Next.js frontend first, not the backend directly.

## 3. Auth & Request Flow

### 3.1 User Authentication

- Supabase manages user auth; tokens are stored in HTTP-only cookies.
- Next.js middleware (`frontendv4/src/middleware.ts`) uses `createServerClient` to:
  - Validate the user on each request.
  - Redirect unauthenticated users hitting protected routes to `/login`.
  - Redirect authenticated users away from `/login`/`/signup` to `/account-overview`.

### 3.2 Secure Backend Proxying

- NGINX forwards all `/api/*` to the frontend (port 3000).
- Middleware behavior for `/api/*` (excluding auth/diagnostics):
  - Extracts Supabase auth cookie (`sb-*-auth-token`).
  - Parses the JSON payload to obtain the access token.
  - Proxies the request to `INTERNAL_BACKEND_API_URL` (`http://backend-prod:8000`) and injects `Authorization: Bearer <token>`.
- Backend middleware (`deepsoilbackendv4/src/middleware/authenticateToken.ts`):
  - Validates the JWT with `SUPABASE_JWT_SECRET`.
  - Attaches `req.user` and enforces auth for protected routes.

## 4. Diagnostics & Health

### 4.1 Auth Health Endpoint

- Frontend exposes `/api/diagnostics/auth-health`.
- It reports:
  - `env`: `NODE_ENV`, `INTERNAL_BACKEND_API_URL`.
  - `supabase`: `userOk`, `sessionOk`.
  - `serverToken`: whether a server-side token is available.
  - `backend`:
    - `url`: target URL used (e.g. `http://backend-prod:8000/api/users/me`).
    - `reachable`: boolean.
    - `status`: HTTP status from backend.
    - `profileOk`: whether profile data was successfully fetched.

### 4.2 Recent Verified Output

From production curl:

- `INTERNAL_BACKEND_API_URL = "http://backend-prod:8000"` (as seen inside `deepsoil_frontend_prod`).
- Backend `/api/users/me` reachable via proxy with `status: 200` and `profileOk: true`.

## 5. Current Security Posture

### 5.1 Network & Exposure

- Backend API is **not** exposed on any public host port.
- Only NGINX and the frontend container access the backend via Docker network `shared-network`.
- All internet-facing API calls go to `/api/*` on the frontend, then to the backend.

### 5.2 Token Handling

- Supabase tokens are stored in HTTP-only cookies.
- Tokens are only read and forwarded server-side by Next.js middleware.
- Backend never relies on client-supplied tokens from browser JS.

### 5.3 Defense-in-Depth

- NGINX → frontend → backend pattern ensures:
  - Clients cannot easily bypass auth middleware.
  - Backend surface is not directly reachable from the internet.
  - Diagnostics provide a simple, auditable view of auth and backend health.

## 6. Remaining Hardening Tasks

These are important for a fully "buttoned up" production posture but are not currently blocking basic functionality.

1. **Stabilize production login/auth flow**
   - Ensure robust handling of:
     - Expired or invalid Supabase sessions.
     - Timeouts and fallback paths for `/api/auth/session` (e.g., to `/api/users/me`).
   - Avoid any redirect loops or hangs by enforcing explicit timeouts and error states.

2. **Finalize diagnostics and timeouts**
   - Confirm all critical auth and data fetch paths use explicit timeouts (e.g., 5s) with clear error UIs.
   - Keep `/api/diagnostics/auth-health` and SSR diagnostics page up-to-date with any new envs.

3. **Inventory and enforce backend entry points**
   - Maintain the invariant that:
     - All browser-visible APIs use relative `/api/...` URLs.
     - All server-side backend calls go through helpers that use `INTERNAL_BACKEND_API_URL`.
  - A dedicated guard script in `frontendv4` (`npm run guard:backend`) scans `src/` for hard-coded backend hosts (`backend-dev`, `backend-prod`) and `:8000` ports and fails CI/local checks if any are found.
  - `frontendv4`'s `test:ci` script runs both Jest and this guard, so pull requests cannot introduce new direct backend URLs.

4. **Operational Hardening**
   - Add NGINX rate limits and basic WAF-style protections on sensitive paths.
   - Tighten HTTP security headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options) if not already configured.
   - Centralize logs and alerts for:
     - Spikes in 401/403 or 5xx responses.
     - Repeated failed login attempts.

5. **Process & Governance**
   - Maintain a simple Production Release Checklist:
     - `docker compose pull` and `docker compose up -d`.
     - `docker exec ... env | grep INTERNAL_BACKEND_API_URL`.
     - `curl https://www.deepsoil.ai/api/diagnostics/auth-health` sanity check.
     - Smoke test login + key dashboard flows.
   - Keep a short "Security Changes Log" for investor and auditor transparency (e.g., when backend ports were closed, when `/api` routing was consolidated, etc.).

## 7. Investor-Ready Summary

- The backend API is no longer accessible directly from the public internet; all access flows through a hardened frontend and NGINX.
- Authentication is handled via Supabase with HTTP-only cookies; JWTs are only used server-side.
- A dedicated diagnostics endpoint confirms at a glance that auth, environment, and backend connectivity are correctly configured.
- Remaining work is focused on operational hardening and ongoing governance, not on fundamental architectural changes.
