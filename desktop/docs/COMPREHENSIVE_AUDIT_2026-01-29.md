# DeepSoilAI Desktop — Comprehensive Project Audit (2026-01-29)

## Overview
- Purpose: Capture current state, identify risks/gaps, and define a phased execution plan.
- Scope: Camera pipeline (SDK/Web API/native), IPC/preload, storage/DB, UI/workflows, build/release, testing.

## Current State Summary
- **Camera Feed**: ToupCam SDK live streaming functional via canvas pipeline; fallbacks for Web API and native/FFmpeg/OpenCV in place.
  - Renderer entry point and lifecycle in [src/renderer/pages/Camera.tsx](../src/renderer/pages/Camera.tsx).
  - Frame callback registration and event delivery via IPC in [src/main/index.ts](../src/main/index.ts).
- **IPC/Preload**: `electronAPI` exposes camera control, status, frame events, and stream info.
  - Bridge defined in [src/main/preload.ts](../src/main/preload.ts); types in [src/renderer/types/electron.d.ts](../src/renderer/types/electron.d.ts).
- **Storage & Database**: Organized media storage and SQLite services implemented; mock DB fallback present.
  - Services under [src/main/services](../src/main/services); storage/config in [storage.ts](../src/main/services/storage.ts).
- **UI/Workflow**: Grid system, modern controls, capture workflows are implemented; grid-media population and gallery enhancements pending per roadmap.
- **Build/Packaging**: Electron + Vite, `electron-builder` targets macOS/Windows; native addon resources configured in [package.json](../package.json).
- **Documentation**: Status and roadmap are detailed in [README.md](../README.md), [ROADMAP.md](../ROADMAP.md), [TODO.md](../TODO.md), and [CURRENT_CONTEXT.md](../CURRENT_CONTEXT.md).

## Strengths
- End-to-end camera integration: SDK callback → IPC → renderer canvas → capture & metadata flow.
- Resilience: Multiple fallbacks (mock stream, native capture polling), cleanup routines for streams/canvas/listeners.
- Clear documentation and release artifacts present (see [release/](../release)).
- Modular services for camera, storage, DB, media capture.

## Risks & Issues
- **Lifecycle races**: `startPreview()` performs direct DOM mutations and can be triggered from multiple places (status updates, focus/visibility, manual). Guarded by `isSettingUp`, but overlapping triggers risk inconsistent state.
- **Heartbeat disabled**: Recovery logic is commented out due to restart loops; silent frame stalls may persist without monitoring.
- **Listener lifecycle**: Frequent global `removeAllListeners('camera:frame-data')` can disrupt other subscribers (e.g., health monitors). Prefer scoped subscriptions and a renderer event hub.
- **Native capture polling**: Interval cleanup exists but must be verified across all stop/unmount paths to prevent leaks.
- **Metadata naming flow**: Enhanced filename generation only partially completed; ensure consistent consumption across capture modes and DB records.
- **Testing coverage**: Minimal unit tests; no integration/system tests for camera lifecycle, IPC, or storage.
- **Mock DB in production**: Ensure release builds do not default to `mock-database.ts`.
- **Error handling**: Many try/catch blocks swallow errors; logging is verbose without structured aggregation.
- **Direct DOM ops**: Bypasses React reconciliation; can lead to orphaned nodes and harder-to-reason lifecycle.
- **Video encoding**: FFmpeg pipeline has TODOs; start/append/stop lifecycle and finalization require completion.

## Gaps Identified (from source TODOs)
- **Media capture pipeline**: Real image processing/format conversion and robust frame-to-video encoding.
- **Storage operations**: Delete/import/export, stats, cleanup, and safety checks.
- **DB integration**: Consistent save/query of media records with full metadata (sample/slide/grid/depth).
- **UI grid population**: Ensure captured media appears in grid and gallery views.

## Phased Plan

### Immediate (1–2 days)
- **Preview lifecycle stabilization**:
  - Make `startPreview()/stopPreview()` idempotent and single-flight; shift DOM management to React-rendered elements.
  - Centralize listener management with a renderer event hub; local components subscribe/dispose safely.
- **Heartbeat monitoring**:
  - Reintroduce heartbeat with backoff and a recovery-in-progress guard to prevent restart loops.
- **Metadata → Filename flow**:
  - Verify `captureImage()` metadata is consumed for `DSAI_timestamp_sampleId_slideId_gridPosition_depth.ext` across all capture paths.
- **Unit tests (targeted)**:
  - Lifecycle guard tests; filename generation edge cases.

### Short Term (1–2 weeks)
- **Grid/media integration**: Populate grid and gallery from DB/storage using `sampleId/slideId/gridPosition/depth`.
- **Video capture pipeline**: Finalize MP4 encoding; validate FFmpeg presence; error recovery & cleanup.
- **Storage ops**: Implement delete/import/export and stats endpoints; path traversal safeguards.
- **Logging/diagnostics**: Introduce structured logging (levels, channels); reduce console spam; add a diagnostics panel.

### Medium Term (2–4 weeks)
- **UX polish**: Live controls, zoom/pan/measure tools, presets; maintain performance.
- **Testing**: Integration tests for IPC and camera lifecycle; smoke e2e exercising start/stop/capture.
- **Release readiness**: macOS codesigning/notarization; auto-updater validation; preflight checks (permissions, camera availability, storage dirs).

## Concrete Next Actions
- Create `cameraStreamManager` (renderer utils) to encapsulate start/stop/cleanup policy and event hub.
- Implement `useCameraHeartbeat()` hook with guarded recovery and backoff; consume in `Camera.tsx`.
- Complete metadata-driven filename mapping in main services:
  - Verify flows in [media-capture.ts](../src/main/services/media-capture.ts), [storage.ts](../src/main/services/storage.ts), and IPC paths in [src/main/index.ts](../src/main/index.ts).
- Add unit tests for lifecycle guards and filename generation.
- Verify grid population and gallery views pull captured media correctly.

## References
- Renderer camera page: [src/renderer/pages/Camera.tsx](../src/renderer/pages/Camera.tsx)
- IPC & handlers: [src/main/preload.ts](../src/main/preload.ts), [src/main/index.ts](../src/main/index.ts)
- Services: [src/main/services](../src/main/services)
- Roadmap & status: [README.md](../README.md), [ROADMAP.md](../ROADMAP.md), [TODO.md](../TODO.md), [CURRENT_CONTEXT.md](../CURRENT_CONTEXT.md)

---

## 2026-11-18 Implementation Update

This audit's storage/media/download and IPC risks were addressed in the desktop codebase.

- Auto-updater duplicate `get-update-status` handler removed; `downloadUpdate()` now calls `autoUpdater.downloadUpdate()`.
- Missing preload/IPC bridge methods added (`onAuthState`, auth/keychain methods, `cloudGet`, `syncNow`, `claimSample`, `copyFile`, `downloadCloudFile`, etc.).
- Auth identity races fixed in `Media`, `Dashboard`, and `Camera`; stale identity cleared on API-key changes.
- Media page now uses DB-backed `getMediaForSlide` and corrected `MediaFile` fields.
- Real media export/copy and cloud signed-download implemented.
- Storage stats and temporary cleanup implemented.
- Media protocol path containment, write/copy allowlists, `api:fetch` host restriction, upload path validation, and startup security ordering hardened.
- ESLint config fixed; residual lint/type errors are pre-existing.

Full record: [../documentation/DESKTOP_HARDENING_2026-11-18.md](../../documentation/DESKTOP_HARDENING_2026-11-18.md)

---
Last updated: 2026-11-18
Owner: Engineering