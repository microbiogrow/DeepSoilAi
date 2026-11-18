# Mobile Build & Deploy (Phase 4)

**Scope:** compost-first MVP only. Garden, samples, and Xylo remain deferred.

## Required environment variables

Set these in Forgejo Actions secrets, EAS project env, or local `.env`:

- `EXPO_PUBLIC_API_URL` — backend API root, without `/api` (e.g. `https://api.deepsoil.ai` or `https://www.deepsoil.ai`)
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- optional: `EXPO_PUBLIC_API_DEBUG`

## Local verification

```bash
cd mobile
npm run typecheck
npm run smoke:contract
```

Device smoke checklist:

1. Login.
2. Create a pile with name + location.
3. Add first ingredient → recipe created and pile moves to `Recipe Prep`.
4. Add a second ingredient → recipe merges.
5. Mark recipe complete.
6. Activate pile.
7. Log buildout.
8. Log temperature, moisture, and turn.
9. Confirm detail page refreshes and turn/progress data changes.
10. Confirm free-tier locked pile shows `PILE_LOCKED` error.

## Verified locally (2026-11-17)

- `npm run typecheck` passed.
- `npm ci` resolves cleanly after pinning `react-native-worklets` to `0.8.3` for `react-native-reanimated@4.3.1` and `expo-linear-gradient` to `56.0.4` for SDK 56 Android autolinking.
- `npm run smoke:contract` passed 7/7.
- Expo web UI smoke against prod API passed: login, create pile, add first ingredient/recipe, log buildout, log temperature, log moisture, log turn.
- `npx expo export --platform all` produced web + iOS + Android bundles.
- Forgejo run 85 succeeded for Android/web and published `mobile-preview-d06d793e-85` with `android-preview.apk` and `mobile-web-export.zip`.
- Native device smoke and EAS iOS preview are still pending; EAS requires reusable iOS credentials and `EAS_IOS_READY=true`.

## Hybrid preview path (Forgejo Android/web + EAS iOS)

Forgejo Actions workflow: `.github/workflows/mobile-preview.yml`

Required Forgejo secrets:

- `EXPO_PUBLIC_API_URL` (optional default: `https://api.deepsoil.ai`)
- `EXPO_PUBLIC_SUPABASE_URL` (optional default: `https://ddsrypwylgrutelawafo.supabase.co`)
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `EXPO_TOKEN` for the iOS EAS job
- `EAS_IOS_READY=true` after reusable iOS internal-distribution credentials are configured; otherwise the iOS job is skipped

What the workflow does:

- Runs typecheck and contract smoke.
- Exports the web app into `mobile-web-export.zip`.
- Builds the Android preview APK locally on the Linux Forgejo runner.
- Publishes a Forgejo release tag `mobile-preview-<sha>-<run>` with `mobile-web-export.zip` and `android-preview.apk`.
- Runs the iOS preview through EAS cloud and prints the EAS build URL. If `EXPO_TOKEN` is missing or `EAS_IOS_READY` is not `true`, the iOS job is skipped.

Android preview APK:

```bash
cd mobile
npm run build:android:local
```

This local script requires JDK 17 and Android SDK; the Forgejo job installs those. Or let Forgejo build it via `mobile-preview.yml`. Download `android-preview.apk` from the Forgejo release and install it on an Android device.

iOS preview via EAS:

```bash
cd mobile
npm run build:preview:ios
```

Configure the EAS project ID and iOS credentials first. This is an **internal ad hoc build**, not TestFlight. Registered iPhone UDIDs must be added with `eas device:create` before the build. Use the EAS build link to install on a registered device.

For CI, EAS must have reusable internal-distribution credentials. If the workflow reports `Failed to set up credentials` / `couldn't find any credentials suitable for internal distribution`, run one interactive iOS preview build once on your machine:

```bash
cd mobile
npx eas-cli login
npx eas-cli device:create
npx eas-cli build --profile preview --platform ios
```

Then the non-interactive Forgejo EAS job can reuse the Expo-managed credentials. For refreshing the ad hoc device list in CI, add `--refresh-ad-hoc-provisioning-profile` and provide an App Store Connect API key through `EXPO_ASC_API_KEY_PATH`, `EXPO_ASC_KEY_ID`, and `EXPO_ASC_ISSUER_ID`, or store the key in Expo Services.

## Production builds

```bash
cd mobile
npm run build:production
```

`eas.json` has `development`, `preview`, and `production` profiles. Configure the EAS project ID/credentials before the first build. Production/TestFlight distribution uses EAS `production` plus `eas submit`.

## Notes

- The API contract is backend-driven; do not write compost data directly to Supabase from the app.
- Production API URL and Supabase keys must be supplied by the deployment environment, not committed.
