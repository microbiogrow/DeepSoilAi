# VS Code Workspace Flow with Multiple Repos

This workspace includes multiple Git repositories side by side:
- Parent monorepo: DeepSoilAi
- Service repos: frontendv4, deepsoilbackendv4

## How to work without crossing wires

- Edit files in the repo you intend to change.
- Commit and push from that repo’s SCM section in VS Code (each repo shows independently under Source Control).
- CI/CD runs on the corresponding Forgejo remote (self-hosted) — service repos mirror to GitHub but active pipelines execute on Forgejo:
  - Frontend changes → push to `frontendv4` repo → its Forgejo Actions build/publish/deploy.
  - Backend changes → push to `deepsoilbackendv4` repo → its Forgejo Actions build/publish/deploy.
  - Parent changes → push to `DeepSoilAi` repo → parent workflows run on Forgejo (Supabase migrations + Compose deploy).

## Parent Monorepo responsibilities

- Owns Supabase migrations (`db-migrate.yml`, runs on **Forgejo** — see [SUPABASE_MIGRATIONS_RUNBOOK.md](SUPABASE_MIGRATIONS_RUNBOOK.md)).
- Owns Docker Compose for production/staging and deploys Compose changes to servers.
- Does NOT build/publish frontend or backend images.
- Optionally triggers child repos via `repository_dispatch` (requires `ORG_WORKFLOW_PAT`) — not used in the current deploy model.

## Service Repos responsibilities

- Frontend repo: builds/publishes its image; needs `NPM_TOKEN` (read:packages) for GitHub Packages and GHCR access.
- Backend repo: builds/publishes its image; needs GHCR access and any deploy secrets.

## Tips

- Parent workflows **do** run in the parent repo; avoid editing the *service repos'* workflows unless you intend to change their CI/CD.
- Supabase migration secrets are **repo-level** Forgejo secrets (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`), not GitHub environment-scoped secrets.
- If you need parent-triggered builds, use `repository_dispatch` and keep the PAT in parent secrets.
- Keep secrets scoped to the repo that uses them.
