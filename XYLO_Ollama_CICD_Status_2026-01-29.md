Server Debug Checklist (XYLO no response)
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
