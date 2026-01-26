# Xylo Context Integration — Status Update (2026-01-26)

This note captures the current state of our Xylo context integration work so we can pause and resume confidently. It summarizes what we implemented, the API/UI behavior, verification steps, and next priorities.

---

## Overview
We added a focused “retrieval bundle” for Xylo that assembles small, useful slices of indexed user data (biology samples, runs, frames, and related entities) for a given query and optional focus (sample/bed/facility/plant). The bundle powers a new insights panel on the Sample Detail page.

---

## What We Implemented

- Backend retrieval service
  - File: deepsoilbackendv4/src/services/xyloRetrievalService.ts
  - Export: `getXyloRetrievalBundle(params)`
  - Sections returned (key → label):
    - `entitySummaries` → "Sample, bed, facility & application summaries"
    - `runs` → "Run-level comparisons"
    - `frames` → "Frame-level snapshots"
  - Behavior:
    - Fetches via `getXyloContextForQuery()` with `scopes=['entity_summary']` and entity-type filters per section.
    - Applies optional focus filters (sampleIds, bedIds, facilityIds, plantIds) using robust metadata matching (supports snake/camel keys).
    - Sanitizes limits (defaults: summary=5, runs=3, frames=2; max=12) and over-fetches (x2) to offset post-filter losses.

- Backend route (authenticated)
  - File: deepsoilbackendv4/src/routes/xylo.ts
  - Route: `POST /api/xylo/retrieval/query`
  - Validation: zod schema enforces `query` (required), `focus` (optional), and `limits` (optional, int 0–12).
  - Returns: `{ query, appliedFocus?, sections: [...] }` where each section includes `key`, `label`, `targetEntityTypes`, `limit`, and `documents`.

- Frontend API + Types
  - Types file: frontendv4/src/lib/types.ts
    - Adds retrieval types: `XyloRetrievalSectionKey`, `XyloRetrievalSection`, `XyloRetrievalResponse`, `XyloContextDocumentSnippet`.
    - Keys are camelCase: `entitySummaries | runs | frames`.
  - API client: frontendv4/src/lib/api/xyloApi.ts
    - Adds `getXyloRetrievalBundle(payload)` which POSTs to `xylo/retrieval/query`.

- Frontend UI: Sample Insights Panel
  - Component: frontendv4/src/components/features/xylo/XyloSampleInsightsPanel.tsx
  - Integration point: Sample detail page (renders the panel beneath analysis section).
  - UI behavior:
    - Issues a sample-focused query and displays three section cards (Entity summaries, Run comparisons, Frame highlights).
    - Loading skeletons, error state with retry, and refresh action.
    - Shows similarity percentage and key metadata chips (sample/bed/facility) when available.

---

## Contract Details

Request (POST /api/xylo/retrieval/query):
```json
{
  "query": "Compare biology sample ABC with adjacent beds …",
  "focus": {
    "sampleIds": ["<uuid>"],
    "bedIds": ["<uuid>"],
    "facilityIds": ["<uuid>"],
    "plantIds": ["<uuid>"]
  },
  "limits": {
    "summary": 4,
    "runs": 3,
    "frames": 2
  }
}
```

Response:
```json
{
  "query": "...",
  "appliedFocus": { "sampleIds": ["<uuid>"] },
  "sections": [
    {
      "key": "entitySummaries",
      "label": "Sample, bed, facility & application summaries",
      "targetEntityTypes": ["biology_sample", "garden_bed", "facility", "plant", "application_event"],
      "limit": 4,
      "documents": [
        {
          "docId": "...",
          "userId": "...",
          "entityType": "biology_sample",
          "entityId": "...",
          "scope": "entity_summary",
          "title": "...",
          "body": "...",
          "metadata": { "sampleId": "...", "bedId": "..." },
          "similarity": 0.87
        }
      ]
    },
    { "key": "runs", ... },
    { "key": "frames", ... }
  ]
}
```

Notes:
- `documents` come from existing Xylo indexing and are already aligned to `XyloContextItem` shape.
- Focus filtering is conservative: if strict filtering yields zero, it returns original matches to avoid empty sections.

---

## Verification Steps

Backend (requires auth):
1) Start backend as usual (ensure Supabase env is configured).
2) Test endpoint with a known sampleId:
```bash
curl -s -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  http://localhost:<port>/api/xylo/retrieval/query \
  -d '{
    "query": "Compare biology sample <SAMPLE_NAME> (<SAMPLE_ID>) with adjacent beds",
    "focus": {"sampleIds": ["<SAMPLE_ID>"]},
    "limits": {"summary": 4, "runs": 3, "frames": 2}
  }' | jq '.sections[].key'
```
Expected: keys include `entitySummaries`, `runs`, `frames`.

Frontend:
1) Run the frontend and navigate to a biology sample’s detail page.
2) Verify the “Xylo Retrieval Preview” panel renders three cards with documents.
3) Use the Refresh action to confirm updates and loading states.

---

## Fixes Made Today

- Normalized section key naming across backend and frontend
  - Changed backend key from `entity_summaries` → `entitySummaries` (camelCase) to match frontend types/UI.
  - File updated: deepsoilbackendv4/src/services/xyloRetrievalService.ts

- Slide = Run decision implemented
  - Aggregator now emits one `biology_sample_run` per slide (`runId = slideId`, `runLabel = "Slide N"`).
  - Builder includes `slideId`/`slideNumber` in metadata and links `run_of_slide`.
  - Retrieval label clarified to "Run-level (per-slide) comparisons".
  - Files updated:
    - deepsoilbackendv4/src/services/analysisDataService.ts (per-slide aggregation + indexing)
    - deepsoilbackendv4/src/services/xyloIndexing/documentBuilders/biologySampleRun.ts (slide metadata)
    - deepsoilbackendv4/src/services/xyloRetrievalService.ts (label text)

---

## Current Repo Health

- Frontend ESLint: clean for touched files.
- Backend ESLint: broader repo-wide issues exist but are unrelated to this feature; the new service file is formatted and lint-clean.

---

## Next Steps

- E2E Validation
  - Run both apps together and confirm end-to-end retrieval + rendering using a real sample.

- Tests (follow-up)
  - Add a small unit test around `normalizeFocus` and `matchesFocus` to lock in filtering behavior.

- UX polish
  - Consider linking document chips to their source entities.
  - Add a toggle to include/exclude cross-bed/facility context.

- Performance/limits
  - Re-evaluate section limits for token and UI density trade-offs after usage.

---

## Quick Reference (Key Files)
- Retrieval service: deepsoilbackendv4/src/services/xyloRetrievalService.ts
- Retrieval route: deepsoilbackendv4/src/routes/xylo.ts
- Frontend types: frontendv4/src/lib/types.ts
- Frontend API: frontendv4/src/lib/api/xyloApi.ts
- Insights panel: frontendv4/src/components/features/xylo/XyloSampleInsightsPanel.tsx
