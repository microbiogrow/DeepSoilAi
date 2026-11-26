# DB Migrate — corrupt loose object incident (2026-11-26)

**Workflow:** `db-migrate.yml` (Database Migrate)
**Run:** #98 (triggered by push of `9c446df` to `main`)
**Result:** failure at the checkout step, before any migration ran.

## What happened

`actions/checkout` fetched `9c446df96f` and the remote reported:

```text
remote: error: inflate: data stream error (incorrect data check)
remote: error: corrupt loose object 'b30446b1f6f387d62c2f6b9a08d684d705ca028f'
remote: fatal: loose object b30446b1f6f387d62c2f6b9a08d684d705ca028f
         (stored in ./objects/b3/0446b1f6f387d62c2f6b9a08d684d705ca028f) is corrupt
remote: aborting due to possible repository corruption on the remote side.
```

The fallback checkout then failed because `GITHUB_SERVER_URL` resolved to `http://192.168.10.95:3000`, producing an invalid URL:

```text
fatal: unable to access 'https://http://192.168.10.95:3000/groot/DeepSoilAI.git/':
Could not locate host: http
```

## Object involved

```text
b30446b1f6f387d62c2f6b9a08d684d705ca028f
desktop/sdk/toupcam/linux/x64/libtoupcam.so
size: 59,430,392 bytes (~57 MB)
```

This is a large committed SDK binary (`libtoupcam.so`), likely stored without Git LFS. A 57 MB blob inflating incorrectly suggests the loose object was truncated or partially written on the Forgejo side.

## Impact

- The migration was already applied to Supabase manually via MCP:
  - `20261125001439` `add_material_inventory_schema`
  - `20261125001735` `add_material_inventory_functions`
  - `20261125003215` `fix_inventory_consumption_constraints`
- Verified live: 6 tables, 41 `material_definitions` rows, 1 `compost_volume_templates` row, 4 RPCs.
- The committed migration file `20261124120000_add_material_inventory.sql` is present on `main` but its CI run never reached `supabase db push`.
- Local `git fsck` on the clone is clean; the corruption is on the Forgejo remote object store.

## Next actions

1. Fix the remote object: `git fsck` / re-pack on Forgejo, or repush `.git` after removing the corrupt loose object.
2. Prefer Git LFS for `desktop/sdk/toupcam/**/*.so`.
3. Fix the fallback URL construction: `GITHUB_SERVER_URL` already includes the scheme, so `https://${GITHUB_SERVER_URL}` produces `https://http://...`. Use `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}.git` without the extra `https://`.
4. Re-trigger a fresh Database Migrate run after the fix.
