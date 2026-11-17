# Mobile App Plan Status (Compost-First)

**Last updated:** 2026-11-17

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

## Phase 4 status

- `eas.json` with development/preview/production profiles.
- Package scripts: `typecheck`, `smoke:contract`, `build:preview`, `build:production`.
- `scripts/contract-smoke.mjs` — 7 contract checks, all passing.
- `docs/BUILD_AND_DEPLOY.md` — env vars, device smoke checklist, EAS beta/production steps.
- Expo web UI smoke against prod API passed: login, create pile, add first ingredient/recipe, log buildout, log temperature, log moisture, log turn.
- Local `npx expo export --platform all` succeeded for web, iOS, and Android bundles.
- Added runtime dependencies found by smoke/build: `react-native-svg`, `react-native-web`, `react-dom`, `expo-linear-gradient`, `react-native-worklets`.
- Fixed moisture GET envelope: backend returns `{ data, count }`; mobile unwraps `data`.

## Current gaps

- Native iOS/Android device smoke is still pending (no simulator/device available).
- Preview/production EAS build verification is still pending; EAS is blocked by missing Expo login/project credentials.
- Alerts panel, safety report, and cookbook browsing UI are not built.
- Garden, samples, Xylo, camera/microscopy, offline, and notifications remain deferred.

## Next

User supplies Expo/EAS login or `EXPO_TOKEN` plus project ID for preview/production build; native device smoke when a simulator/device is available. Then close Phase 4.
