Server Debug Checklist (XYLO no response)

Note: Streaming status has been integrated. See the new section below and the detailed addendum [XYLO_Streaming_Status_2026-01-29.md](XYLO_Streaming_Status_2026-01-29.md).
- Verify backend container env:

```bash
docker compose -f /var/www/deepsoil-current/docker-compose.yml exec backend-prod env | grep -E 'XYLO|OPENAI|OLLAMA|DEFAULT|PROVIDER'
sudo grep -E 'OPENAI|XYLO_ENABLE_PROVIDER_FALLBACK' /var/www/deepsoil-current/.env
```

- Ensure env is injected (if missing): backend service should include `env_file: .env` or explicit `environment:` entries; then redeploy.

- Optional: extend Ollama timeout if CPU is constrained:

```bash
echo "XYLO_OLLAMA_TIMEOUT_MS=90000" | sudo tee -a /var/www/deepsoil-current/.env
docker compose -f /var/www/deepsoil-current/docker-compose.yml up -d backend-prod
```
  - Backend now reads `XYLO_OLLAMA_TIMEOUT_MS` and defaults to 90s if unset.

- Keep model resident and limit generation length (reduces latency spikes):

```bash
echo "XYLO_OLLAMA_KEEP_ALIVE=10m" | sudo tee -a /var/www/deepsoil-current/.env
echo "XYLO_OLLAMA_NUM_PREDICT_DEFAULT=128" | sudo tee -a /var/www/deepsoil-current/.env
docker compose -f /var/www/deepsoil-current/docker-compose.yml up -d backend-prod
```
  - `XYLO_OLLAMA_KEEP_ALIVE` prevents unloading; `XYLO_OLLAMA_NUM_PREDICT_DEFAULT` caps default response length.

- Call backend health + chat endpoints to isolate frontend issues:

```bash
# Get backend port published to host (adjust service name/port if different)
docker compose -f /var/www/deepsoil-current/docker-compose.yml port backend-prod 3000

# From host, hit health
curl -s http://127.0.0.1:BACKEND_PORT/api/xylo/health/llm

# Minimal chat POST (adjust route to /api/xylo/chat if your backend uses that)
curl -s -X POST -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"Say hello"}]}' \
  http://127.0.0.1:BACKEND_PORT/api/xylo
```

- Confirm backend→Ollama chat works (already validated):

```bash
docker compose -f /var/www/deepsoil-current/docker-compose.yml exec backend-prod curl -s -H "Content-Type: application/json" \
  -d '{"model":"tinyllama","system":"You are helpful.","messages":[{"role":"user","content":"Say hello in one sentence!"}],"stream":false}' \
  http://ollama:11434/api/chat | head -c 500
```

- Inspect backend logs for errors:

```bash
docker compose -f /var/www/deepsoil-current/docker-compose.yml logs -n 200 backend-prod
```

- Verify running image/tag digest and restart if needed:

```bash
docker compose -f /var/www/deepsoil-current/docker-compose.yml images backend-prod
docker inspect $(docker compose -f /var/www/deepsoil-current/docker-compose.yml ps -q backend-prod) | jq '.[0].Config.Image'
docker compose -f /var/www/deepsoil-current/docker-compose.yml up -d backend-prod
```

- If fallback is enabled but still failing, confirm `OPENAI_API_KEY` is present in container env and the backend recognizes `XYLO_ENABLE_PROVIDER_FALLBACK=true` in logs.

# XYLO + Ollama + CI/CD Status (2026-01-29)

## Current State
- Ollama service is healthy; `tinyllama:latest` is present on the server.
- Backend `llmService` sends `system` at top-level to Ollama and restricts roles to `user`/`assistant`.
- Backend default provider is `ollama_tinyllama`; entitlements updated so free/beginner/pro/enterprise allow it.
- Backend Ollama adapter now:
  - Uses configurable timeout via `XYLO_OLLAMA_TIMEOUT_MS` (default 90s) and keeps `num_predict` modest (128) to reduce latency.
  - Adds one-time retry on socket hang-ups.
  - Fallback to other models if blob missing; provider-level fallback to OpenAI if enabled.
- Compose updated to parameterize image tags:
  - Backend: `ghcr.io/microbiogrow/deepsoilbackendv4:${BACKEND_TAG:-prod}`
  - Frontend: `ghcr.io/microbiogrow/deepsoilfrontendv4:${FRONTEND_TAG:-latest}`
- CI/CD:
  - Backend workflow in parent repo now auto-publishes on `main`/`staging` with tags (`latest`, `prod`, `staging`).
  - Frontend workflow added to auto-publish similarly.
  - Parent dispatcher workflows added to trigger builds in child repos on changes under `deepsoilbackendv4/**` and `frontendv4/**`.
  - Template repository_dispatch handlers added under child folders (to be copied into each repo).

