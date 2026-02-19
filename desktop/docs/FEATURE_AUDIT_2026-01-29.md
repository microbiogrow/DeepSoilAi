# Feature Audit — DeepSoilAI Desktop (2026-01-29)

## Camera & Preview
- Stream Types: Web API (`getUserMedia`), native/ffmpeg/opencv (image polling), ToupCam SDK.
- Manager: `cameraStreamManager` centralizes preview lifecycle, frame handlers, DOM cleanup.
- Pause/Throttle: Canvas handler supports throttle and pause via `getPaused()`.
- Heartbeat: Hook in place with cooldown; currently guarded to prevent restart loops.

## Capture & Media
- Modes: basic still, high-res still with quality/format; video MP4 test; grid navigation and quick snap.
- Naming: Enhanced filename via desktop; sidecar metadata to be standardized (see metadata spec).
- Workflow: `captureSession` tracks grid position/depth; quick sample/slide creation.

## Metadata & Annotations
- Current: passes organisms array and basic capture context to `captureImage()`.
- Planned: organism taxonomy, confidence, tags; microscope settings (objective, tube mag, total mag, exposure, gain).
- Sidecar: JSON with provenance + schema version.

## Local Database
- Entities: samples, slides, media, positions (grid), annotations (planned), sessions.
- Needs: constraints & indexes review; migrations/versioning policy; checksum storage.

## Sync & Cloud Integration
- Status: Not implemented fully; alignment plan drafted.
- Needs: upload endpoints, metadata upsert, delta sync, resumable transfers, conflict resolution.

## Reliability & Observability
- Cleanup: centralized DOM cleanup; handler scoping to avoid global listener conflicts.
- Logging: lightweight throttled logs in canvas handler; error messages in UI.

## Packaging & Release
- Electron builder artifacts present; mac targets; release scripts.

## Testing
- Jest + JSDOM; unit tests for stream manager (DOM helpers, converter); room for integration tests.

## Gaps / Recommendations
- Implement full metadata sidecar and DB schema.
- Build sync queue + API integration, with retries.
- Expand tests to end-to-end flows and error cases.
- Add settings UI for microscope presets and organism annotations.
