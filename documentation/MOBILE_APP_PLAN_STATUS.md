# Mobile App Plan Status (Compost-First)

**Last updated:** 2026-11-18

The authoritative mobile plan and tracker live in the workspace docs:

- `docs/mobile-app-plan/PLAN.md`
- `docs/mobile-app-plan/PROGRESS.md`
- `docs/mobile-app-plan/CURRENT_STATE.md`

Because the workspace root is not a git repo, those files are not committed here; this file records the committed code status.

## Committed work

| Phase | Status | Commit |
|-------|--------|--------|
| 0 — Docs + contract baseline | ✅ Complete | `d889b32` |
| 1 — Compost pile core | ✅ Code complete | `75f56f2` |
| 2 — Recipe / ingredient builder | ✅ Code complete | `75f56f2` |
| 3 — Activation, buildout, telemetry | ✅ Code complete | `d38e291` |
| 4 — EAS profiles, contract smoke, build/deploy docs | ✅ Committed | `0242b81` |
| 4 — Verification deps, moisture envelope, docs | ✅ Committed | `f1bf526` |

## Pending changes

- `.github/workflows/mobile-preview.yml` — hybrid Forgejo Android/web + EAS iOS preview workflow.
- `mobile/package.json` — preview/export scripts.
- `mobile/docs/BUILD_AND_DEPLOY.md` — hybrid build instructions.
- `documentation/MOBILE_APP_PLAN_STATUS.md` — status update.

## Phase 4 status

- `eas.json` with development/preview/production profiles.
- Package scripts: `typecheck`, `smoke:contract`, `build:preview`, `build:preview:ios`, `build:preview:android`, `build:android:local`, `export:web`, `build:production`.
- `scripts/contract-smoke.mjs` — 7 contract checks, all passing.
- `docs/BUILD_AND_DEPLOY.md` — env vars, device smoke checklist, hybrid Forgejo/EAS preview steps, and production steps.
- Expo web UI smoke against prod API passed: login, create pile, add first ingredient/recipe, log buildout, log temperature, log moisture, log turn.
- Local `npx expo export --platform all` succeeded for web, iOS, and Android bundles.
- Added runtime dependencies found by smoke/build: `react-native-svg`, `react-native-web`, `react-dom`, `expo-linear-gradient`, and `react-native-worklets@0.8.3` (exact pin for `react-native-reanimated@4.3.1`; earlier `0.13.1` broke `npm ci`) and `expo-linear-gradient@56.0.4` (exact SDK 56 pin; `58.0.4` broke Android Expo autolinking).
- Fixed moisture GET envelope: backend returns `{ data, count }`; mobile unwraps `data`.
- Added hybrid preview path:
  - `.github/workflows/mobile-preview.yml`: Forgejo checks/web export + Android APK, published as a Forgejo release.
  - EAS iOS preview job when `EXPO_TOKEN` is configured and `EAS_IOS_READY=true`.
  - Android local build script and iOS-specific EAS script.

## Current gaps

- Forgejo workflow run 85 succeeded for Android/web and published release `mobile-preview-d06d793e-85` with `android-preview.apk` and `mobile-web-export.zip`. Earlier runs failed on `npm ci`, artifact upload, Android SDK license acceptance, release-token auth, and `expo-linear-gradient` autolinking.
- EAS iOS preview has not yet succeeded; it requires `EXPO_TOKEN`, EAS project ID, reusable internal-distribution iOS credentials, and `EAS_IOS_READY=true`. Non-interactive CI fails if credentials are not set up, so the iOS job is now gated/skipped until ready.
- Native iOS/Android device smoke is still pending (no simulator/device available).
- Alerts panel, safety report, and cookbook browsing UI are not built.
- Garden, samples, Xylo, camera/microscopy, offline, and notifications remain deferred.

## Next

Forgejo Android/web artifacts are available. Next: configure reusable iOS credentials, set `EAS_IOS_READY=true`, run EAS iOS preview, install both artifacts on devices, and do native smoke. Close Phase 4 after artifacts are installed and tested.
