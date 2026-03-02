# Deployment & CI/CD (Monorepo + Service Repos)

This workspace contains **three separate Git repos** with intentionally separated responsibilities:

- **Parent repo:** `DeepSoilAi` (this repo)
- **Frontend repo:** `frontendv4/` (separate git repo)
- **Backend repo:** `deepsoilbackendv4/` (separate git repo)

The goal is:

- **Service repos build/push images** to GHCR.
- **Parent repo owns Docker Compose** and applies *only Compose changes* to servers automatically.

---

## Source of Truth

### Images (build + push)

- Frontend image is built/pushed by the **frontend repo** workflows.
- Backend image is built/pushed by the **backend repo** workflows.

The parent repo does **not** build these images.

### Runtime orchestration (deploy)

- Production Compose file: `docker-compose.prod.yml`
- Staging Compose file: `docker-compose.staging.yml`

Deploy workflows (parent repo):

- Production: `.github/workflows/deploy-compose.yml` (push to `main`)
- Staging: `.github/workflows/deploy-staging.yml` (push to `staging` or `dev`)

What these workflows do:

1. **SCP** the compose file to the server directory.
2. **SSH** to the server and run:
   - `docker login ghcr.io` (using `GITHUB_TOKEN`)
   - `docker compose pull`
   - remove stale fixed-name containers (to prevent name conflicts)
   - `docker compose up -d --remove-orphans`
   - health check (`/api/health`)
   - prune dangling images

---

## Server Layout (expected)

### Production

- Directory: `/var/www/deepsoil-current/`
- Must already contain an **untracked** `.env` file.
- Workflow copies `docker-compose.prod.yml` into this directory.

### Staging

- Directory: `/var/www/deepsoil-staging/`
- Must already contain an **untracked** `.env.staging` file.
- Workflow copies `docker-compose.staging.yml` into this directory.

Important:

- Do **not** rely on `source .env` in deploy scripts. These `.env` files are for Docker Compose and may contain values that are not safe for shell evaluation.

---

## GHCR Access (private packages)

The server pulls private images from GHCR:

- `ghcr.io/microbiogrow/deepsoilfrontendv4:*`
- `ghcr.io/microbiogrow/deepsoilbackendv4:*`

The parent repo deploy workflows use the built-in GitHub Actions `GITHUB_TOKEN` to run `docker login` on the server.

For that to work, the packages must allow the **DeepSoilAi repository** to read them.

In GitHub (per package):

1. Go to `https://github.com/microbiogrow?tab=packages`
2. Open the package (e.g. `deepsoilbackendv4`)
3. Open **Package settings**
4. Under **Actions access / Manage Actions access**, add the **DeepSoilAi** repository with read access.

Symptom when this is misconfigured:

- `docker login` succeeds, but `docker compose pull` fails with `Error response from daemon: denied`

---

## Updating Production (normal workflow)

### A) Compose changes (ports, env wiring, services)

1. Edit `docker-compose.prod.yml` in the parent repo.
2. Commit + push to `main`.
3. GitHub Actions deploys automatically.

### B) Roll out a new backend image tag

The backend image is typically pinned by tag:

- `ghcr.io/microbiogrow/deepsoilbackendv4:${BACKEND_TAG:-...}`

To roll out a new backend build:

- Prefer: update `BACKEND_TAG` usage in `docker-compose.prod.yml` (so it’s tracked), commit + push.
- Alternative: set `BACKEND_TAG=...` in `/var/www/deepsoil-current/.env` (runtime override).

### C) Frontend image updates

Frontend normally uses a stable tag (e.g. `prod`). When the frontend repo pushes a new `:prod` image, **no compose change is required** unless you want to switch tags.

---

## Why we remove stale containers before `compose up`

This project uses fixed container names such as:

- `deepsoil_backend_prod`
- `deepsoil_frontend_prod`

If an old container with the same name exists but isn’t owned by the current Compose project, Docker will fail with:

- `Conflict. The container name "/deepsoil_backend_prod" is already in use ...`

The deploy workflow removes those names first to keep deployments repeatable.

---

## Required GitHub Secrets (Parent repo)

Production:

- `PROD_SSH_HOST`
- `PROD_SSH_USER`
- `PROD_SSH_KEY`

Staging:

- `STAGING_SSH_HOST`
- `STAGING_SSH_USERNAME`
- `STAGING_SSH_PRIVATE_KEY`

No separate `GHCR_PAT` is required in the parent repo as long as GHCR packages grant Actions access to `DeepSoilAi`.
