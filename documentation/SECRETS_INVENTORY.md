# Secrets Inventory and Pruning Guide

This document captures the minimal set of secrets needed by active workflows, plus optional ones you can safely prune if not used. Runtime env vars for services are managed outside of CI (e.g., docker-compose on the server) and are listed for clarity.

> **2026-09-24 update:** Migrations (`db-migrate.yml`) and compose deploy (`deploy-compose.yml`) now execute on the **self-hosted Forgejo** instance (`groot/DeepSoilAI`), running only in the Forgejo repo secrets. GitHub mirror Actions for these pipelines are **dormant/disabled**. Forgejo repo-level secrets (not GitHub environment-scoped) are authoritative. `DB_URL` is **obsolete** — migrations use `supabase link` + `--linked`, never direct database connection strings.

## Active Workflows and Required Secrets (Parent Monorepo)

> Hosted on Forgejo `groot/DeepSoilAI` → **Settings → Actions → Secrets** (repo-level; GitHub mirror workflows dormant).

- deploy-compose.yml (production)
  - Required:
    - `PROD_SSH_HOST`
    - `PROD_SSH_USER`
    - `PROD_SSH_KEY`
  - Notes:
    - Forgejo runner uses `GHCR_PAT` (a GitHub PAT with `write:packages`) for GHCR push login; GitHub's `GITHUB_TOKEN` cannot authenticate to `ghcr.io` from the Forgejo runner.
    - Package grants: GHCR packages must grant Actions access to the `DeepSoilAi` repo (package settings).

- deploy-staging.yml (staging)
  - Required:
    - `STAGING_SSH_HOST`
    - `STAGING_SSH_USERNAME`
    - `STAGING_SSH_PRIVATE_KEY`
  - Notes:
    - Dormant (guarded `if: false`) — kept for diagnostics.
    - Same GHCR auth note as above.

- db-migrate.yml (active — Database Migrate)
  - Required (Forgejo repo secrets):
    - `SUPABASE_ACCESS_TOKEN` — from <https://supabase.com/dashboard/account/tokens>
    - `SUPABASE_DB_PASSWORD` — the **live** Supabase database password (see below)
    - `SUPABASE_PROJECT_REF` — Supabase project ref (e.g. `ddsrypwylgrutelawafo`)
  - Notes:
    - **Repo-level, NOT environment-scoped.** A job `environment:` key on Forgejo/act_runner is treated as a runner-label requirement and queues the job forever.
    - If the DB password is rotated, update `SUPABASE_DB_PASSWORD` (a stale value yields `SQLSTATE 28P01`).
    - Do **NOT** use `DB_URL` — obsolete (see historical blockers in the migrations runbook).

## Runtime Environment Variables (managed outside CI)

Managed via production/staging compose or server env, not in Actions:
- `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`
- `XYLO_DISABLE_OLLAMA=true`
- `XYLO_ENABLE_PROVIDER_FALLBACK=true`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` (client/runtime only)
- Note: `DB_URL` is **obsolete** — migrations use `supabase link` + `--linked`, not direct connection strings.

## Secrets Ownership (Decoupled CI)

- Parent monorepo:
  - Forgejo compose deploy: `PROD_SSH_HOST`, `PROD_SSH_USER`, `PROD_SSH_KEY`, plus staging equivalents; `GHCR_PAT`.
  - Forgejo migrations: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF` (repo-level).
  - Do not store `NPM_TOKEN` here.

- Frontend repo:
  - `NPM_TOKEN` (PAT with `read:packages`) to install `@microbiogrow/ui` from GitHub Packages.
  - GHCR access via `GITHUB_TOKEN` or PAT if required.

- Backend repo:
  - GHCR access via `GITHUB_TOKEN` or PAT.
  - Any deploy-specific secrets local to backend CI.

## Pruning Recommendations (Parent)

- Keep (must-have, Forgejo repo secrets):
  - `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF` (for `db-migrate.yml`).
  - `PROD_SSH_HOST`, `PROD_SSH_USER`, `PROD_SSH_KEY`, `STAGING_SSH_*`, `GHCR_PAT` (for compose deploys).
- Optional (keep only if intentionally used by parent):
  - `ORG_WORKFLOW_PAT` only if parent triggers child repos via repository_dispatch.
  - Do not keep `NPM_TOKEN` in parent; it belongs in frontend repo.
- Obsolete (safe to remove):
  - `DB_URL` (any environment) — no longer referenced by any active workflow.

## Rebuild Checklist (post-prune)

1. Add Forgejo repo secrets (groot/DeepSoilAI → Settings → Actions → Secrets):
   - `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`.
2. Verify `db-migrate.yml` runs:
   - Push a `supabase/migrations/*.sql` change or dispatch via Actions → Database Migrate → Run workflow (production) → confirm dry-run, then apply. Use a **fresh dispatch** (re-runs pin the original SHA).
3. Verify compose deploy workflows have SSH secrets:
   - Production: `PROD_SSH_HOST`, `PROD_SSH_USER`, `PROD_SSH_KEY`; staging: `STAGING_SSH_HOST`, `STAGING_SSH_USERNAME`, `STAGING_SSH_PRIVATE_KEY`.
   - Forgejo runner GHCR push: `GHCR_PAT`.
4. For frontend/npm publishing (if needed):
   - Recreate `CROSS_REPO_TOKEN` and/or `NPM_TOKEN`.
5. Confirm workflows pass; any remaining deprecated GitHub-only entries can be removed.

## Usage Scan Evidence (2026-02-10; superseded 2026-09-24)

- Historical: `DB_URL` was referenced in [/.github/workflows/db-migrate.yml](.github/workflows/db-migrate.yml) — **replaced** by `SUPABASE_*` via `supabase link` architecture.
- `PROD_SSH_HOST/USER/KEY`: referenced in [/.github/workflows/deploy-compose.yml](.github/workflows/deploy-compose.yml).
- `STAGING_SSH_HOST/USERNAME/PRIVATE_KEY`: referenced in [/.github/workflows/deploy-staging.yml](.github/workflows/deploy-staging.yml).
- `NPM_TOKEN`: referenced in [frontendv4/.github/workflows/deploy.yml](frontendv4/.github/workflows/deploy.yml).

Recommendation: If you prune `PROD_*` or `STAGING_*` secrets, the corresponding compose deploy workflows will fail on pushes.

Update: Service repos still own image build/push. The parent repo owns **Compose deploy + Supabase migrations**. Migration secrets live in Forgejo repo secrets.