## What’s Pending
- Parent repo secret `ORG_WORKFLOW_PAT` not set yet (required for dispatch to child repos).
- Server: pull latest backend image and restart; warm tinyllama; verify back→Ollama chat.
- Enable provider fallback (`XYLO_ENABLE_PROVIDER_FALLBACK=true`) + ensure `OPENAI_API_KEY` for immediate UI responsiveness if Ollama is slow.

## Action Checklist

### 1) CI/CD — Backend Repo (deepsoilbackendv4)
- Ensure backend repo has a root `.github/workflows` with:
  - Build + smoke validate (on push to `main`/`staging`).
  - Publish on `main`/`staging` with tags:
    - `latest` + `prod` on `main`
    - `staging` on `staging`
- Confirm `GITHUB_TOKEN` has `packages: write` and org SSO enabled for GHCR.

### 2) CI/CD — Frontend Repo (DeepSoilFrontEndv4)
- Ensure frontend repo has a root `.github/workflows` with:
  - Build (production target) + homepage smoke.
  - Publish on `main`/`staging` with tags (`latest`, `prod`, `staging`).
- Confirm `GITHUB_TOKEN` and org SSO for GHCR.

### 3) Parent Dispatcher (optional but recommended)
- In parent repo (this monorepo), add secret `ORG_WORKFLOW_PAT`:
  - PAT scopes: `repo`, `workflow`; enable org SSO.
- Workflows:
  - Triggers backend: `.github/workflows/dispatch-backend.yml`
  - Triggers frontend: `.github/workflows/dispatch-frontend.yml`
- Child repos: add repository_dispatch handlers:
  - Backend: copy `deepsoilbackendv4/.github/workflows/repository-dispatch.yml` to child repo.
  - Frontend: copy `frontendv4/.github/workflows/repository-dispatch.yml` to child repo.

### 4) Server — Pull + Restart
```bash
cd /var/www/deepsoil-current
# Pin tags if desired
export BACKEND_TAG=prod
export FRONTEND_TAG=latest
# Pull and restart
docker compose pull backend-prod frontend-prod
docker compose up -d backend-prod frontend-prod
# Tail logs
docker compose logs -f backend-prod
```

### 5) Warm Tinyllama
```bash
docker compose exec ollama ollama list
docker compose exec ollama ollama run tinyllama "Say hello"
```
- Purpose: reduce first-call latency and avoid timeouts.

### 6) Verify Backend→Ollama Connectivity
```bash
docker compose exec backend-prod curl -s http://ollama:11434/api/tags
docker compose exec backend-prod curl -s -H "Content-Type: application/json" \
  -d '{"model":"tinyllama","system":"You are helpful.","messages":[{"role":"user","content":"Say hello in one sentence!"}],"stream":false}' \
  http://ollama:11434/api/chat | head -c 500
```

### 7) Enable Provider Fallback (Optional Safety Net)
- In `/var/www/deepsoil-current/.env`:
```bash
echo "XYLO_ENABLE_PROVIDER_FALLBACK=true" >> .env
# Ensure you have OPENAI_API_KEY set
# echo "OPENAI_API_KEY=sk-..." >> .env
docker compose up -d backend-prod
```
- Outcome: UI avoids 500s by using OpenAI if Ollama is slow or unavailable.

Note: When fallback is disabled or the user has insufficient tokens, backend returns a friendly message instead of a 500 to prevent a “no response” UI.

### 8) UI Verification
- From the browser: send a chat message in XYLO; expect a 200 and a response.
- If error persists:
  - Check backend logs for `Ollama adapter error` with timeout messages.
  - Confirm tinyllama warm-up and `OLLAMA_HOST` reachability.
  - Keep fallback enabled temporarily.

## Key Files (in this monorepo)
- Backend adapter: [deepsoilbackendv4/src/services/llmService.ts](deepsoilbackendv4/src/services/llmService.ts)
- Compose tags: [docker-compose.prod.yml](docker-compose.prod.yml)
- Parent dispatchers:
  - Backend trigger: [.github/workflows/dispatch-backend.yml](.github/workflows/dispatch-backend.yml)
  - Frontend trigger: [.github/workflows/dispatch-frontend.yml](.github/workflows/dispatch-frontend.yml)
- Template handlers to copy to child repos:
  - Backend: [deepsoilbackendv4/.github/workflows/repository-dispatch.yml](deepsoilbackendv4/.github/workflows/repository-dispatch.yml)
  - Frontend: [frontendv4/.github/workflows/repository-dispatch.yml](frontendv4/.github/workflows/repository-dispatch.yml)
- Template READMEs clarifying nested workflows:
  - Backend: [deepsoilbackendv4/.github/workflows/README.md](deepsoilbackendv4/.github/workflows/README.md)
  - Frontend: [frontendv4/.github/workflows/README.md](frontendv4/.github/workflows/README.md)

## Quick Rollback/Pinning Strategy
- Use versioned tags (e.g., `v2026.01.29.1`) on publish; update server `.env` to pin `BACKEND_TAG`/`FRONTEND_TAG` to a known-good version.
- Keep `prod`/`latest` for steady-state; switch to versioned tags when chasing regressions.

