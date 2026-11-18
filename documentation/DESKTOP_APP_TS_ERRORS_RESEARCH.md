# Electron Desktop App — TypeScript Error Research Log

**Date created:** 2026-07-02  
**Last reviewed:** (pending next review)  
**Status:** 🔄 Open — awaiting developer decisions before fixes

---

## Overview

The Electron desktop app (`DeepSoilAI/desktop`) is the only component in the workspace with TypeScript compilation errors. All four services build cleanly in DSAI_backend, DSAI_frontend, and MBG_xylo (0 errors each).

**Total:** 32 errors across 26 files. **None are runtime-breaking** — the app runs fine locally. These exist as compile-time noise that blocks clean CI, IDE autocomplete, and future refactoring safety.

---

## Error Inventory by Group

### Group A — `better-sqlite3` Missing Type Declarations (TS7016) × 25 errors

| File | Line | Issue |
|---|---|---|
| `src/main/services/database/alignment.repository.ts` | 1 | No @types for native addon |
| `src/main/services/database/analysis.repository.ts` | 1 | Same |
| `src/main/services/database/annotations.repository.ts` | 1 | Same |
| `src/main/services/database/connection.ts` | 4 | Same |
| `src/main/services/database/equipment.repository.ts` | 1 | Same |
| `src/main/services/database/frames.repository.ts` | 1 | Same |
| `src/main/services/database/index.ts` | 8 | Same |
| `src/main/services/database/media.repository.ts` | 1 | Same |
| `src/main/services/database/microscope-settings.repo.ts` | 1 | Same |
| `src/main/services/database/migrations.ts` | 4 | Same |
| `src/main/services/database/samples.repository.ts` | 1 | Same |
| `src/main/services/database/schema.ts` | 4 | Same |
| `src/main/services/database/slide-defaults.repo.ts` | 1 | Same |
| `src/main/services/database/slides.repository.ts` | 1 | Same |
| `src/main/services/database/sync/conflicts.repository.ts` | 1 | Same |
| `src/main/services/database/sync/events.repository.ts` | 1 | Same |
| `src/main/services/database/sync/metrics.repository.ts` | 1 | Same |
| `src/main/services/database/sync/outbox.repository.ts` | 1 | Same |

**Impact:** Zero at runtime. All these files run perfectly fine — `better-sqlite3` ships its own runtime bindings, just has no `.d.ts` file.  
**Decision needed:** One of:
- Install `@types/better-sqlite3` via npm if one exists
- Add a single manual stub file with the minimal SQLite3 type interface (one-time investment)
- Mark `better-sqlite3` as `skipLibCheck: false` workaround in tsconfig

---

### Group B — Missing Properties on ElectronAPIBridge (renderer → main IPC bridge)

#### B1: `onSlideUpdate` — TS2551 (Slides.tsx:157)

- **Renderer code:** `window.electronAPI.onSlideUpdate((payload) => {...})`
- **Backend fact:** Main process *already emits* this event on 3 IPC paths:
  - Line 752: `win.webContents.send('slide:update', { action: 'created', slide })`
  - Line 800: `win.webContents.send('slide:update', { action: 'updated', slide })`
  - Line 821: `win.webContents.send('slide:update', { action: 'deleted', slideId })`
- **Missing piece:** The EventEmitter bridge typedef (`ElectronAPIBridge.onSlideUpdate`) doesn't exist. Other similar events like `onSampleUpdate`, `onCameraUpdate`, `onMediaUpdate` do exist in the type definition — this one just wasn't added to the API contract.
- **Impact:** Slides.tsx cannot subscribe to slide lifecycle events; real-time slide sync UI break.

#### B2: `getUSBDeviceInventory` — TS2339 (CameraSettings.tsx:85, useCameraConnection.ts:45)

- **Renderer code:** `window.electronAPI.getUSBDeviceInventory()`
- **Question for investigation:** Does the main process have an IPC handler registered for this? Check `cameraService.ts`, `CameraDriverManager`, and `CameraUtilityBridge`. If it does, we just need to add it to the bridge typedef. If not, we may need a new IPC handler first.
- **Impact:** Camera settings page can't enumerate USB device inventory (distinct from listing cameras).

---

### Group C — Missing Property on Local State Type (SyncTest)

#### C1: `missingGridPositions` — TS2339 (SyncTest.tsx:435)

**Current local state type (line 14 of SyncTest.tsx):**
```ts
{ slideId: string; name: string; gridPositions: number; frames: number; media: number; orphanMedia: number }
```

**Renderer code tries to read:** `sl.missingGridPositions`

- **UI context:** The page *does* render a column "Missing Grid (top 5)" with the value `(sl.missingGridPositions || []).slice(0,5).join(', ')`. This means:
  - Either the IPC call to `getAlignmentDetails` already returns this field from main process and it's just not typed here.
  - Or the column renders blank/null at runtime because the field isn't passed either way.
