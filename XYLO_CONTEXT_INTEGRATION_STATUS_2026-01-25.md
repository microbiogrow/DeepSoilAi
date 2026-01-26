# Xylo Context Integration Status — 2026-01-26

## 1. Overview

This document tracks the current status of data integration into the Xylo context-passing system, with a focus on soil samples, cores, slides, frames, and microscopy data.

Goals:
- Align Xylos internal document model with the real user workflow and UI.
- Keep token usage efficient while preserving enough structure for rich, farm-specific reasoning.
- Make it easy to extend patterns to compost and garden systems.

## 2. Indexed Xylo Entity Types (Today)

Currently implemented Xylo document entity types:
- `compost_pile`
- `compost_reading`
- `garden_bed`
- `facility`
- `biology_sample`
- `biology_sample_slide`
- `biology_sample_frame`
- `biology_sample_run`
- `plant`
- `application_event`

All entities are stored in `xylo_documents` (with embeddings) via the Supabase writer and retrieved via the `match_xylo_documents` helper. Token accounting is wired into the enhanced context builder and Xylo chat flow.

## 3. Ground Truth Sample Model (DB + UI)

Canonical hierarchy for biology samples:
- **Sample** (`samples`)
  - Represents an aggregate area sample.
  - Linked to user, facility, bed, etc.
- **Cores** (`sample_cores` + `sample_core_media`)
  - Multiple GPS pulls (cores) within the sample area.
  - Each core has lat/lon, notes, and optional media.
- **Slides** (`slides`)
  - Each slide is a "pull" from the aggregate sample material.
  - A sample can have multiple slides.
- **Frames** (`sample_analysis_frames`)
  - Grid locations on a slide (e.g., A1, C3).
  - Each frame is the unit of biological counting.
- **Frame Media** (`sample_frame_media`)
  - Multiple images/videos per frame, used by the ML/analysis pipeline.

Frontend canonical types (used by UI, MCP, and Xylo builders):
- `SoilSampleDetails` (sample + nested cores + slides).
- `SoilSampleCore`.
- `Slide`.
- `Frame`.
- `FrameMedia`.

## 4. Xylo Documents vs. Sample Hierarchy

### 4.1 Sample-Level: `biology_sample`

- **Source:** `samples` table plus core summary fields (count + bounding box + notes).
- **Semantics:**
  - Represents the area-level biological snapshot at the aggregate sample level.
  - Encodes how many cores were taken and the coverage of the area.
  - Linked to facility and garden bed where available.
- **Purpose:**
  - Give Xylo a high-level understanding of "this sample as a place" and how well it was sampled.

### 4.2 Frame-Level: `biology_sample_frame`

- **Source:** `sample_analysis_frames` (+ joined metadata) via `analysisDataService`.
- **Key fields:**
  - `sampleId`, `slideId`, `frameCoordinate`.
  - Location context (lat/lon, location name, depth, cover, recent rain, crop stage).
  - Biology metrics (bacterial/fungal biomass, protozoa/nematodes, dominance, diversity, pathogen flags).
  - Supporting soil measurements (pH, EC, OM%, bulk density) and qualitative notes.
- **Links:**
  - Related entities: `biology_sample` (frame_of_sample), `garden_bed` (sample_of), `facility` (located_in).
  - `sourcePointers` back to `sample_analysis_frames`.
- **Purpose:**
  - Provide Xylo with per-frame biological context that is tied back to the parent sample, slide, and system context.

### 4.3 Run-Level: `biology_sample_run` (Slide = Run)

- **Source:** Aggregation over `sample_frame_data` for each slide of a sample. Implemented by `createBiologySampleRunForSample` which now emits one run per slide.
- **Key fields:**
  - Identity/timing: `sampleId`, `slideId`, `slideNumber`, `runId` (== `slideId`), `runLabel`, `startedAt`, `completedAt`.
  - Aggregates: per‑slide frame count, mean organism metrics, diversity score, dominant community, pathogen summary, notes.
  - Optional links: `facilityId`, `bedId`, `plantingId`.
- **Semantics:**
  - Each slide IS a sample run. We do not create separate sample‑level runs to avoid confusion and redundancy.
- **Purpose:**
  - Enable slide‑level comparisons to coach users toward standardized technique, while keeping docs compact for RAG.

## 5. MCP Provider Alignment

- **SampleProvider (MCP):**
  - Fetches the same structure the user sees in the UI:
    - Sample → cores → slides → frames → frame data (+ latest AI analysis per frame).
  - Provides structured context for tools and deterministic logic, complementary to vector-based Xylo docs.
- This ensures that:
  - Xylos RAG can work with high-level and summarized docs.
  - Tools can drill into precise rows and nested objects without re-indexing everything.

## 6. What Is *Not* Yet Modeled as Xylo Docs

Intentional omissions to keep token usage and index size under control:

- **No standalone core-level docs:**
  - `sample_cores` are summarized in `biology_sample` docs (count + coverage), not indexed individually.
- **No media/image docs:**
  - `sample_frame_media` is fully wired in backend + UI and used for AI analysis, but we do not index each image as a separate Xylo document.
  - Xylo operates on the derived biology metrics rather than raw image metadata.
- **Run granularity:**
  - `biology_sample_run` is now per‑slide. The aggregator emits one run per slide with `runId = slideId` and `runLabel = "Slide N"`.

## 7. Current Integration Health

- **Backend plumbing:**
  - Indexing events are wired for `biology_sample`, `biology_sample_frame`, and `biology_sample_run`.
  - Supabase writer is used consistently for Xylo docs and embeddings.
- **Precomputed summaries:**
  - Per-slide frames summary is embedded in `biology_sample_run` to reduce runtime summarization.
- **Frontend alignment:**
  - Sample detail and slide views use the canonical `SoilSampleDetails` / `Slide` / `Frame` / `FrameMedia` types.
  - Authentication for the sample detail page is corrected to forward a proper Supabase access token to the backend.
- **Retrieval endpoint:**
  - `/api/xylo/retrieval/query` now accepts `focus.slideIds` to support slide-specific filtering from the inspector.
- **Observability:**
  - Retrieval decision logs (intent, limits, token estimates, compaction) persisted with correlation IDs to `logs/xylo-retrieval-decisions.jsonl`.
- **Context builder:**
  - Enhanced Xylo context builder combines:
    - General RAG documents,
    - Xylo domain docs (`xylo_documents`),
    - MCP providers (including `SampleProvider`),
    - With token accounting for both retrieval and indexing.

## 8. Next Steps / Options

Short-term, high-leverage steps if/when desired:

1. **Retrieval tuning for comparisons:**
   - Bias retrieval for queries like "compare these samples over time" or "how has this area changed" to:
     - Prefer `biology_sample` + `biology_sample_run` docs,
     - Pull in the most informative `biology_sample_frame` docs when needed.

2. **CI smoke hardening:**
  - Add a health loop with timeout in backend smoke.
  - Optionally seed a sample/slide and assert a minimal retrieval bundle.

3. **Extend patterns to compost and garden systems (future, optional):**
  - Mirror the "frame  run" pattern where useful:
    - Compost: per-pile readings & batches  potential `compost_pile_run` summaries.
    - Garden beds / plants: periodic snapshots  potential `garden_bed_run` or `plant_run` snapshots.

This document should be updated as we introduce new Xylo entity types, change run granularity, or expand context patterns to additional domains (compost, garden, facilities).