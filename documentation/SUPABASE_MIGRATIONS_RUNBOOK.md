# Supabase Migrations Runbook

**Last updated:** 2026-02-10
**Status:** WORKING — workflow runs successfully via `supabase link` + Management API

---

## How to Run Migrations

1. Go to **GitHub Actions** → **Database Migrate** → **Run workflow**
2. Select environment (`dev`, `staging`, `production`)
3. Click **Run workflow**

That's it. The workflow handles checkout, CLI setup, project linking, dry-run, and apply.

---

## Required GitHub Secrets (per environment)

Set these in **GitHub → Repo Settings → Environments → [env name] → Secrets**:

| Secret | Value | Where to find it |
|--------|-------|-------------------|
| `SUPABASE_ACCESS_TOKEN` | Personal access token | [supabase.com/dashboard/account/tokens](https://supabase.com/dashboard/account/tokens) |
| `SUPABASE_DB_PASSWORD` | Database password | Supabase Dashboard → Project Settings → Database |
| `SUPABASE_PROJECT_REF` | Project reference ID (e.g. `ddsrypwylgrutelawafo`) | From your project URL: `supabase.com/dashboard/project/<THIS>` |

**DO NOT** set `DB_URL` — we do not use direct database connection strings. See "Blockers" below for why.

---

## Migration File Naming Rules

Supabase CLI **silently skips** files that don't match its naming pattern. This cost us hours of debugging.

### Required format

```
<14-digit-timestamp>_<description>.sql
```

### Examples

```
✅ 20260209000100_add_subscription_columns.sql    (14 digits: YYYYMMDDHHmmss)
✅ 20260204103000_add_versioning_to_core_tables.sql

❌ 20260209-0001_add_subscription_columns.sql      (dash format — SILENTLY SKIPPED)
❌ 20260209_add_columns.sql                        (only 8 digits — SILENTLY SKIPPED)
❌ 001_add_columns.sql                             (no timestamp — SILENTLY SKIPPED)
```

The CLI prints `Skipping migration <file>... (file name must match pattern "<timestamp>_name.sql")` but does **not** fail the run. You must watch the logs.

### Generating a correct timestamp

```bash
# Generate a migration filename with correct timestamp
date -u +"%Y%m%d%H%M%S"
# Output: 20260210153000
# Use as: 20260210153000_my_migration.sql
```

---

## SQL Authoring Rules

### 1. Always use idempotent DDL

Every statement must be safe to re-run. Migrations can be re-applied after partial failures.

```sql
-- GOOD: Idempotent
CREATE TABLE IF NOT EXISTS public.my_table (...);
ALTER TABLE IF EXISTS public.my_table ADD COLUMN IF NOT EXISTS my_col TEXT;
CREATE INDEX IF NOT EXISTS idx_my_col ON public.my_table(my_col);
DROP TRIGGER IF EXISTS trg_my_trigger ON public.my_table;
CREATE OR REPLACE FUNCTION public.my_function() ...;

-- BAD: Will crash on re-run
CREATE TABLE public.my_table (...);           -- ERROR if exists
ALTER TABLE public.my_table ADD COLUMN my_col TEXT; -- ERROR if column exists
```

### 2. Know your table names — check the schema

The `soil_samples` table was renamed to `samples` in migration `20250613180136`. This caused a production migration failure. **Always verify table names against the actual database schema before writing migrations.**

Tables that have been renamed:
- `soil_samples` → `samples` (June 2025)
- `soil_sample_cores` → `sample_cores` (June 2025)
- `soil_sample_analysis_frames` → `sample_analysis_frames` (June 2025)

### 3. Wrap destructive operations in transactions

```sql
BEGIN;
  ALTER TABLE public.profiles DROP COLUMN IF EXISTS old_column;
  -- more changes
COMMIT;
```

---

## Blockers We Hit (and the fixes)

This section documents every blocker encountered during the Feb 2026 migration CI setup. **Read this if things break again.**

### Blocker 1: `container: supabase/cli:latest` — Docker image doesn't exist

**Symptom:** `docker pull denied` — workflow fails immediately.

**Root cause:** There is no `supabase/cli` image on Docker Hub. Many online guides reference it incorrectly.

**Fix:** Use the official GitHub Action:
```yaml
- uses: supabase/setup-cli@v1
  with:
    version: latest
```

---

### Blocker 2: IPv6-only database host — GitHub runners can't connect

**Symptom:** `Network is unreachable` when running `supabase db push --db-url`.

**Root cause:** Supabase database hosts (`db.<ref>.supabase.co`) resolve to **IPv6 only** (AAAA records, zero A records). GitHub-hosted runners have **no IPv6 default route** — they only have link-local `fe80::` addresses. TCP connections to IPv6 addresses silently fail.

**Proof:**
```
$ dig +short A db.ddsrypwylgrutelawafo.supabase.co
(empty — no IPv4)

$ dig +short AAAA db.ddsrypwylgrutelawafo.supabase.co
2600:1f18:2e13:9d02:e5e8:34d8:a811:730c
```

**Why this blocks:** Any `--db-url` pointing at `db.<ref>.supabase.co` will **never** connect from a GitHub-hosted runner. This is a platform-level incompatibility, not a configuration error.

**Fix:** Don't use `--db-url`. Use `supabase link` + `--linked` mode (see Blocker 4).

---

### Blocker 3: Supabase session pooler — SCRAM auth failure

**Symptom:** `failed SASL auth (invalid SCRAM server-final-message received from server)`

**Root cause:** After hitting Blocker 2, we rewrote `DB_URL` to point at the Supabase connection pooler (`aws-0-us-east-1.pooler.supabase.com:5432`) which has IPv4. The TCP connection succeeds but **SCRAM-SHA-256 authentication fails** because the Supabase pooler (Supavisor) doesn't correctly proxy the SCRAM handshake for the Go `pgx` client library that `supabase db push` uses internally.

**Fix:** Don't use `--db-url` at all. Use `supabase link` + `--linked` mode.

---

### Blocker 4 (THE FIX): Use `supabase link` + Management API

**Solution:** Instead of direct Postgres connections, use the Supabase Management API over HTTPS:

```yaml
- name: Link project
  env:
    SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
  working-directory: supabase
  run: supabase link --project-ref "${{ secrets.SUPABASE_PROJECT_REF }}"

- name: Push migrations
  env:
    SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
  working-directory: supabase
  run: supabase db push --linked --password "${{ secrets.SUPABASE_DB_PASSWORD }}"
```

**Why this works:** `supabase link` communicates with `api.supabase.com` over HTTPS (port 443, IPv4). It establishes the project context. Then `supabase db push --linked` uses the Management API to coordinate the migration push. The API server connects to the database from within Supabase's own infrastructure where IPv6 works fine. Your CI runner never opens a Postgres connection.

---

### Blocker 5: `environment:` mapping required for scoped secrets

**Symptom:** Secrets load as empty strings. Workflow runs but every secret is blank.

**Root cause:** GitHub environment-scoped secrets only load when the job has `environment:` set:

```yaml
jobs:
  migrate:
    environment: ${{ inputs.environment }}   # ← REQUIRED
```

Without this line, `${{ secrets.SUPABASE_ACCESS_TOKEN }}` resolves to empty even if the secret is correctly set in the environment.

---

### Blocker 6: YAML syntax kills the Run button

**Symptom:** The "Run workflow" button disappears from the GitHub Actions UI.

**Root cause:** Any YAML parse error in the workflow file silently removes it from the UI. GitHub does not show an error — the workflow just vanishes. Common causes:
- Tab characters (YAML only allows spaces)
- Non-ASCII characters (emoji, smart quotes)
- Incorrect indentation in multi-line `run:` blocks
- `environment:` used as both a string and a mapping in the same file

**Prevention:**
```bash
# Validate before pushing
python3 -c "
import yaml
with open('.github/workflows/db-migrate.yml') as f:
    yaml.safe_load(f)
print('YAML valid')
"
```

---

### Blocker 7: Migration filenames silently skipped

**Symptom:** Migrations exist in `supabase/migrations/` but `db push` doesn't apply them. No error.

**Root cause:** Filenames like `20260209-0001_name.sql` don't match the required `<14-digit-timestamp>_name.sql` pattern. The CLI prints a skip message but exits 0.

**Fix:** Always use `YYYYMMDDHHmmss` format (14 digits, no dashes, no separators).

---

### Blocker 8: Stale table references in migrations

**Symptom:** `ERROR: relation "public.soil_samples" does not exist (SQLSTATE 42P01)`

**Root cause:** An earlier migration renamed `soil_samples` → `samples`. A later migration still referenced the old name.

**Prevention:** Before writing any migration, check the current schema. If referencing a table, `grep` the migration history for renames:

```bash
grep -r "RENAME TO\|RENAME TABLE" supabase/migrations/
```

---

## Architecture Decision: Why Not `--db-url`

Direct database connections from GitHub Actions to Supabase will not work reliably because:

1. **Supabase DB hosts are IPv6-only** — GitHub runners are IPv4-only
2. **The pooler breaks SCRAM auth** — pgx client vs Supavisor incompatibility
3. **Connection strings contain secrets** — longer strings are harder to manage and rotate

The `supabase link` approach:
- Uses HTTPS (port 443) — works everywhere
- Authenticates via access tokens — standard API auth
- The Supabase API server connects to the DB internally — no network issues
- Access tokens can be scoped and rotated independently

**Never go back to `--db-url` for CI/CD.**

---

## Workflow File Location

```
.github/workflows/db-migrate.yml
```

## Quick Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| Run button missing | YAML parse error | Validate YAML, check for tabs/non-ASCII |
| Secrets are empty | Missing `environment:` in job | Add `environment: ${{ inputs.environment }}` |
| "Missing secrets" error | Secrets not in the right environment | Add to GitHub → Settings → Environments → [name] |
| Migration silently skipped | Wrong filename format | Rename to `YYYYMMDDHHmmss_name.sql` |
| "relation does not exist" | Table was renamed in earlier migration | Check migration history for `RENAME TO` |
| "Network is unreachable" | Using `--db-url` with direct DB host | Switch to `supabase link` + `--linked` |
| "failed SASL auth" | Using `--db-url` with pooler host | Switch to `supabase link` + `--linked` |
