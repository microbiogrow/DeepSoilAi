# Deployment & CI/CD Architecture

> **Last updated:** 2026-04-12
> **Status:** Authoritative — all deploy changes MUST be reflected here.

---

## Table of Contents

1. [Three-Repo Architecture](#three-repo-architecture)
2. [Golden Rules (DO NOT BREAK)](#golden-rules-do-not-break)
3. [Workflow Responsibilities](#workflow-responsibilities)
4. [Port Architecture](#port-architecture)
5. [Image Tagging Strategy](#image-tagging-strategy)
6. [Server Layout](#server-layout)
7. [Deploy Flow Diagrams](#deploy-flow-diagrams)
8. [GHCR Access (Private Packages)](#ghcr-access-private-packages)
9. [Updating Production](#updating-production)
10. [Safety Guards & Validation](#safety-guards--validation)
11. [Post-Mortem: March 2026 Outage](#post-mortem-march-2026-outage)
12. [Required Secrets](#required-secrets)
13. [Emergency Recovery](#emergency-recovery)
14. [Forgejo Self-Hosted Runner](#forgejo-self-hosted-runner)
15. [Xylo Service (MBG_xylo)](#xylo-service-mbg_xylo)

---

## Three-Repo Architecture

This workspace contains **three separate Git repositories**, each with explicit, non-overlapping CI/CD responsibilities:

| Repo | GitHub URL | Owns | Does NOT Own |
|------|-----------|------|-------------|
| **DeepSoilAi** (parent) | `github.com/microbiogrow/DeepSoilAi` | `docker-compose.prod.yml`, `docker-compose.staging.yml`, orchestration workflows | Image builds, application code |
| **deepsoilbackendv4** | `github.com/microbiogrow/deepsoilbackendv4` | Backend image build/push, backend-only service restart | Compose file definition, frontend containers |
| **frontendv4** (DeepSoilFrontEndv4) | `github.com/microbiogrow/DeepSoilFrontEndv4` | Frontend image build/push, frontend-only service restart | Compose file definition, backend containers |

### Ownership Principle

```
Parent repo = WHAT runs (compose definition)
Sub-repos   = HOW it's built (image build + push) and self-restart only
```

The compose file (`docker-compose.prod.yml`) lives in the **parent repo only**. Sub-repos reference the server's copy at `/var/www/deepsoil-current/docker-compose.prod.yml` — they never SCP or create their own compose files.

---

## Golden Rules (DO NOT BREAK)

These rules exist because breaking them caused a production outage in March 2026. Read the [post-mortem](#post-mortem-march-2026-outage) for context.

### 1. Never replace `docker compose` with raw `docker run`

Docker Compose provides declarative port overrides, environment injection, network attachment, restart policies, and atomic lifecycle management. Raw `docker run` commands lose all of this and create drift between what the compose file says and what actually runs.

**If `docker compose` has a path issue**, fix the path — don't rewrite the architecture.

> The old `docker-compose` (v1, Python binary) had path fragility. We use `docker compose` (v2, Go plugin built into Docker Engine 20.10+). This is a one-word fix, not an architecture rewrite.

### 2. Never create a second compose file in a sub-repo

There must be exactly ONE `docker-compose.prod.yml`, owned by the parent repo. If a sub-repo creates its own version, you get two sources of truth that will drift and conflict.

### 3. Sub-repo workflows only restart their OWN service

- Backend CI: `docker compose up -d --force-recreate --no-deps backend-prod`
- Frontend CI: `docker compose up -d --force-recreate --no-deps frontend-prod`

The `--no-deps` flag is critical. Without it, restarting one service can cascade-restart the other.

### 4. Backend NEVER binds to port 3000

Port 3000 belongs to the frontend. The backend uses `BACKEND_PORT` (default: 8000). The server `.env` has `PORT=3000` for the frontend — the backend must read `BACKEND_PORT` first to avoid collision.

### 5. Always validate compose before deploying

Every workflow must run `docker compose config -q` before `up`. This catches YAML errors, missing variables, and broken references before they take down production.

---

## Workflow Responsibilities

### Parent: `deploy-compose.yml`

| | |
|---|---|
| **Triggers** | Push to `main` when `docker-compose.prod.yml` changes, or `workflow_dispatch` |
| **What it does** | SCPs compose file to server → validates → pulls all images → restarts ALL services → smoke checks |
| **When to use** | Changing ports, environment wiring, adding/removing services, updating image tag references |

Steps:
1. SCP `docker-compose.prod.yml` → `/var/www/deepsoil-current/`
2. `docker login ghcr.io`
3. `docker compose config -q` (fail-fast validation)
4. `docker compose pull`
5. Remove stale named containers (prevents name conflicts)
6. `docker compose up -d --remove-orphans`
7. Wait 10s for stabilization
8. Backend health check (`/api/health` via `docker exec`)
9. Container presence checks (both `deepsoil_backend_prod` and `deepsoil_frontend_prod`)
10. Host-port health checks (backend `:8000/api/health`, frontend `:3000/`)
11. `docker image prune -f`

### Backend: `deploy-backend.yml`

| | |
|---|---|
| **Triggers** | Push to `main`, or `workflow_dispatch` |
| **What it does** | Builds image → local smoke test → pushes to GHCR → SSHs to server → pins `BACKEND_TAG` → restarts backend-prod only |
| **When to use** | Any backend code change |

Key safety features:
- Pins `BACKEND_TAG=<YYYYMMDD-HHMM>` in server `.env` for immutable rollback
- Reads `BACKEND_PORT` (preferred) or falls back to `PORT`, with `PORT=3000` collision guard
- `docker compose config -q` validation before `up`
- Port-free polling loop (40s via `ss -tlnp`) before restart
- `.env` YAML-style sanitization (auto-corrects `KEY: value` → `KEY=value`)
- `--no-deps` flag: only touches `backend-prod`, never restarts frontend

### Frontend: `deploy.yml`

| | |
|---|---|
| **Triggers** | Push to `main` |
| **What it does** | Builds image → lint + test → pushes to GHCR → SSHs to server → restarts frontend-prod only |
| **When to use** | Any frontend code change |

Key features:
- `docker compose pull frontend-prod` then `up -d --no-deps --force-recreate frontend-prod`
- Courtesy backend health check: if backend isn't healthy after frontend restart, it restarts backend too (safety net)
- Uses the server's existing `docker-compose.prod.yml` (does NOT SCP its own)

---

## Port Architecture

| Service | Port | Variable | Container Name |
|---------|------|----------|---------------|
| Frontend | 3000 | `PORT=3000` (hardcoded in compose `environment:`) | `deepsoil_frontend_prod` |
| Backend | 8000 | `BACKEND_PORT` in `.env` (default: 8000) | `deepsoil_backend_prod` |
| Failproof | 3999 | Hardcoded in PM2 config | Host process (not containerized) |

### Port Resolution Chain (backend)

```
docker-compose.prod.yml:
  environment:
    - PORT=${BACKEND_PORT:-8000}     ← compose overrides .env's PORT=3000

server.ts:
  const PORT = process.env.BACKEND_PORT || process.env.PORT || 8000
```

The compose file's `environment:` block takes precedence over the `.env` file's `PORT=3000`, so the backend always gets `PORT=8000` inside its container. The `server.ts` preference chain (`BACKEND_PORT` first) provides defense-in-depth.

### Why PORT=3000 exists in `.env`

The server `.env` has `PORT=3000` for the frontend container. Since both containers share the same `.env` file via `env_file:`, the backend's `environment:` block must **explicitly override** `PORT` to `${BACKEND_PORT:-8000}`. This is already configured in the compose file. Do not remove `PORT=3000` from `.env` — the frontend needs it.

---

## Image Tagging Strategy

### Backend (`ghcr.io/microbiogrow/deepsoilbackendv4`)

| Tag | Purpose |
|-----|---------|
| `sha-<short>` | Git commit reference |
| `latest` | Most recent build |
| `prod` | Stable production alias |
| `YYYYMMDD-HHMM` | Immutable date tag for rollback |

The backend CI pins `BACKEND_TAG=<date-tag>` in the server's `.env` on each deploy, so the compose file resolves `${BACKEND_TAG:-prod}` to the exact build.

### Frontend (`ghcr.io/microbiogrow/deepsoilfrontendv4`)

| Tag | Purpose |
|-----|---------|
| `sha-<short>` | Git commit reference |
| `latest` | Most recent build |
| `prod` | Stable production alias |

Frontend uses `${FRONTEND_TAG:-prod}` in compose. Unlike backend, it doesn't pin a date tag (it uses the mutable `prod` tag by default).

---

## Server Layout

### Production

```
/var/www/deepsoil-current/
├── .env                          # Untracked, server-only, shared by all containers
├── docker-compose.prod.yml       # SCPed by parent repo's deploy-compose.yml
└── backend/
    └── src/
        └── failproof-server.mjs  # Extracted from container by backend CI
```

- `.env` contains: `PORT=3000`, `BACKEND_PORT=8000`, `BACKEND_TAG=...`, `FRONTEND_TAG=...`, Supabase keys, Stripe keys, etc.
- Docker network: `shared-network` (external, pre-created: `docker network create shared-network`)

### Staging

```
/var/www/deepsoil-staging/
├── .env.staging
└── docker-compose.staging.yml
```

### Important

- Do **not** `source .env` in deploy scripts — values may not be shell-safe.
- The `.env` file is **never committed to git**. It lives only on the server.

---

## Deploy Flow Diagrams

### Backend Code Change

```
Developer pushes to deepsoilbackendv4/main
        │
        ▼
  [Backend CI: deploy-backend.yml]
        │
        ├── Build image locally
        ├── Run smoke container (port 18000)
        ├── Run health + endpoint checks
        ├── Push to GHCR (sha, latest, prod, date-tag)
        │
        ▼
  [SSH to production server]
        │
        ├── Pin BACKEND_TAG=<date-tag> in .env
        ├── Validate: docker compose config -q
        ├── Wait for port 8000 to be free
        ├── docker compose up -d --force-recreate --no-deps backend-prod
        ├── Deploy failproof server (docker cp → PM2)
        └── Prune images
```

### Frontend Code Change

```
Developer pushes to DeepSoilFrontEndv4/main
        │
        ▼
  [Frontend CI: deploy.yml]
        │
        ├── npm ci → lint → test → build
        ├── Build + push Docker image to GHCR
        │
        ▼
  [SSH to production server]
        │
        ├── docker compose pull frontend-prod
        ├── docker compose up -d --no-deps --force-recreate frontend-prod
        ├── Check backend health (restart if needed)
        └── Prune images
```

### Compose File Change

```
Developer edits docker-compose.prod.yml in DeepSoilAi/main
        │
        ▼
  [Parent CI: deploy-compose.yml]
        │
        ├── SCP docker-compose.prod.yml to server
        │
        ▼
  [SSH to production server]
        │
        ├── Validate: docker compose config -q
        ├── docker compose pull (all services)
        ├── Remove stale named containers
        ├── docker compose up -d --remove-orphans
        ├── Backend health check (docker exec)
        ├── Container presence checks (both)
        ├── Host-port health checks (both)
        └── Prune images
```

---

## GHCR Access (Private Packages)

The server pulls private images from GHCR:

- `ghcr.io/microbiogrow/deepsoilfrontendv4:*`
- `ghcr.io/microbiogrow/deepsoilbackendv4:*`

All three workflows use `GITHUB_TOKEN` to `docker login` on the server.

For that to work, the packages must allow the **DeepSoilAi repository** to read them:

1. Go to `https://github.com/microbiogrow?tab=packages`
2. Open the package → **Package settings**
3. Under **Manage Actions access**, add `DeepSoilAi` with read access

**Symptom when misconfigured:** `docker login` succeeds but `docker compose pull` fails with `denied`.

---

## Updating Production

### A) Compose changes (ports, env wiring, services)

1. Edit `docker-compose.prod.yml` in the **parent repo**.
2. Commit + push to `main`.
3. `deploy-compose.yml` fires automatically.

### B) New backend code

1. Push to `deepsoilbackendv4/main`.
2. `deploy-backend.yml` fires automatically.
3. Backend image is built, pushed, and the server's `backend-prod` container is recreated.

### C) New frontend code

1. Push to `DeepSoilFrontEndv4/main`.
2. `deploy.yml` fires automatically.
3. Frontend image is built, pushed, and the server's `frontend-prod` container is recreated.

### D) Backend rollback

```bash
ssh jimmy@104.131.102.249
cd /var/www/deepsoil-current
# Find a previous date tag
docker images ghcr.io/microbiogrow/deepsoilbackendv4 --format '{{.Tag}}'
# Pin to a known-good tag
sudo sed -i 's/^BACKEND_TAG=.*/BACKEND_TAG=20260301-1430/' .env
sudo docker compose -f docker-compose.prod.yml up -d --force-recreate --no-deps backend-prod
```

---

## Safety Guards & Validation

These are built into the workflows. Do not remove them.

| Guard | Where | What it prevents |
|-------|-------|-----------------|
| `docker compose config -q` | Backend CI, Parent CI | Deploying invalid YAML |
| `PORT=3000` collision check | Backend CI | Backend binding to frontend's port |
| `.env` YAML sanitization | Backend CI | `KEY: value` breaking Docker env parsing |
| Port-free polling (40s) | Backend CI | "Port already allocated" errors |
| `--no-deps` flag | Backend CI, Frontend CI | Cascade-restarting the other service |
| Stale container removal | Parent CI | "Container name already in use" errors |
| Container presence checks | Parent CI | Silent container crashes |
| Host-port health checks | Parent CI | Container running but port not mapped |
| Backend health check | All three workflows | Deploying a broken backend |
| Circuit breaker cooldown (45s) | Frontend middleware | Rapid-fire tripping during momentary backend restarts |

---

## Post-Mortem: March 2026 Outage

### What happened

Production backend failed to start. Frontend circuit breaker tripped permanently (`PROXY_CIRCUIT_OPEN`). The site was down.

### Root cause

Commit `4caea9a` in `deepsoilbackendv4` replaced `docker compose` with raw `docker run` commands in the deploy workflow. This was an overreaction to a `docker-compose` (v1) binary path issue on the server.

The `docker run` approach:
- Lost the compose file's `PORT=${BACKEND_PORT:-8000}` override, so the backend read `PORT=3000` from `.env` and collided with the frontend
- Lost declarative network attachment (had to manually specify `--network`)
- Lost atomic container lifecycle management
- Created drift between what the compose file defined and what actually ran

### Correct fix

The v1 binary path issue should have been fixed by switching from `docker-compose` (Python binary, requires `$PATH` or absolute path) to `docker compose` (Go plugin, builtin to Docker Engine). This is literally changing a hyphen to a space.

### Changes made to prevent recurrence

1. Backend `server.ts`: reads `BACKEND_PORT || PORT || 8000` (defense-in-depth)
2. Backend CI: `PORT=3000` collision guard with auto-fix
3. Backend CI: `docker compose config -q` validation before deploy
4. Parent CI: post-deploy smoke checks (container presence + host-port health)
5. Frontend middleware: circuit breaker cooldown increased 10s → 45s
6. Staging compose: normalized to use `BACKEND_PORT` consistently
7. This documentation

---

## Required Secrets

**Important (updated Sept 2026):** Repos live on the Forgejo self-hosted runner (`groot/*`) and mirror push to GitHub. **Active pipelines (db-migrate, compose deploy, backend/frontend/xylo builds) now run on Forgejo; the GitHub mirror workflows are dormant/disabled** (see [DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md](DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md) and the workflow-state matrix in the runbook). `desktop-release.yml` is the exception: gated to GitHub only.
`GITHUB_TOKEN` is auto-provided by both systems but means different things:
- On **GitHub Actions**: has `write:packages` scope → can push to GHCR automatically
- On **Forgejo runner**: is a Forgejo token → **cannot** authenticate to `ghcr.io`

All workflows use `${{ secrets.GHCR_PAT || secrets.GITHUB_TOKEN }}` for GHCR login — Forgejo uses the PAT, GitHub falls back to its auto token. `GHCR_PAT` must be set in every Forgejo repo's secrets.

### `GHCR_PAT` requirements (GitHub Personal Access Token)

Create at `https://github.com/settings/tokens`. Required scopes:
- `repo` (full)
- `workflow`
- `write:packages`

Set in ALL FOUR Forgejo repos (same token value):
- `http://localhost:3000/groot/DeepSoilAI/settings/secrets`
- `http://localhost:3000/groot/DSAI_backend/settings/secrets`
- `http://localhost:3000/groot/DSAI_Frontend/settings/secrets`
- `http://localhost:3000/MBGAI.io/MBG_xylo/settings/secrets`

### Parent repo (DeepSoilAI)

| Secret | Forgejo | GitHub | Purpose |
|--------|---------|--------|---------|
| `PROD_SSH_HOST` | ✅ | ✅ | Production server IP |
| `PROD_SSH_USER` | ✅ | ✅ | SSH username |
| `PROD_SSH_KEY` | ✅ | ✅ | SSH private key |
| `STAGING_SSH_HOST` | ✅ | ✅ | Staging server IP |
| `STAGING_SSH_USERNAME` | ✅ | ✅ | Staging SSH username |
| `STAGING_SSH_PRIVATE_KEY` | ✅ | ✅ | Staging SSH private key |
| `SUPABASE_ACCESS_TOKEN` | ✅ required | — | Supabase Management API token (db-migrate) |
| `SUPABASE_DB_PASSWORD` | ✅ required | — | Live Supabase DB password (db-migrate; repo-level, NOT env-scoped) |
| `SUPABASE_PROJECT_REF` | ✅ required | — | Supabase project ref (db-migrate) |
| `GHCR_PAT` | ✅ required | optional | GHCR push auth on Forgejo runner |

> **Database Migrate (`db-migrate.yml`) runs on Forgejo only.** Its `SUPABASE_*` secrets are **repo-level** (Forgejo → Settings → Actions → Secrets). Do **not** add a job `environment:` key to db-migrate — act_runner treats it as a runner-label requirement and queues the job forever. Full operational detail: [SUPABASE_MIGRATIONS_RUNBOOK.md](SUPABASE_MIGRATIONS_RUNBOOK.md); forensics: [DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md](DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md).

### Backend repo (DSAI_backend)

| Secret | Forgejo | GitHub | Purpose |
|--------|---------|--------|---------|
| `SSH_HOST` | ✅ | ✅ | Production server IP |
| `SSH_USERNAME` | ✅ | ✅ | SSH username |
| `SSH_PRIVATE_KEY` | ✅ | ✅ | SSH private key |
| `DO_SSH_PORT` | ✅ | ✅ | SSH port |
| `SUPABASE_URL` | ✅ | ✅ | For smoke tests |
| `SUPABASE_ANON_KEY` | ✅ | ✅ | For smoke tests |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | ✅ | For smoke tests |
| `SMOKE_TEST_REFRESH_TOKEN` | optional | optional | Authenticated smoke tests |
| `GHCR_PAT` | ✅ required | optional | GHCR push auth on Forgejo runner |

### Frontend repo (DSAI_Frontend)

| Secret | Forgejo | GitHub | Purpose |
|--------|---------|--------|---------|
| `SSH_HOST` | ✅ | ✅ | Production server IP |
| `SSH_USERNAME` | ✅ | ✅ | SSH username |
| `SSH_PRIVATE_KEY` | ✅ | ✅ | SSH private key |
| `DO_SSH_PORT` | optional | optional | SSH port (defaults to 22) |
| `NPM_TOKEN` | ✅ | ✅ | `@microbiogrow/ui` private package |
| Various `NEXT_PUBLIC_*` | ✅ | ✅ | Build-time env vars (see workflow) |
| `GHCR_PAT` | ✅ required | optional | GHCR push auth on Forgejo runner |

### Xylo repo (MBG_xylo — Forgejo only, no GitHub mirror)

| Secret | Purpose |
|--------|---------|
| `GHCR_PAT` | Build + push `ghcr.io/microbiogrow/mbgxylo` |
| `SSH_HOST` | Production server IP |
| `SSH_USERNAME` | SSH username |
| `SSH_PRIVATE_KEY` | SSH private key |
| `DO_SSH_PORT` | SSH port (defaults to 22) |

---

## Emergency Recovery

If the site is completely down and CI can't deploy:

```bash
# SSH to production
ssh jimmy@104.131.102.249
cd /var/www/deepsoil-current

# Check what's running
docker ps -a

# Check logs
docker logs deepsoil_backend_prod --tail 100
docker logs deepsoil_frontend_prod --tail 100

# Nuclear restart (both services)
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d

# If backend image is bad, roll back to prod tag
sudo sed -i 's/^BACKEND_TAG=.*/BACKEND_TAG=prod/' .env
docker compose -f docker-compose.prod.yml up -d --force-recreate --no-deps backend-prod

# If compose file is missing/corrupt, re-download from GitHub
curl -H "Authorization: token <PAT>" \
  -H "Accept: application/vnd.github.raw" \
  "https://api.github.com/repos/microbiogrow/DeepSoilAi/contents/docker-compose.prod.yml?ref=main" \
  -o docker-compose.prod.yml

# Verify failproof server (last-resort API proxy)
sudo pm2 list
curl http://localhost:3999/api/users/me
```

---

## Forgejo Self-Hosted Runner

Added April 2026. All repos are hosted on a self-managed Forgejo instance at `localhost:3000` (Proxmox/Debian 12). Pushes mirror to GitHub but CI runs locally first.

### Architecture

```
Developer pushes
      ↓
Forgejo (192.168.10.95:3000) — primary git server; runs active workflows
      ↓  (push mirror, "sync on commit")
GitHub (github.com/microbiogrow/*) — backup + dormant/disabled workflows
      ↓
Forgejo runner ('forgejo-runner', healthy) on Proxmox — exec jobs
      ↓
Builds Docker image → pushes to ghcr.io → SSHs to DigitalOcean droplet
```

Forgejo executes workflow files from `.github/workflows/` (and `.gitea/workflows/` — both are read). Active pipelines (db-migrate, compose deploy, and the backend/frontend/xylo image builds) run **only on Forgejo**; matching GitHub workflows are dormant/disabled so they cannot double-fire against production.

> **Sept 2026 runner update:** two runners are registered in Forgejo — `forgejo-runner` (**healthy**, container-mapped label `ubuntu-latest → docker://catthehacker/ubuntu:act-latest`, runs db-migrate jobs) and `romantic_darwin` (**broken**, reports `instance address is empty` — ignore). The table below documents the legacy `proxmox-runner` config; if a db-migrate job hangs "queued", suspect the runner instead of the workflow.

### Runner setup

| Property | Value |
|----------|-------|
| Binary | `/usr/local/bin/act_runner` (v0.3.1) |
| Config/registration | `/opt/act_runner/.runner` |
| Systemd service | `act_runner.service` |
| Working directory | `/opt/act_runner/` |
| Runner name | `proxmox-runner` |
| Label | `ubuntu-latest` (host execution — no Docker container) |
| Forgejo URL | `http://localhost:3000` |
| Parallelism | `maxParallel=1` — one job at a time across ALL repos |

### Re-registering the runner

If the runner loses its connection or you need to change labels:

1. Get a fresh registration token: Forgejo UI → Site Administration → Actions → Runners → **Create new runner** (tokens are one-time use)
2. Run from `/opt/act_runner/`:

```bash
systemctl stop act_runner

act_runner register \
  --instance http://localhost:3000 \
  --token <FRESH_TOKEN_FROM_UI> \
  --name proxmox-runner \
  --labels "ubuntu-latest" \
  --no-interactive

systemctl start act_runner
```

3. Verify: `journalctl -u act_runner -n 5 --no-pager` — should show `labels: [ubuntu-latest], declare successfully`

**Critical:** Run `act_runner register` from `/opt/act_runner/` (the service's WorkingDirectory). If you run it from another directory, the `.runner` file gets written there and the service uses the old registration.

### Why `ubuntu-latest` without `docker://`

The label `ubuntu-latest:docker://node:20-bullseye-slim` (the old config) ran each job inside a Docker container — that container has no Docker CLI, so `docker build` fails. Removing the `docker://` prefix maps `ubuntu-latest` to the host shell, where Docker is installed.

### Why actions/checkout etc. work but appleboy/ssh-action doesn't

Forgejo's action resolver (`code.forgejo.org`) mirrors popular actions:
- ✅ `actions/checkout`, `actions/setup-node`
- ✅ `docker/setup-buildx-action`, `docker/login-action`, `docker/build-push-action`, `docker/metadata-action`
- ❌ `appleboy/ssh-action`, `appleboy/scp-action` — not mirrored, causes "repository not found"

**Fix pattern** — replace any `appleboy/ssh-action` step with:

```yaml
- name: Deploy via SSH
  env:
    SSH_KEY: ${{ secrets.SSH_PRIVATE_KEY }}
    SSH_HOST: ${{ secrets.SSH_HOST }}
    SSH_USER: ${{ secrets.SSH_USERNAME }}
    GHCR_TOKEN: ${{ secrets.GHCR_PAT || secrets.GITHUB_TOKEN }}
  run: |
    set -euo pipefail
    KEY_FILE="$(mktemp)"
    chmod 600 "$KEY_FILE"
    printf '%s' "$SSH_KEY" > "$KEY_FILE"

    SSH_OPTS="-i $KEY_FILE -o StrictHostKeyChecking=no -o BatchMode=yes -p 22"

    ssh $SSH_OPTS "${SSH_USER}@${SSH_HOST}" bash -s << REMOTE
      set -e
      # Remote commands here
      # ${GHCR_TOKEN} expands (runner-side) — it's in the env block above
      # Remote shell variables must be escaped: \${MY_VAR} and \$(command)
    REMOTE
    rm -f "$KEY_FILE"
```

### Heredoc escaping rules

| Syntax | Behavior |
|--------|----------|
| `<< REMOTE` (unquoted) | Runner-side env vars like `${GHCR_TOKEN}` expand before SSH; remote vars must use `\${VAR}` |
| `<< 'REMOTE'` (single-quoted) | Nothing expands — `${{ secrets.X }}` also doesn't expand (expressions run at parse time, not here) |
| `${{ secrets.X }}` in heredoc | **Never works inside heredocs** — must be exposed via `env:` block and referenced as `${MY_ENV_VAR}` |

### Monitoring the runner

```bash
# Live log feed
journalctl -u act_runner -f

# Check status
systemctl status act_runner

# Recent task history
journalctl -u act_runner -n 50 --no-pager | grep task
```

---

## Xylo Service (MBG_xylo)

Added April 2026. Xylo AI/LLM functionality extracted from the monolith backend into an independent container.

### Repo

- Forgejo: `localhost:2222/MBGAI.io/MBG_xylo.git`
- No GitHub mirror (Forgejo-only)
- CI: `.gitea/workflows/deploy-xylo.yml`

### Container

| Property | Value |
|----------|-------|
| Image | `ghcr.io/microbiogrow/mbgxylo` |
| Tags | `prod`, `sha-<short>` |
| Port | `8100` (internal only, no host binding) |
| Health check | `GET /health` |
| Container name | `deepsoil_xylo_prod` |
| Network | `shared-network` |

### Deploy flow

```
Push to MBG_xylo/main
      ↓
Forgejo runner:
  1. Checkout + build TypeScript
  2. docker/setup-buildx-action
  3. docker/login-action → ghcr.io (uses GHCR_PAT)
  4. docker/build-push-action → ghcr.io/microbiogrow/mbgxylo:prod
  5. Smoke test (local container, port 18100)
  6. SSH to server → docker compose pull + up --no-deps xylo-service
  7. Health check via docker exec curl http://localhost:8100/health
```

### Triggering a deploy

The workflow triggers on any push to `main`. For a no-code trigger:

```bash
cd /opt/dev/repos/DSAI/MBG_xylo
git commit --allow-empty -m "chore: trigger deploy"
git push origin main
```

### Server env additions required

Add to `/var/www/deepsoil-current/.env` before first deploy:

```
XYLO_TAG=prod
INTERNAL_SERVICE_KEY=<same 32-byte hex value as in backend>
```

`INTERNAL_SERVICE_KEY` is a shared secret for service-to-service auth between xylo and the backend's `/internal/tokens/*` endpoints. Generate with `openssl rand -hex 32` and use the same value in both containers (both read from the shared `.env` file).

### Manual xylo-only restart

```bash
ssh user@<server>
cd /var/www/deepsoil-current
docker compose -f docker-compose.prod.yml up -d --no-deps xylo-service
docker logs deepsoil_xylo_prod --tail 50
```

### Port architecture addition

| Service | Port | Container Name |
|---------|------|---------------|
| Xylo | 8100 (internal) | `deepsoil_xylo_prod` |
