# Parent Dispatcher Secret Setup: ORG_WORKFLOW_PAT

This guide helps configure the parent repository to trigger child backend/frontend builds via `repository_dispatch`.

Status: This is **not used in the current CI/CD model**. The current setup is:
- Service repos build/push images.
- Parent repo deploys Docker Compose changes via SSH.

Only use this document if you intentionally re-introduce parent → child `repository_dispatch` workflows.

## Create the Personal Access Token (PAT)
- Scope: `repo`, `workflow`
- Organization SSO: Enabled
- Owner: An org admin or automation account

## Add the Secret to the Parent Repo
1. Go to GitHub → Your parent monorepo → Settings → Secrets and variables → Actions.
2. Add a new secret named `ORG_WORKFLOW_PAT`.
3. Paste the PAT value.

## Update Dispatcher Workflows (Parent)
- Ensure the parent has:
  - `.github/workflows/dispatch-backend.yml`
  - `.github/workflows/dispatch-frontend.yml`
- Each workflow should use `secrets.ORG_WORKFLOW_PAT` to call the child repos’ `repository_dispatch` endpoint.

### Example Snippet
```yaml
- name: Trigger Backend Build
  uses: peter-evans/repository-dispatch@v3
  with:
    token: ${{ secrets.ORG_WORKFLOW_PAT }}
    repository: your-org/deepsoilbackendv4
    event-type: parent-dispatch
    client-payload: '{"ref":"${{ github.ref }}","sha":"${{ github.sha }}"}'
```

## Child Repository Setup
- In each child repo, add a handler:
  - Backend: `.github/workflows/repository-dispatch.yml`
  - Frontend: `.github/workflows/repository-dispatch.yml`
- Handler should run on:
```yaml
on:
  repository_dispatch:
    types: [parent-dispatch]
```

## Validate End-to-End
- Commit a change under `deepsoilbackendv4/**` or `frontendv4/**` in the parent.
- Check Actions in the parent: dispatch workflows run.
- Check Actions in child repos: repository_dispatch workflows build and publish.

## Troubleshooting
- 404 or permission errors: Verify PAT scopes and org SSO.
- Child workflow not firing: Confirm `types: [parent-dispatch]` and handler file path.
- Rate limiting: Use a single dispatch per child per parent workflow.
