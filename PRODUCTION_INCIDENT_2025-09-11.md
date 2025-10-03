Production incident report — 2025-09-11

Summary
- Short: Backend service crashed on startup due to a third-party package executing demo/test code that attempted to read a missing test PDF, causing a crash loop and cascading frontend errors (site stuck on loading / sign-in failing due to HTML 502/404 parsed as JSON).
- Current state: Production restored to functional by a reversible hotfix (placeholder PDF mounted and a new backend container started & swapped in). Users can sign in. A missing backend route (/api/xylo/evolution/state) still returns 404 which causes cascading frontend errors; this is safe to fix via normal dev workflow.

Root cause
- The package `pdf-parse` (or code imported by it) contains a top-level demo/test path that reads `./test/data/05-versions-space.pdf` during module import. In the production image that file was missing -> ENOENT -> process threw and container crash-looped.

Immediate remedial actions performed (host-only, reversible)
- Saved container inspect and env to /tmp (for reproducibility): `/tmp/deepsoil_backend_inspect.json` and `/tmp/deepsoil_backend_env.list`.
- Created placeholder PDF at `/tmp/deepsoil_fix/test/data/05-versions-space.pdf` and mounted it into a new container to prevent the package from throwing on import.
- Launched a new container with the same env and mounted placeholder PDF, verified `/api/health` returned HTTP 200 {"status":"healthy"}.
- Removed the old crashed container and renamed the healthy host-bound container to the production name, set restart policy to `always`.
- Verified site sign-in flows resumed.

Proof/verification
- curl http://127.0.0.1:8000/api/health -> HTTP 200 {"status":"healthy"} on the host-bound container after swap.
- Browser sessions can sign in successfully; server logs show successful auth routes.

Remaining user-visible problems
- GET https://deepsoil.ai/api/xylo/evolution/state returns 404 (Express default HTML 404), causing frontend code to receive HTML and sometimes attempt to parse it as JSON; this manifests as account overview errors and loading states.
- The backend codebase (`deepsoilbackendv4/src`) contains no references to `xylo` or `evolution` — indicating the route is not implemented here.

Constraints and safety stance
- No further direct edits should be made on the droplet. All permanent fixes should be done via the normal development workflow (branch, PR, CI, review, deploy).
- Changes that touch production should be small, well-tested, and preferably deployed behind feature flags or rolled out in canary.

Recommended short-term dev workflow (safe, minimal risk)
1) Create a small backend shim in the repo that returns a safe JSON for GET `/api/xylo/evolution/state` (example: `{state: null}`) and add a unit/integration test for it.
   - Rationale: fixes all existing clients without frontend deploys. Small PR, easy review.
2) In parallel, prepare one of these durable fixes for the pdf-parse startup crash:
   - Preferred: lazy-import `pdf-parse` only inside the handler that needs it (so importing the module at app startup won't run demo/test code).
   - Alternative: a Dockerfile postinstall step that removes or patches the demo block in node_modules during image build (automated, but hacky).
3) Add CI smoke tests that run the built image and call `/api/health` (and any other critical endpoints) before promotion. This catches startup crashes earlier.
4) Add an automated check (predeploy or CI) to scan for packages that run CLI/demo code at import (or add a small test that starts the app in CI container briefly and checks it's healthy).

Longer-term tasks / backlog (prioritized)
- [P0] Implement lazy import or remove/replace offending dependency; rebuild images and redeploy.
- [P0] Add CI smoke test (run container and curl /api/health) and enforce in pipeline.
- [P1] Decide whether `/api/xylo/evolution/state` should be provided by this backend or another service; if intended, implement full correct behavior and update frontend contract accordingly.
- [P1] Add client-side defensive parsing improvements (already partially implemented) so HTML error bodies don't break the client.
- [P2] Add automated alerting for container restart loops and crash counts.

Temporary artifacts on the host to be tracked/removed
- `/tmp/deepsoil_fix/test/data/05-versions-space.pdf` — placeholder PDF mounted into container. Plan: remove after durable fix/rebuilt image rolls out.
- `/tmp/deepsoil_backend_env.list` and `/tmp/deepsoil_backend_inspect.json` — safe to keep for debugging archive; move to a secure S3 or project artifact storage if desired.

Communication and review
- Short summary to stakeholders: (TL;DR) production outage caused by third-party demo code reading a missing test file; temporary hotfix applied; users can sign in; we will fix permanently via PR and CI changes. Recommend sharing this file with the engineering leads and ops.

Who should do what (suggested owners)
- Backend lead: create PR to lazy-import or patch `pdf-parse` usage; ensure tests pass. (Owner: @backend)
- Devops/ops: coordinate image rebuild and rolling deploy once PR is merged. (Owner: @ops)
- Frontend lead: if PR not feasible immediately, optionally prepare a frontend guard for the missing `xylo` route to treat 404 as empty state. (Owner: @frontend)
- QA: add smoke tests to CI and run the staging image through the health check before promoting. (Owner: @qa)

Minimal PR checklist for the immediate backend shim
- Add `src/routes/xylo.ts` with a small router that implements `GET /xylo/evolution/state` -> 200 + safe JSON
- Add route registration (import and mount into the main app router) or ensure tests import it.
- Add unit/integration test asserting 200 + JSON on `/api/xylo/evolution/state`.
- Run lint/build and ensure docker image starts and `/api/health` returns 200 locally (CI will run this).

Notes & history
- Root cause investigation: `pdf-parse` top-level require executes demo/test code that references `./test/data/05-versions-space.pdf`.
- Hotfix performed on 2025-09-11 by operations via the droplet (placeholder PDF mount + container replacement). All droplet commands and artifacts are recorded in the ops ticket and `/tmp` files referenced above.

Contact / artifacts
- Ops artifacts: `/tmp/deepsoil_backend_inspect.json`, `/tmp/deepsoil_backend_env.list`, `/tmp/deepsoil_fix/test/data/05-versions-space.pdf`
- This file: `PRODUCTION_INCIDENT_2025-09-11.md` (repo root) — please link from your incident tracker.

End of report.
