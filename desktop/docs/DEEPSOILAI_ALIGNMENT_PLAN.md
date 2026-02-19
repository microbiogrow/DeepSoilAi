# DeepSoilAI Desktop ↔ Online Alignment Plan (2026-01-29)

## Objectives
- Unify data models and workflows between desktop and DeepSoil.ai web.
- Enable reliable offline-first capture with secure, resumable cloud sync.
- Preserve provenance, auditability, and rich metadata for scientific utility.

## Scope
- Entities: Sample, Slide, CaptureSession, Media (Image/Video), OrganismAnnotation, MicroscopeSettings.
- Flows: Create → Capture → Annotate → Review → Sync → Publish.
- Cross-cutting: Auth, storage, filenames, versioning, error handling.

## Shared Data Model
- IDs: UUIDv4 for `sample`, `slide`, `media`, `session` to avoid collisions.
- Minimal required fields:
  - Sample: id, name, type, collection_date, location, user_id.
  - Slide: id, sample_id, slide_number, description.
  - CaptureSession: id, sample_id, slide_id, started_at, operator.
  - Media: id, sample_id, slide_id, session_id, kind (image|video), grid_position, depth_level, file_path, checksum_sha256, created_at.
  - OrganismAnnotation: id, media_id, taxon_id, name, confidence, tags[].
  - MicroscopeSettings: id, media_id, objective, tube_mag, total_mag, exposure_ms, gain, white_balance, illumination, notes.
- Version fields: `schema_version`, `app_version`, `device_id`, `os` for provenance.

## Auth & Identity
- Desktop stores OAuth/OIDC access + refresh tokens for DeepSoil.ai (Keychain on macOS).
- Map local `user_id` to cloud identity; enforce org/project scoping.
- Token refresh handled by a background job with exponential backoff.

## Sync Strategy
- Offline-first; append-only local DB with immutable media rows + mutable metadata rows.
- Sync units:
  - Media upload: file + sidecar JSON (metadata, provenance).
  - Metadata upsert: organisms, microscope settings, session info.
- Conflict resolution:
  - Use `updated_at` + `actor_id`; cloud as source of truth for shared fields.
  - Merge arrays (e.g., tags) by union; annotate conflicts in an audit log.
- Transport:
  - Chunked uploads (5–20MB), resumable; SHA-256 verification.
  - Batch metadata upserts (50–200 items/request).
- Retry/backoff: jittered exponential; pause/resume; user feedback in UI.

## API Contracts (Draft)
- Media Upload: POST `/api/media` multipart(file, metadata.json) → { mediaId, checksum }.
- Metadata Upsert: POST `/api/media/:id/metadata` JSON → 200.
- Samples/Slides CRUD: GET/POST/PATCH endpoints with pagination; filter by `userId`/org.
- Delta Sync: GET `/api/sync/delta?since=...` returns updated entities + tombstones.
- Webhooks (optional): notify desktop of long-running processing completion.

## Filenames & Storage
- Filename: `DSAI_<timestamp>_<sampleId>_<slideId>_<grid>_<depth>.<ext>`.
- Sidecar: `DSAI_<mediaId>.json` with full metadata + provenance.
- Directory structure: `/Samples/<sampleName>/Slides/<slideNumber>/<grid>/<depth>/...` (desktop); cloud stores by mediaId.

## Provenance & Audit
- Record: device model, app version, SDK/capture method, operator, timestamps.
- Keep a local audit trail for corrections/edits + sync events.

## UX Alignment
- Shared steps: select sample/slide → preview → capture → annotate → review → sync.
- Consistent terminology and statuses (e.g., “Captured”, “Synced”, “Needs Review”).

## Milestones
1. Schema harmonization and metadata sidecar generation.
2. Upload + metadata upsert endpoints implemented and authenticated.
3. Sync queue, progress UI, retry/backoff.
4. Conflict handling and audit logging.
5. End-to-end user flow parity tests across desktop/web.
