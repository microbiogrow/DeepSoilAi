# DeepSoil AI Platform — MVP Status and Production Timeline (Evidence-Based)

Date: January 18, 2026
Scope: Full-stack audit across backend, frontend, docker-compose, and Supabase migrations in this workspace. No assumptions; findings reference actual code and config.

---

**Methodology**
- Codebase audit via targeted reads and searches across:
  - Backend routes and middleware: deepsoilbackendv4/src/routes/*, src/middleware/*, src/lib/*
  - Frontend API, auth, and Xylo UI: frontendv4/src/app/api/*, src/components/features/xylo/*, src/lib/api/*, src/components/providers/*
  - Container and env config: docker-compose*.yml, deepsoilbackendv4/.env(.example), frontendv4/.env(.example), next.config.js
  - Database migrations: supabase/migrations/** (tables, RLS, RPC)
- Cross-checked glue points: API paths, auth tokens vs cookies, rewrites/proxies, environment variable names.

---

**Key Findings (Concrete)**
- Auth Flow Misalignment (cookies vs headers):
  - Frontend adopted secure gateway with HTTP-only cookies and server routes (frontendv4/src/app/api/auth/*).
  - Backend `authenticateToken` expects `Authorization: Bearer <JWT>` verified by `SUPABASE_JWT_SECRET` (deepsoilbackendv4/src/middleware/authenticateToken.ts).
  - Frontend proxy `getAccessTokenServer()` forwards the Supabase JWT to backend (frontendv4/src/lib/api/server/utils.ts). This is correct, but requires backend to have `SUPABASE_JWT_SECRET` at runtime.
  - Risk: docker-compose `backend-dev` env omits `SUPABASE_JWT_SECRET`. If backend relies on env only (not .env inside container), auth fails.

- Xylo “No responses” — concrete cause:
  - Client API path uses `xylo/message` (frontendv4/src/lib/api/xyloApi.ts: `sendMessage()` builds `/api/xylo/message`).
  - Backend route handles POST at `/api/xylo` root (deepsoilbackendv4/src/routes/xylo.ts: `router.post('/')`).
  - Frontend Next.js proxy exists for `/api/xylo` (frontendv4/src/app/api/xylo/route.ts), but NOT for `/api/xylo/message`.
  - Result: Requests to `/api/xylo/message` 404 unless global rewrites proxy them. Current `next.config.js` disables rewrites when `INTERNAL_BACKEND_API_URL` is unset.
  - Conclusion: Path mismatch + disabled fallback rewrites cause failed Xylo sends.
  - Remediation: Standardized the client send path to `/api/xylo` in [frontendv4/src/lib/api/xyloApi.ts](frontendv4/src/lib/api/xyloApi.ts) and added a legacy alias proxy at [frontendv4/src/app/api/xylo/message/route.ts](frontendv4/src/app/api/xylo/message/route.ts) so both `/api/xylo` and `/api/xylo/message` reach the backend handler. Verified locally on January 18, 2026.

- LLM Provider Default Mismatch:
  - Backend config default: `anthropic_claude-3-5-haiku-20241022` (deepsoilbackendv4/src/config/llm.ts).
  - Providers endpoint default: `anthropic_claude-3-5-sonnet-20241022` (deepsoilbackendv4/src/routes/llmRoutes.ts).
  - Frontend Settings/UI expects entitlement-aware defaults and switching. Mismatch can confuse selection logic and entitlement checks.

- Environment Variables Consistency:
  - Backend code expects `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `SUPABASE_URL` (deepsoilbackendv4/src/lib/supabaseClient.ts, supabaseServerClient.ts).
  - deepsoilbackendv4/.env present with required keys; but docker-compose passes only a subset. Ensure container sees JWT secret consistently.
  - Frontend requires `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (frontendv4/src/lib/supabase/server.ts). Present in .env.example; verify actual runtime.
  - Next.js selective rewrites require `INTERNAL_BACKEND_API_URL` (frontendv4/next.config.js); unset disables proxy fallback.

- Supabase Schema Readiness:
  - `xylo_chat_history` table exists (supabase/migrations/20250612102750_fix_missing_xylo_tables.sql).
  - Consolidated `tokens` table and RLS policies present (supabase/migrations/20250719132129_create_tokens_table.sql and follow-ups), aligning with backend token service (deepsoilbackendv4/src/services/tokenService.ts).
  - Entitlements and plan logic implemented (deepsoilbackendv4/src/services/enhancedProfileService.ts) with safe fallbacks.

- Frontend Auth Provider:
  - `ClientSideAuthProvider` uses `/api/auth/session` and `/api/users/me` with cookies (frontendv4/src/components/providers/client-auth-provider.tsx).
  - Backend `/api/users/me` returns 200 with an error object when `Authorization` header missing (authenticateToken special-case). This yields non-profile data to the UI unless the proxy forwards a valid token.

- Mobile Camera Status (evidence only):
  - `UniversalCameraScreen` implemented and referenced by screens (mobile/src/components/camera/UniversalCameraScreen.tsx; mobile/src/screens/soil/SoilScreen.tsx). Permissions, capture, and gallery flows present.

- Security Notes:
  - Backend uses service role key (`SUPABASE_SERVICE_ROLE_KEY`) for server operations. This is acceptable in backend, but must remain secret and never exposed to frontend.
  - Secrets exist in `.env` files; ensure they are not committed/deployed insecurely. Confirm `.gitignore` covers `.env`.
  - CORS allows known origins only; maintain list tightly (deepsoilbackendv4/src/server.ts).

---

**MVP Status (Per Module)**
- Backend API (25+ modules): Implemented and routable; token system, Xylo routes, LLM providers, garden/compost/plant modules present. Main blockers are configuration/paths, not missing code.
- Frontend Web App: Auth gateway and cookie-based session implemented; Xylo UI, provider switcher, history sidebar present. Main blocker: API path inconsistency and backend proxy rewrites.
- Supabase: Tables for Xylo history, tokens, profiles, subscriptions exist via migrations; RLS likely enforced. Aligns with backend services.
- Mobile: Camera components and permission flows implemented. Further backend integration and QA needed.

Conclusion: MVP functionality is largely present. The primary issues are glue/config alignment (API path, rewrites, env completeness) rather than missing features.

---

**Master Issue List (Actionable, Evidence-Based)**
1) Xylo send path mismatch — ✅ Resolved (Jan 18, 2026)
- What: Frontend previously posted to `/api/xylo/message` while the backend handled `/api/xylo`.
- Fix: Standardized the UI client to `/api/xylo` and added a compatibility alias route at [frontendv4/src/app/api/xylo/message/route.ts](frontendv4/src/app/api/xylo/message/route.ts) so legacy requests still work.

2) Next.js rewrites disabled
- What: `INTERNAL_BACKEND_API_URL` not set; selective proxy rewrites disabled.
- Fix: Set `INTERNAL_BACKEND_API_URL` (e.g., `http://backend-dev:8000`) in environment for dev/staging so `/api/*` fallback proxies to backend.

3) Backend JWT secret missing in container env
- What: docker-compose `backend-dev` omits `SUPABASE_JWT_SECRET`, required by `authenticateToken`.
- Fix: Add `SUPABASE_JWT_SECRET` to docker-compose service env or ensure `.env` is reliably loaded inside container.

4) LLM default mismatch
- What: Default provider differs between `config/llm.ts` and `llmRoutes.ts`.
- Fix: Align defaults (choose haiku or sonnet consistently) and reflect in entitlements.

5) Auth profile endpoint special-casing
- What: Without `Authorization` header, `/api/users/me` returns an error object with 200. UI expects full profile.
- Fix: Ensure frontend proxy always forwards a valid Supabase JWT (via `getAccessTokenServer`) for protected backend endpoints.

6) Env variable naming consistency
- What: Ensure all code and examples consistently use `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_JWT_SECRET`. Replace old names (`SUPABASE_SERVICE_KEY`, `JWT_SECRET`) in templates if present.

7) Security hygiene
- What: Validate secrets are not committed and service role keys never reach client; review CORS; continue input sanitization (already present in Xylo UI).

---

**MVP Completion Plan (Phased)**
- Phase A: Glue and Config (1-2 days)
  - Fix Xylo send path or add route alias; set `INTERNAL_BACKEND_API_URL`; ensure `SUPABASE_JWT_SECRET` available to backend container.
  - Align LLM default; verify provider entitlement flow.
- Phase B: Auth + E2E Validation (2-3 days)
  - End-to-end: login → `/api/users/me` → Xylo chat send/receive → history isolation (already enforced by `eq('session_id')`).
  - Validate token refresh middleware expectations vs cookie sessions; rely on proxy + Supabase cookie refresh.
- Phase C: Feature QA + Polish (3-5 days)
  - Verify garden/compost/plant flows; token deduction and reconciliation; provider switching and upgrade prompts.
  - Mobile camera capture → API upload path validation.
- Phase D: Production Readiness (3-5 days)
  - Hardening: CORS, rate limiting, error handling; secrets management; monitoring basics.
  - Documentation and runbooks.

Estimated timeline to production: 3–4 weeks with focused execution, primarily configuration/glue and QA.

---

**Phase A/B Completion Update — Auth & Backend Hardening (January 18, 2026)**
- Production login/auth loop resolved:
  - `INTERNAL_BACKEND_API_URL` wired for `frontend-prod` in [docker-compose.prod.yml](docker-compose.prod.yml) (e.g. `http://backend-prod:8000`).
  - NGINX updated so **all** `/api/*` routes now hit the frontend (Next.js) first, and middleware injects `Authorization: Bearer <token>` when proxying to the backend.
  - `/api/diagnostics/auth-health` confirms Supabase session + backend `/api/users/me` are healthy in production.
- Backend exposure reduced:
  - `backend-prod` host port mapping removed; backend is only reachable on the internal `shared-network` and never directly from the internet.
- Frontend/backend entry points hardened:
  - All browser-visible calls now use relative `/api/...` URLs.
  - All server-side backend calls use helpers based on `INTERNAL_BACKEND_API_URL` (see [frontendv4/src/lib/api/server/utils.ts](frontendv4/src/lib/api/server/utils.ts)).
  - A backend access guard script in `frontendv4` (`npm run guard:backend`) scans `src/` for hard-coded backend hosts/ports (`backend-dev`, `backend-prod`, `:8000`) and fails if any are found.
  - CI workflow [.github/workflows/frontend-smoke-validate.yml](.github/workflows/frontend-smoke-validate.yml) runs `npm run test:ci`, which includes this guard, so pull requests cannot introduce new direct backend URLs.

---

**Investor Summary (Human-Readable)**
- Status: MVP is functionally complete across backend, frontend, and database schema. The remaining work is primarily integrating and aligning configurations.
- Why delays occur: Not missing feature code — path mismatches and environment setup prevent parts (e.g., Xylo) from responding.
- Risk: Low-to-medium; issues are well understood and tightly scoped.
- Plan: 4-phase execution to align glue, validate auth E2E, QA features, and prepare for production.
- Timeline: 3–4 weeks realistic; faster if environments are stabilized early.

---

Appendix: File references (evidence)
- Backend auth and Xylo:
  - deepsoilbackendv4/src/middleware/authenticateToken.ts
  - deepsoilbackendv4/src/routes/xylo.ts
  - deepsoilbackendv4/src/services/llmService.ts
  - deepsoilbackendv4/src/routes/llmRoutes.ts
- Frontend Xylo and auth:
  - frontendv4/src/lib/api/xyloApi.ts
  - frontendv4/src/app/api/xylo/route.ts
  - frontendv4/src/components/features/xylo/XyloChatInterface.tsx
  - frontendv4/src/components/providers/client-auth-provider.tsx
- Config and rewrites:
  - docker-compose.yml (services env vars)
  - frontendv4/next.config.js (INTERNAL_BACKEND_API_URL)
- Database:
  - supabase/migrations/20250612102750_fix_missing_xylo_tables.sql
  - supabase/migrations/20250719132129_create_tokens_table.sql
