# VS Code Workspace Flow with Multiple Repos

This workspace includes multiple Git repositories side by side:
- Parent monorepo: DeepSoilAi
- Service repos: frontendv4, deepsoilbackendv4

## How to work without crossing wires

- Edit files in the repo you intend to change.
- Commit and push from that repo’s SCM section in VS Code (each repo shows independently under Source Control).
- CI/CD runs in the corresponding remote repository:
  - Frontend changes → push to `frontendv4` repo → its Actions build/publish/deploy.
  - Backend changes → push to `deepsoilbackendv4` repo → its Actions build/publish/deploy.
  - Parent changes → push to `DeepSoilAi` repo → only parent workflows (e.g., Supabase migrations) run.

## Parent Monorepo responsibilities

- Owns Supabase migrations (`db-migrate.yml`).
- Does NOT build/publish frontend or backend images.
- Optionally triggers child repos via `repository_dispatch` (requires `ORG_WORKFLOW_PAT`).

## Service Repos responsibilities

- Frontend repo: builds/publishes its image; needs `NPM_TOKEN` (read:packages) for GitHub Packages and GHCR access.
- Backend repo: builds/publishes its image; needs GHCR access and any deploy secrets.

## Tips

- Avoid editing subfolder `.github/workflows` in the parent; they won’t run here.
- If you need parent-triggered builds, use `repository_dispatch` and keep the PAT in parent secrets.
- Keep environment secrets scoped to the repo that uses them.