## Success Criteria
- XYLO returns responses in UI consistently.
- Backend `/api/xylo/health/llm` reports `ok: true`.
- Direct backend→Ollama `/api/chat` returns assistant content.
- CI builds and pushes images on `main`/`staging` without manual intervention.
- Parent dispatcher can trigger child repo builds when subfolders change (after secret setup).

---

## Work Completed (Recap)
- Added Ollama service to compose with persistent volume, healthchecks, and optional model preloading.
- Implemented backend Ollama adapter in `llmService` with:
  - Top-level `system` prompt and role restriction to `user`/`assistant`.
  - Configurable timeout `XYLO_OLLAMA_TIMEOUT_MS` (default 90s).
  - Keep-alive and modest default output via `XYLO_OLLAMA_KEEP_ALIVE` and `XYLO_OLLAMA_NUM_PREDICT_DEFAULT`.
  - Retry-on-socket-hangup and graceful fallback behavior.
- Enabled provider fallback pathway (OpenAI) with affordability preflight and friendly UX message if fallback disabled/unaffordable.
- Defaulted free-tier users to local `tinyllama` model when available; verified backend→Ollama chat works in-container.
- CI/CD: auto-publish backend/frontend images to GHCR; added parent dispatch workflows; server-side auto-deploy plan via Watchtower/cron.
- Frontend: clarified model switcher UX to indicate free default and PRO upgrade requirement.

## Outstanding Tasks
- Per-plan max_tokens caps (backend route + dispatch logic) to improve latency and cost control.
- Prototype streaming responses (Ollama streaming → backend SSE/websocket → frontend incremental render).
- Set parent repo secret `ORG_WORKFLOW_PAT` to enable repository_dispatch triggers into child repos.

## Cloud-Only Rollback Checklist (Disable Local Ollama)
If we decide to run cloud providers only, follow these steps. No functional change applied yet — this is a ready-to-run checklist.

1) Compose files — disable Ollama services and dependency
- In production compose: [docker-compose.prod.yml](docker-compose.prod.yml)
  - Comment out services `ollama` and `ollama-init`.
  - In `backend-prod.environment`, remove or comment the `OLLAMA_HOST=http://ollama:11434` entry.
  - Ensure backend can start without Ollama dependency (no explicit `depends_on: ollama` is present today).
- In staging compose: [docker-compose.staging.yml](docker-compose.staging.yml)
  - Same as production: comment `ollama` and `ollama-init`; remove `OLLAMA_HOST` from `backend-staging.environment`.
- In dev compose: [docker-compose.yml](docker-compose.yml)
  - Optional for local dev: comment the `ollama` and `ollama-init` services and remove `OLLAMA_HOST` from `backend-dev.environment`.

2) Backend environment — prefer cloud provider
- In the server `.env` (prod) or `.env.staging` (staging):
  - Ensure `OPENAI_API_KEY` is set (and/or `ANTHROPIC_API_KEY` if using Anthropic).
  - Optionally enable fallback: `XYLO_ENABLE_PROVIDER_FALLBACK=true` so UI stays responsive.
  - Prefer cloud by default. If present in your config, set a default like `XYLO_DEFAULT_PROVIDER=openai`.
  - Leave `OLLAMA_HOST` unset (or remove it) to avoid local routing.
- Note: The backend already performs an affordability preflight and returns a friendly message if cloud fallback is disabled/unaffordable, avoiding 500s.

3) Health endpoint — avoid local-only checks
- Current health route `/api/xylo/health/llm` hits Ollama tags when local is configured. When `OLLAMA_HOST` is unset, ensure it performs a cloud-capable check (e.g., OpenAI models list or a cheap chat test) or simply reports cloud readiness.
- No change applied now; when switching to cloud-only, update the health route accordingly if needed in [deepsoilbackendv4/src/routes/xylo.ts](deepsoilbackendv4/src/routes/xylo.ts).

4) Frontend — provider list and UX
- The UI retrieves provider availability from the backend; when Ollama is absent, local models should not be shown.
- No change required unless we hard-coded local preference — current `SettingsProvider` and switcher are entitlement-aware and should adapt.

5) CI/CD and server
- Remove any `OLLAMA_PRELOAD` usage in server `.env` to skip preloading step.
- Ollama volumes can be left in place; safe to remove later to reclaim disk.
- Watchtower/cron auto-deploy continues to work; no extra change needed for cloud-only mode.

6) Reverting back to local later
- Reintroduce `ollama` and `ollama-init` services in compose, restore `OLLAMA_HOST` in backend environment, warm the selected model (e.g., `tinyllama`), and optionally re-enable keep-alive/generation caps.

Implementation notes (not executed yet):
- We added inline comments in compose files and backend README to annotate these exact toggle points for future operators (see file annotations in this repo).
