# Mobile Build & Deploy (Phase 4)

**Scope:** compost-first MVP only. Garden, samples, and Xylo remain deferred.

## Required environment variables

Set these in EAS project env or local `.env`:

- `EXPO_PUBLIC_API_URL` — backend API base (e.g. `https://www.deepsoil.ai/api` or the backend host)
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

## Beta / preview builds

```bash
cd mobile
npm run build:preview
```

- iOS: use the EAS/TestFlight build link.
- Android: use the EAS APK/internal distribution link.

## Production builds

```bash
cd mobile
npm run build:production
```

`eas.json` has `development`, `preview`, and `production` profiles. Configure the EAS project ID/credentials before the first build.

## Notes

- The API contract is backend-driven; do not write compost data directly to Supabase from the app.
- Production API URL and Supabase keys must be supplied by the deployment environment, not committed.
