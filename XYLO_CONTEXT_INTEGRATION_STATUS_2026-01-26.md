**Overview**
- Xylo Context retrieval now includes strict slide/run focus, intent-biased limits, token budgeting/compaction, and rich observability (`correlationId`, `decisionTrace`, `tokenEstimate`, `compactionActions`).
- CI is hardened with deterministic seeding, smoke validations, gated schema application, and GHCR publish (now multi-arch with SBOM/provenance).

**Recent Changes (Today)**
- Persisted seeded slideId: CI step writes `CI_SEEDED_SLIDE_ID` to repository variables for deterministic smoke focus.
- Retrieval validations: Added non-blocking checks for `slideId`, `bedId`, and `facilityId` in `runs` and `frames` sections.
- GHCR publish upgrades: Switched to multi-arch (`linux/amd64,linux/arm64`) and enabled SBOM/provenance attestations; annotations attached at manifest/index levels.
- Schema handling: Maintained gated steps to apply and verify `ai_analysis_*` tables via DSN; CI secret uses Supabase dashboard DSN.
- Build fix: Resolved TS typing error by normalizing metadata to `XyloBaseMetadata`.
- Tests: Added retrieval E2E/unit tests (intent prioritization, slide filtering, trace presence) to CI.

**Current State**
- Workflow builds locally and runs smoke tests against the container; seeded slide focus is now deterministic via repo variable.
- Retrieval API returns sections with observability and linkage metadata; CI validates structure and presence (non-blocking for linkage fields).
- AI analysis schema exists in Supabase and is gated for apply/verify in CI with DSN secret.
- GHCR publish job is gated; when enabled or manually dispatched, produces multi-arch images and attestations.

**Artifacts & Key Files**
- CI workflow: [/.github/workflows/backend-smoke-validate.yml](.github/workflows/backend-smoke-validate.yml)
- AI schema: [deepsoilbackendv4/sql/ai_analysis_tables.sql](deepsoilbackendv4/sql/ai_analysis_tables.sql)
- Seed script: [deepsoilbackendv4/scripts/seed-sample.js](deepsoilbackendv4/scripts/seed-sample.js)
- Retrieval service & route: deepsoilbackendv4/src/services/xyloRetrievalService.ts, deepsoilbackendv4/src/routes/xylo.ts
- Tests: deepsoilbackendv4/tests/xyloRetrievalService.e2e.test.ts, ...slide_filter.test.ts, ...trace.test.ts

**Tomorrow Checklist (Verification)**
- GHCR: Confirm package `ghcr.io/<owner>/deepsoilbackendv4` shows tags `sha-<sha>`, `<branch>`, `latest` (on main) and multi-arch manifests.
- Repo variable: Verify `CI_SEEDED_SLIDE_ID` is present in Actions → Variables and matches the latest seeded slideId.
- Smoke focus: Ensure retrieval smoke body includes `focus.slideIds` populated from `vars.CI_SEEDED_SLIDE_ID`.
- Linkage: Inspect retrieval JSON for `bedId` and `facilityId` presence in `runs` and `frames` sections; adjust indexing if missing.
- DSN psql: Re-run quick `psql` `\conninfo` and `\dt+ ai_analysis_*` from local using Supabase pooler DSN.
- Optional publish checks: Add a post-push manifest inspection step (skopeo/oras) to assert `amd64/arm64` platforms are present.

**How to Trigger**
- Manual publish:
  - Actions → Backend CI - build & smoke validate → Run workflow with input `publish=true`.
- Routine CI:
  - Push to `main` or `staging` with variables `PUBLISH_BACKEND_IMAGE=true` or schema gate `APPLY_AI_ANALYSIS_SCHEMA=true` as needed.

**Notes**
- Linkage checks are informational to avoid flakiness across data states; failures only block on core JSON structure.
- Deterministic seed removes non-repeatable behavior in smoke tests; retrieval focus respects seeded slideIds.
