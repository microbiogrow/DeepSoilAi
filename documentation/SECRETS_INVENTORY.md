# Secrets Inventory and Pruning Guide

This document captures the minimal set of GitHub secrets needed by active workflows, plus optional ones you can safely prune if not used. Runtime env vars for services are managed outside of GitHub (e.g., docker-compose on the server) and are listed for clarity.

## Active Workflows and Required Secrets (Parent Monorepo)

- deploy-compose.yml (production)
  - Required:
    - `PROD_SSH_HOST`
    - `PROD_SSH_USER`
    - `PROD_SSH_KEY`
  - Notes:
    - Uses the built-in `GITHUB_TOKEN` for GHCR login over SSH.
    - GHCR packages must grant Actions access to the `DeepSoilAi` repo (package settings).

- deploy-staging.yml (staging)
  - Required:
    - `STAGING_SSH_HOST`
    - `STAGING_SSH_USERNAME`
    - `STAGING_SSH_PRIVATE_KEY`
  - Notes:
    - Uses the built-in `GITHUB_TOKEN` for GHCR login over SSH.
    - GHCR packages must grant Actions access to the `DeepSoilAi` repo (package settings).

- db-migrate.yml (kept)
  - Required (environment-scoped): `DB_URL`
    - One per environment: production, staging, dev.
    - Use Supabase Project → Database → Connection string → Method: "Direct" (full Postgres URI).

## Runtime Environment Variables (managed outside GitHub)

Managed via production/staging compose or server env, not in Actions:
- `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`
- `XYLO_DISABLE_OLLAMA=true`
- `XYLO_ENABLE_PROVIDER_FALLBACK=true`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` (client/runtime only)
- Note: `DB_URL` is for migrations, not runtime app config.

## Secrets Ownership (Decoupled CI)

- Parent monorepo:
  - Required for compose deploy: `PROD_SSH_HOST`, `PROD_SSH_USER`, `PROD_SSH_KEY`, plus staging equivalents.
  - Required for migrations: environment-scoped `DB_URL`.
  - Do not store `NPM_TOKEN` here.

- Frontend repo:
  - `NPM_TOKEN` (PAT with `read:packages`) to install `@microbiogrow/ui` from GitHub Packages.
  - GHCR access via `GITHUB_TOKEN` or PAT if required.

- Backend repo:
  - GHCR access via `GITHUB_TOKEN` or PAT.
  - Any deploy-specific secrets local to backend CI.

## Pruning Recommendations (Parent)

- Keep (must-have):
  - `DB_URL` in each environment used by `db-migrate.yml`.
- Optional (keep only if intentionally used by parent):
  - `ORG_WORKFLOW_PAT` only if parent triggers child repos via repository_dispatch.
  - Do not keep `NPM_TOKEN` in parent; it belongs in frontend repo.

## Rebuild Checklist (post-prune)

1. Add environment-scoped `DB_URL`:
   - GitHub → Repo → Settings → Environments → production/staging/dev → Add secret `DB_URL` with Supabase Direct URI.
2. Verify `db-migrate.yml` runs:
   - Trigger with `inputs.environment=production` → confirm dry-run, then apply.
3. Verify compose deploy workflows have SSH secrets:
  - Production: `PROD_SSH_HOST`, `PROD_SSH_USER`, `PROD_SSH_KEY`.
  - Staging: `STAGING_SSH_HOST`, `STAGING_SSH_USERNAME`, `STAGING_SSH_PRIVATE_KEY`.
4. For frontend/npm publishing (if needed):
   - Recreate `CROSS_REPO_TOKEN` and/or `NPM_TOKEN`.
5. Confirm workflows pass; remove any remaining deprecated workflows to reduce confusion.

## Usage Scan Evidence (2026-02-10)

- DB_URL: referenced in [/.github/workflows/db-migrate.yml](.github/workflows/db-migrate.yml).
- PROD_SSH_HOST/USER/KEY: referenced in [/.github/workflows/deploy-compose.yml](.github/workflows/deploy-compose.yml).
- STAGING_SSH_HOST/USERNAME/PRIVATE_KEY: referenced in [/.github/workflows/deploy-staging.yml](.github/workflows/deploy-staging.yml).
- NPM_TOKEN: referenced in [frontendv4/.github/workflows/deploy.yml](frontendv4/.github/workflows/deploy.yml).

Recommendation: If you prune `PROD_*` or `STAGING_*` secrets, the corresponding compose deploy workflows will fail on pushes.

Update: Service repos still own image build/push. The parent repo owns **Compose deploy** only.
