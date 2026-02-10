# Secrets Inventory and Pruning Guide

This document captures the minimal set of GitHub secrets needed by active workflows, plus optional ones you can safely prune if not used. Runtime env vars for services are managed outside of GitHub (e.g., docker-compose on the server) and are listed for clarity.

## Active Workflows and Required Secrets

- db-migrate.yml
  - Required (environment-scoped): `DB_URL`
    - One per environment: production, staging, dev.
    - Use Supabase Project → Database → Connection string → Method: "Direct" (full Postgres URI).

- backend-smoke-validate.yml
  - Optional (only if you run remote SSH ops from Actions):
    - `PROD_SSH_HOST`, `PROD_SSH_USER`, `PROD_SSH_KEY`, `PROD_GHCR_TOKEN`, `PROD_COMPOSE_FILE_PATH`
  - If you do not perform remote steps via this workflow, you can prune these.

- frontend-build-publish.yml
  - Optional:
    - `CROSS_REPO_TOKEN` — only needed if checking out/publishing from another private repo.
    - `NPM_TOKEN` — only needed if publishing to npm.
  - Note: The workflow falls back to `GITHUB_TOKEN` where possible.

- publish-ui.yml
  - Optional:
    - `GH_PACKAGES_TOKEN` — only needed for private GH Packages publishing; falls back to `GITHUB_TOKEN`.

- dispatch-frontend.yml
  - Deprecated — safe to archive/disable.
  - Secret `ORG_WORKFLOW_PAT` can be pruned if this workflow is unused.

## Runtime Environment Variables (not GitHub Secrets)

Managed via production/staging compose or server env, not in Actions:
- `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`
- `XYLO_DISABLE_OLLAMA=true`
- `XYLO_ENABLE_PROVIDER_FALLBACK=true`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` (client/runtime only)
- Note: `DB_URL` is for migrations, not runtime app config.

## Pruning Recommendations

- Keep (must-have):
  - `DB_URL` in each environment used by `db-migrate.yml`.
- Optional (keep only if used):
  - `PROD_SSH_HOST`, `PROD_SSH_USER`, `PROD_SSH_KEY`, `PROD_GHCR_TOKEN`, `PROD_COMPOSE_FILE_PATH`
  - `CROSS_REPO_TOKEN`, `NPM_TOKEN`, `GH_PACKAGES_TOKEN`
  - `ORG_WORKFLOW_PAT` (if `dispatch-frontend.yml` remains disabled, prune it).

## Rebuild Checklist (post-prune)

1. Add environment-scoped `DB_URL`:
   - GitHub → Repo → Settings → Environments → production/staging/dev → Add secret `DB_URL` with Supabase Direct URI.
2. Verify `db-migrate.yml` runs:
   - Trigger with `inputs.environment=production` → confirm dry-run, then apply.
3. If using remote backend smoke/ops:
   - Recreate `PROD_SSH_*`, `PROD_GHCR_TOKEN`, `PROD_COMPOSE_FILE_PATH` in repo secrets.
4. For frontend/npm publishing (if needed):
   - Recreate `CROSS_REPO_TOKEN` and/or `NPM_TOKEN`.
5. Confirm workflows pass; remove any remaining deprecated workflows to reduce confusion.

## Usage Scan Evidence (2026-02-10)

- DB_URL: referenced in [/.github/workflows/db-migrate.yml](.github/workflows/db-migrate.yml#L31-L59) for Supabase migrations.
- PROD_SSH_HOST/USER/KEY/GHCR_TOKEN/GHCR_USERNAME/COMPOSE_FILE_PATH: referenced in [/.github/workflows/backend-smoke-validate.yml](.github/workflows/backend-smoke-validate.yml#L640-L740) under the auto deploy job on `main`/`staging`. Pruning these will cause that job to fail on pushes unless guarded.
- CROSS_REPO_TOKEN: referenced in [/.github/workflows/frontend-build-publish.yml](.github/workflows/frontend-build-publish.yml#L50-L244) and [/.github/workflows/backend-smoke-validate.yml](.github/workflows/backend-smoke-validate.yml#L26-L98, .github/workflows/backend-smoke-validate.yml#L497-L569). Workflows fall back to `GITHUB_TOKEN` where possible.
- NPM_TOKEN: referenced in [frontendv4/.github/workflows/deploy.yml](frontendv4/.github/workflows/deploy.yml#L14-L117), [frontendv4/.npmrc](frontendv4/.npmrc#L2), and [frontendv4/Dockerfile](frontendv4/Dockerfile#L10). Needed if builds/install pull private packages via GitHub Packages.
- GH_PACKAGES_TOKEN: referenced in [/.github/workflows/publish-ui.yml](.github/workflows/publish-ui.yml#L62) with fallback to `GITHUB_TOKEN`.
- ORG_WORKFLOW_PAT: referenced in [/.github/workflows/dispatch-frontend.yml](.github/workflows/dispatch-frontend.yml#L21) and [/.github/workflows/dispatch-backend.yml](.github/workflows/dispatch-backend.yml#L21). These dispatch workflows are deprecated; prune token if workflows remain disabled.

Recommendation: If you plan to prune `PROD_*` secrets now, consider disabling or gating the `deploy-prod` job to avoid failing CI on pushes to `main`/`staging`.
Update: The deploy job is now gated by repository variable `ENABLE_PROD_DEPLOY` (set to 'true' to enable). While pruning secrets, leave it unset so CI will skip deploy.
