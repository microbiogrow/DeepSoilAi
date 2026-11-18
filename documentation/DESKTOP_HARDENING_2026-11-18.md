# Desktop Hardening and Download Implementation — 2026-11-18

**Status:** Implemented and verified locally.  
**Scope:** `DeepSoilAI/desktop` Electron app.  
**Related docs:** `desktop/docs/COMPREHENSIVE_AUDIT_2026-01-29.md`, `desktop/docs/ROBUSTNESS_IMPROVEMENTS.md`, `documentation/DESKTOP_APP_TS_ERRORS_RESEARCH.md`.

---

## Summary

The desktop app was audited for runtime bugs, media/download correctness, and Electron security gaps. The following fixes were implemented.

### 1. Auto-updater

- Removed the duplicate `get-update-status` IPC handler in production.
- Made `download-update` actually call `autoUpdater.downloadUpdate()`.
- Set explicit manual-download behavior with `autoDownload = false` and `autoInstallOnAppQuit = false`.
- Added download-in-progress state and error reporting.

### 2. IPC / preload contract

Added the missing bridge methods used by renderer code:

- `onAuthState`
- `onAccountSwitched`
- `onAuthRequired`
- `onOAuthCallback`
- `getSavedCredentials`, `saveCredentials`, `deleteCredentials`
- `setAuthToken`, `getAuthToken`, `getUserProfile`, `getUserOrgs`
- `getSupabaseUser`
- `claimSample` / `labClaimSample`
- `openExternalUrl`
- `cloudGet`, `syncNow`
- `copyFile`, `downloadCloudFile`
- `checkCameraConnection`
- `isPackaged`

Added corresponding main-process handlers for `auth:set-token` / `auth:get-token` and `cloud:download-file`.

### 3. Auth identity correctness

- Removed stale identity use after API-key removal and API-key replacement.
- Cleared `API_KEY_IDENTITY` on key changes and identity-resolution failures.
- Fixed renderer races in `Media`, `Dashboard`, and `Camera` by loading data only after resolving the authenticated user ID.

### 4. Media and download/export correctness

- Media page now uses DB-backed `getMediaForSlide(sampleId, slideId)` instead of the flat filesystem scan.
- Fixed the `MediaFile` field mismatch (`filePath`, `fileType`, `fileSize`, `timestamp`).
- Fixed slide filtering, delete-by-media-ID, and annotation/settings lookups.
- `exportSampleData` now copies media files into the selected directory and writes a manifest.
- `EnhancedGridModal` export now saves a real file via `showSaveDialog` + `copyFile`.
- Added `cloud:download-file` using the backend signed-download endpoint, atomic `.part` write, auth headers, and farm-key support.
- Report generation uses corrected media fields and validated write paths.

### 5. Storage

- Implemented recursive storage statistics.
- Implemented safe cleanup of temporary storage files.
- Storage directory/config lookups now use the loaded runtime config rather than a frozen default.
- Sanitized sample/slide/grid/depth/extension components used in media paths.

### 6. Electron hardening

- Registered the `media` scheme as privileged before app readiness.
- Registered the custom protocol before window creation.
- Fixed media protocol path containment using `path.relative` instead of prefix matching.
- `fs:writeFile` and `filesystem:copy-file` now use path allowlists tied to media/temp directories or the user-selected save dialog path.
- `api:fetch` now restricts absolute URLs to the configured API host and adds a 20-second timeout.
- `cloud:upload-file` validates that the source file is inside the media directory.
- Security setup now runs before window creation.
- Fixed `will-navigate` handling for `file:` / `media:` URLs and added `setWindowOpenHandler`.

### 7. Lint configuration

- Fixed invalid ESLint `extends` entry (`plugin:@typescript-eslint/recommended`).
- Fixed invalid `no-restricted-imports` configuration.

---

## Verification

- `npm test -- --runInBand`: 5 suites passed, 17 tests passed.
- `npm run type-check`: remaining errors are pre-existing and unrelated to this work:
  - missing `better-sqlite3` declarations
  - `SyncTest.tsx` `missingGridPositions` state typing
- `npm run lint`: config now loads; remaining errors are largely pre-existing in unrelated files.
- `git diff --check`: clean.

---

## Residual follow-ups

- Add `@types/better-sqlite3` or a minimal local declaration.
- Fix the `SyncTest.tsx` alignment-detail state type.
- Add UI/progress for cloud downloads if needed.
- Consider full media-cleanup policy separate from temporary-file cleanup.
- Continue reducing pre-existing lint errors.
