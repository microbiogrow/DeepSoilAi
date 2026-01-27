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
 - Compost support: Retrieval now includes `compost_pile` in entity summaries and `compost_reading` in frames; compost-focused queries bias toward more readings.
 - Date range focus: Retrieval `focus` supports `pileIds`, `dateFrom`, `dateTo` for filtering compost readings by pile and time window.
 - API schema: Route `/api/xylo/retrieval/query` accepts the extended `focus` fields with ISO date validation and ordering.
 - Compost trend analysis: New optional `compostTrends` section aggregates compost readings per pile; route accepts `hints` with `compostTrends` and optional `granularity` (day/week/month).
 - Date-only refinement: Route normalizes plain dates (YYYY-MM-DD) to start/end-of-day UTC for `dateFrom`/`dateTo`.
 - Frontend polish: Added compost sparkline hover tooltips with per-bucket details (start/end, avg/min/max, count) and compact legend; granularity-aware stroke/markers.
 - Name provider: Introduced and integrated `PileNamesProvider` to cache and resolve friendly pile names app-wide; compost layout wrapped; actions and detail page now use provider-based names.
 - CI visibility: Added a non-blocking info check step in backend CI to assert `compostTrends` appears when `hints.compostTrends=true`, logging results for observability.

**Current State**
- Workflow builds locally and runs smoke tests against the container; seeded slide focus is now deterministic via repo variable.
- Retrieval API returns sections with observability and linkage metadata; CI validates structure and presence (non-blocking for linkage fields).
- AI analysis schema exists in Supabase and is gated for apply/verify in CI with DSN secret.
- GHCR publish job is gated; when enabled or manually dispatched, produces multi-arch images and attestations.
 - Frontend trends page and pile detail view render compost trend series with tooltips; friendly pile names are resolved via provider across compost routes.
 - Non-blocking CI info check confirms `compostTrends` presence when hinted; retrieval structure validations remain stable.

**Artifacts & Key Files**
- CI workflow: [/.github/workflows/backend-smoke-validate.yml](.github/workflows/backend-smoke-validate.yml)
- AI schema: [deepsoilbackendv4/sql/ai_analysis_tables.sql](deepsoilbackendv4/sql/ai_analysis_tables.sql)
- Seed script: [deepsoilbackendv4/scripts/seed-sample.js](deepsoilbackendv4/scripts/seed-sample.js)
- Retrieval service & route: deepsoilbackendv4/src/services/xyloRetrievalService.ts, deepsoilbackendv4/src/routes/xylo.ts
- Tests: deepsoilbackendv4/tests/xyloRetrievalService.e2e.test.ts, ...slide_filter.test.ts, ...trace.test.ts
 - Compost tests: deepsoilbackendv4/tests/xyloRetrievalService.compost.test.ts, ...compost_bias.test.ts, ...pile_focus.test.ts, ...date_range.test.ts, ...readings_summary.test.ts
 - Trend tests: deepsoilbackendv4/tests/xyloRetrievalService.compost_trends.test.ts
 - Frontend trends: frontendv4/src/components/features/compost/CompostTrendsPreview.tsx, frontendv4/src/components/features/xylo/CompostSeriesPreview.tsx
 - Name provider: frontendv4/src/components/providers/PileNamesProvider.tsx; compost layout wrapper at frontendv4/src/app/compost/layout.tsx
 - Pile actions/detail page: frontendv4/src/components/features/compost/CompostPileDetailActions.tsx, frontendv4/src/app/compost/[pileId]/page.tsx

**Tomorrow Checklist (Verification)**
- GHCR: Confirm package `ghcr.io/<owner>/deepsoilbackendv4` shows tags `sha-<sha>`, `<branch>`, `latest` (on main) and multi-arch manifests.
- Repo variable: Verify `CI_SEEDED_SLIDE_ID` is present in Actions → Variables and matches the latest seeded slideId.
- Smoke focus: Ensure retrieval smoke body includes `focus.slideIds` populated from `vars.CI_SEEDED_SLIDE_ID`.
- Linkage: Inspect retrieval JSON for `bedId` and `facilityId` presence in `runs` and `frames` sections; adjust indexing if missing.
- DSN psql: Re-run quick `psql` `\conninfo` and `\dt+ ai_analysis_*` from local using Supabase pooler DSN.
- Optional publish checks: Add a post-push manifest inspection step (skopeo/oras) to assert `amd64/arm64` platforms are present.
 - Compost focus: Hit retrieval with `focus.pileIds` and a date range; confirm readings filter and increased readings in compost queries.
 - API validation: Send malformed dates to confirm 400 validation error and correct message.
 - Provider propagation: Spot-check compost pages to confirm friendly names resolve consistently (header, actions, QR, Xylo widget, toast on trends).
 - Tooltip UX: Validate monthly vs weekly/day hover behavior and accessibility (SVG title present; tooltip readable).

**How to Trigger**
- Manual publish:
  - Actions → Backend CI - build & smoke validate → Run workflow with input `publish=true`.
- Routine CI:
  - Push to `main` or `staging` with variables `PUBLISH_BACKEND_IMAGE=true` or schema gate `APPLY_AI_ANALYSIS_SCHEMA=true` as needed.

**Notes**
- Linkage checks are informational to avoid flakiness across data states; failures only block on core JSON structure.
- Deterministic seed removes non-repeatable behavior in smoke tests; retrieval focus respects seeded slideIds.
 - Compost intent increases readings; date-range focus strictly filters to timestamped docs.
 - Provider caching avoids redundant pile-name fetches; compost routes wrapped for shared state. CI info checks remain non-blocking to avoid flakiness.

**Pickup Notes (Context Feature)**
- Backend retrieval: Intent-biased, focus-gated, observability-rich; compostTrends aggregation available with `hints` and `granularity`.
- Frontend: Trends preview consumes `compostTrends` and renders sparkline + stats; provider-based friendly names used across compost pages.
- CI/CD: Hardened build/smoke with schema-gated apply/verify; GHCR multi-arch publish gated; info check logs `compostTrends` hint behavior.
- Pending optional tasks: Broaden provider usage to additional compost widgets, refine sparkline hover UX, and add more CI info assertions if desired.