- **Action needed before fix:** Confirm whether `getAlignmentDetails()` (in `src/main/services/database/alignment.repository.ts`) actually returns `missingGridPositions` in its slide diagnostic results.

---

### Group D — Missing Module Declarations

#### D1: SVG import (Layout.tsx:10) — TS2307

`Layout.tsx` imports `'../assets/images/MBG_vector.svg'`. The bundler handles it at runtime, but TypeScript has no declaration for `.svg` module imports.

- **Standard fix:** Add to `src/renderer/types/vite-env.d.ts` (or `globals.d.ts`):
  ```ts
  declare module '*.svg' {
    const content: string;
    export default content;
  }
  ```

#### D2: camera.ts optional params — TS2345 × 3 errors (lines 629, 631, 655)

`options.metadata.gridPosition`, `options.metadata.sampleId`, and `options.metadata.slideId` are typed as `string | undefined` but passed to functions that require a non-optional string parameter. Runtime works fine because the caller always supplies these in practice; TypeScript is just flagging a potential undefined injection.

---

### Group E — Implicitly Typed Callback Parameters (auto-updater.ts) × 5 errors (TS7006)

Five callbacks on `autoUpdater.on()` events have unnamed parameters: `(info)`, `(progressObj)`, `(err)`. These should be typed with the corresponding types from `electron-updater` or a manual inline interface to shut off the warnings.

---

### Group F — Dashboard.tsx Always-Truets (TS2774 at line 305)

- **Issue:** A condition checks a function reference rather than calling it: `if (someFunction)` instead of `if (someFunction())`. Since functions are always truthy in JS, this will always pass evaluation.
- **Investigation needed:** Was the intent to call and check the result, or is the check intentional?

---

## Domain Concepts Reference

### Sample → Slide → Frame Hierarchy (relevant to B1, C1)

```
Sample (one per lab collection event)
├── Slides (multiple slides prepared from that sample's cores)
│   ├── Frames (microscope images captured on slide)
│   └── Media files (photos, calibration images)
└── Core log entries (collection metadata: coordinates, depth, status)
```

- **`onSlideUpdate` bridge method** — Should listen to IPC events `slide:update`, `slide:created`, `slide:updated`, `slide:deleted` sent when slides change in the database. Main process emits all 3; only the typedef is missing.
- **`missingGridPositions`** — A sync diagnostic field representing which grid positions of a slide have no associated media. Used in SyncTest page to tell the user what they need to capture next.

---

## Decisions Required Before Fixing

| # | Question | Options |
|---|---|---|
| 1 | `better-sqlite3` types — how to resolve? | A: Install @types package<br>B: Write manual stub (recommended — minimal)<br>C: Add compiler override in tsconfig |
| 2 | `getUSBDeviceInventory` — main process handler exists? | If yes → add bridge typedef only. If no → need IPC handler + typedef. |
| 3 | `missingGridPositions` in SyncTest — data actually returned? | Verify against `alignment.repository.ts:getAlignmentDetails()`. If yes → extend local state type. If no → may be dead UI code. |
| 4 | Optional params in `camera.ts:buildCloudPath` call — which pattern? | A: Make downstream function accept optional<br>B: Add `|| ''` fallback at call site (faster, less invasive) |
| 5 | How often should this research doc be re-audited? | Suggestion: Before every release cycle or when Electron desktop changes >5 files. |

---

## Files Requiring Inspection on Next Review Session

When we return to fix these, the following files will need live inspection first:

1. `src/main/services/camera.ts` — check what `buildCloudPath` signature actually accepts
2. `src/main/services/database/alignment.repository.ts` — verify `getAlignmentDetails` return shape including `missingGridPositions`
3. Check IPC handler registration for `getUSBDeviceInventory` in main process setup code (index.ts / camera services)
4. `Dashboard.tsx:305` — confirm intent of the always-true condition

---

*This document should be reviewed every time Electron app changes are made to ensure findings match current state.*

---

## 2026-11-18 Update

- **B1 `onSlideUpdate`** — fixed: added to `src/renderer/types/electron.d.ts`; preload already emitted the bridge event.
- **B2 `getUSBDeviceInventory`** — fixed: added to `electron.d.ts` with the actual `{ devices, timestamp, platform }` return shape.
- **Group C `missingGridPositions`** — still open; current `npm run type-check` reports this as a pre-existing SyncTest typing issue.
- **Group A `better-sqlite3` declarations** — still open; type-check still reports TS7016 errors.
- **ESLint config** — fixed in `desktop/.eslintrc.json`; lint now loads, though many pre-existing lint errors remain.

See `DESKTOP_HARDENING_2026-11-18.md` for the implementation record.
