# Supabase Migrations Runbook (Forgejo)

**Last updated:** 2026-09-24
**Status:** WORKING — `Database Migrate` workflow is green on Forgejo (Runs #67, #68).
**Platform:** Forgejo `groot/DeepSoilAI` (self-hosted) — **NOT GitHub Actions**.

> Full incident history and forensics for the Sept 2026 Forgejo migration effort:
> [DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md](DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md)

---

## How to Run Migrations

Migrations are run by the **`Database Migrate`** workflow (`.github/workflows/db-migrate.yml`), which executes on the Forgejo self-hosted runner. There are **two** ways to trigger it:

### 1. Automatic (push) — preferred

Push a change that touches a file matching `supabase/migrations/*.sql` on `main`:

```bash
date -u +"%Y%m%d%H%M%S"          # → e.g. 20260924150000
# create supabase/migrations/20260924150000_my_change.sql
git add supabase/migrations/ && git commit -m "db(migrations): ..." && git push origin main
```

The workflow triggers automatically on `push → main`, paths `supabase/migrations/*.sql`.

> ⚠️ **Editing an already-applied migration** re-triggers the workflow but is **safe**: `supabase db push` is version-keyed (`<timestamp>_name.sql`), so a changed file whose version is already applied is skipped. Do not change applied migrations for schema changes though — create a **new** file instead (see SQL Authoring Rules).

### 2. Manual (workflow dispatch)

Forgejo UI → **Repo → Actions → Database Migrate → Run workflow** → choose environment (`production` default, or `dev`/`staging`) → **Run workflow**.

> The `environment` input is currently **informational** — the migration target is whatever project `SUPABASE_PROJECT_REF` points to (production). Do not rely on it to segregate environments unless env-scoped linking is added.

### ⚠️ CRITICAL: "Re-run" reuses the pinned SHA

Forgejo's **Re-run job** re-executes the workflow at the **original run's pinned commit SHA**. If you push a fix and click the old run's "Re-run", you will re-test **stale code** — you'll "see" the bug you just fixed. Confirmed in the wild: Run #61 appeared twice (12:54, 13:13) both at `387132e`.

**Always trigger a FRESH run** (new dispatch or a push) after committing a fix. Never debug against a re-run.

---

## Secrets (Forgejo repo-level, not environment-scoped)

Set these in **Forgejo → `groot/DeepSoilAI` → Settings → Actions → Secrets**:

| Secret | Value | Where to find it |
|--------|-------|-------------------|
| `SUPABASE_ACCESS_TOKEN` | Personal access token | <https://supabase.com/dashboard/account/tokens> |
| `SUPABASE_DB_PASSWORD` | Database password | Supabase Dashboard → Project Settings → Database |
| `SUPABASE_PROJECT_REF` | Project reference ID (e.g. `ddsrypwylgrutelawafo`) | From project URL: `supabase.com/dashboard/project/<THIS>` |

**Notes:**

- **Repo-level** secrets — Forgejo does not use GitHub-style environment-scoped secrets for this workflow.
- **`SUPABASE_DB_PASSWORD` is the live database password** and is passed to `supabase link` / `db push --linked`. If the password is rotated, **you must update this secret** (see Blocker 13 for the 28P01 incident).
- **DO NOT set `DB_URL`** — we never use direct connection strings. `DB_URL` is **dead**: the references in `SECRETS_INVENTORY.md` predate the `supabase link` architecture (historical Blocker 2/3).
- **DO NOT add a job-level `environment:` key** to this workflow. On Forgejo/act_runner it is treated as a **runner-LABEL requirement** (no runner labelled `production` exists), which leaves the job **queued forever**. Secrets resolve from the repo secrets above.

The `Validate secrets` step fails fast (exit 1) with a clear message if any of the three secrets are missing/empty.

---

## Migration File Naming Rules

Supabase CLI **silently skips** files that don't match its naming pattern. This has cost us hours of debugging.

### Required format

```
<14-digit-timestamp>_<description>.sql
```

### Examples

```
✅ 20260209000100_add_subscription_columns.sql    (14 digits: YYYYMMDDHHmmss)
✅ 20260729163800_backfill_custody_events.sql

❌ 20260209-0001_add_subscription_columns.sql      (dash format — SILENTLY SKIPPED)
❌ 20260209_add_columns.sql                        (only 8 digits — SILENTLY SKIPPED)
❌ 001_add_columns.sql                             (no timestamp — SILENTLY SKIPPED)
```

The CLI prints `Skipping migration <file>... (file name must match pattern "<timestamp>_name.sql")` but does **not** fail the run. Watch the `List pending migrations` step output.

### Generating a correct timestamp

```bash
date -u +"%Y%m%d%H%M%S"
# Use as: 20260924150000_my_migration.sql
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

### 2. Watch NOT NULL + unique-index pitfalls (NULLS NOT DISTINCT)

`CREATE UNIQUE INDEX ... NULLS NOT DISTINCT` on **nullable** columns will throw `SQLSTATE 23505` if committee-placeholder rows already share `(null, null, ...)`. If a unique index must apply to nullable columns, **dedupe first**:

```sql
DELETE FROM public.sample_frame_media m
USING (
  SELECT ctid
  FROM (
    SELECT ctid,
           row_number() OVER (
             PARTITION BY frame_id, bucket, path
             ORDER BY ctid
           ) AS rn
    FROM public.sample_frame_media
  ) t
  WHERE rn > 1
) d
WHERE m.ctid = d.ctid;

CREATE UNIQUE INDEX IF NOT EXISTS uq_sample_frame_media_link
  ON public.sample_frame_media (frame_id, bucket, path)
  NULLS NOT DISTINCT;
```

This exact pattern fixed the 23505 failure in migration `20260729163500_media_checksum_and_uniqueness.sql` (Blocker 14).

### 3. Know your table names — check the schema

Tables that have been renamed (grep migrations for `RENAME TO` before writing SQL):

- `soil_samples` → `samples` (June 2025)
- `soil_sample_cores` → `sample_cores` (June 2025)
- `soil_sample_analysis_frames` → `sample_analysis_frames` (June 2025)

### 4. Wrap destructive operations in transactions

```sql
BEGIN;
  ALTER TABLE public.profiles DROP COLUMN IF EXISTS old_column;
  -- more changes
COMMIT;
```

---

## Print Mapping — What each workflow step does

The workflow (`db-migrate.yml`) runs these steps in order:

| # | Step | Notes |
|---|------|-------|
| 0 | Checkout repository | `actions/checkout@v4`; on failure falls through to step 1 |
| 1 | Fallback checkout with retry | Manual `git init` + `https://x-access-token:${GH_TOKEN}@${GITHUB_SERVER_URL}...` clone, 8 attempts, increasing backoff. Only runs if step 0 failed (status 4 = skipped when checkout OK). |
| 2 | Identify target environment | Emits `environment` for the summary; prints trigger reason |
| 3 | Install Supabase CLI (binary download) | Downloads **pinned v2.117.0** `supabase_linux_amd64.tar.gz` from GitHub Releases → `/usr/local/bin/supabase`. **Not** `supabase/setup-cli@v1` — that Action cannot resolve on Forgejo (Blocker 10). To upgrade: bump the version in this step (see "Pinning the Supabase CLI"). |
| 4 | Validate secrets | Fails fast if any Supabase secret is missing |
| 5 | Link Supabase project | `supabase link --project-ref ... --password ...` (non-interactive override) |
| 6 | Repair orphaned remote migrations | `supabase migration list --linked` → detect remote-only versions → `migration repair --status reverted`. Errors are **captured and surfaced** (no `|| true` masking — Blocker 12). |
| 7 | List pending migrations | `ls -1 migrations/` |
| 8 | Dry-run migrations | `supabase db push --linked --dry-run` |
| 9 | Apply migrations | `supabase db push --linked` |
| 10 | Migration summary | Success banner only (`if: success()`) |

---

## Architecture Decision: Why `supabase link` and Never `--db-url`

Direct Postgres connections from CI to Supabase do not work reliably:

1. **Supabase DB hosts are IPv6-only** — historical GitHub runners are IPv4-only.
2. **The pooler breaks SCRAM auth** — Go `pgx` client vs Supavisor incompatibility (`failed SASL auth (invalid SCRAM server-final-message ...)`).
3. **Connection strings embed secrets** — harder to manage and rotate.

The `supabase link` approach:
- Uses HTTPS (port 443) — works everywhere.
- Authenticates via the Management API (`SUPABASE_ACCESS_TOKEN`).
- `db push --linked` coordinates through the API server, which connects to the DB from Supabase's own infrastructure — **your CI runner never opens a Postgres connection**.
- `--password` supplied at CLI time avoids the interactive prompt (Blocker 11).

**Never go back to `--db-url` for CI/CD.**

---

## Blockers We Hit (historical + Forgejo era)

> GitHub-era blockers (Feb 2026) are kept for historical context. Forgejo-era blockers (Sept 2026) are the ones you'll likely hit again.

### GitHub-era (February 2026) — historical

| # | Blocker | Symptom | Fix |
|---|---------|---------|-----|
| 1 | `container: supabase/cli:latest` | `docker pull denied` | No such image on Docker Hub; use Action/binary install |
| 2 | IPv6-only DB host | `Network is unreachable` with `--db-url` | Use `supabase link` + `--linked` |
| 3 | Session pooler SCRAM auth | `failed SASL auth ... invalid SCRAM` | Use `supabase link` + `--linked` |
| 4 | THE FIX: link + Management API | — | HTTPS, no Postgres from runner |
| 5 | `environment:` required for scoped secrets | Secrets load empty (GitHub) | `environment: ${{ inputs.environment }}` — **do NOT do this on Forgejo** (see note above) |
| 6 | YAML syntax kills Run button | Workflow vanishes from UI | Validate YAML; no tabs/non-ASCII |
| 7 | Migration filenames silently skipped | Migrations not applied, no error | `YYYYMMDDHHmmss_name.sql` |
| 8 | Stale table references | `relation "public.soil_samples" does not exist` (42P01) | grep migration history for `RENAME TO` |

### Forgejo era (September 2026) — the current production blocker list

| # | Blocker | Symptom | Root cause | Fix (commit) |
|---|---------|---------|-----------|--------------|
| 9 | Re-run reuses pinned SHA | Re-ran runs showed old code | Forgejo re-run pins the original commit SHA | Always trigger a **fresh** dispatch/push (no commit) |
| 10 | `supabase/setup-cli@v1` unresolvable | Run #60 fails in setup | act_runner resolves Actions against `code.forgejo.org`; repo isn't there | Direct binary download of latest CLI (`387132e`) |
| 11 | CLI version/config warnings | Warnings + behavior drift | Pinned `v1.187.8` emitted `Unknown config fields` for `config.toml` | Use **latest** CLI tarball |
| 12 | `supabase link` interactive prompt | Hang / prompt fails in CI | CLI prompts for DB password without `--password` | Pass `--password` + env `SUPABASE_DB_PASSWORD` (`c526f3a`) |
| 13 | `migration list/repair` without `--linked` | Command needs project context | Not linked | Add `--linked` (`c526f3a`) |
| 14 | `|| true` masked errors | Warnings swallowed; false "No orphaned" | `set -e` + `|| true` hid `migration list` failure | `set +e` capture + explicit WARNING (`ef6f8a2`) |
| 15 | Wrong `SUPABASE_DB_PASSWORD` | `SQLSTATE 28P01` auth failure at apply | Secret held an old/incorrect DB password | **Rotated real DB password + updated Forgejo secret** (user action, 2026-09-24) |
| 16 | `NULLS NOT DISTINCT` unique index on nullable cols | `SQLSTATE 23505` duplicate key at apply | `uq_sample_frame_media_link(frame_id, bucket, path)` on nullable `sample_frame_media` with duplicate placeholder rows | Dedupe via `row_number() OVER (PARTITION BY frame_id, bucket, path ORDER BY ctid)` before `CREATE UNIQUE INDEX` (`e3d5b6a`) |

**Result:** Runs #67 and #68 are **green** end-to-end (`e3d5b6a` and `8f116ac` on `main`). Migrations through `20260729163800_backfill_custody_events.sql` are applied.

---

## Workflow Security / Hygiene (dormant GitHub workflows)

GitHub mirror repos of `groot/*` **do not run** the active pipelines anymore:

- `db-migrate.yml` — runs on **Forgejo** only.
- `deploy-compose.yml` — runs on **Forgejo** only.
- `deploy-staging.yml`, `sanity.yml` — **guarded dormant** (`jobs.*.if: false`) for diagnostic use.
- `desktop-release.yml` — gated to GitHub only (`github.server_url == https://github.com`) so it supports desktop releases but can never half-fire on Forgejo.

See `DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md → Workflow state` for the full matrix.

---

## Debugging & Troubleshooting

### Quick table

| Symptom | Cause | Fix |
|---------|-------|-----|
| Job stays in "queued" forever | Job has `environment:` key OR no free runner | Remove `environment:`; check runner health (`forgejo-runner`) |
| Re-run still shows old code | Forgejo re-run pins original SHA | Push fix / fresh dispatch |
| `FATAL: Missing secrets` | Secret empty in Forgejo repo secrets | Add to `groot/DeepSoilAI` → Settings → Actions → Secrets |
| `SQLSTATE 28P01` | Wrong `SUPABASE_DB_PASSWORD` | Rotate DB password, update secret, fresh run |
| `SQLSTATE 23505` | Unique index on nullable col w/ duplicates | Dedupe rows first (see rule 2 above) |
| `Unknown config fields for "config.toml"` | Old CLI | Use current pinned CLI version (step 3) |
| Migration silently skipped | Wrong filename format | Rename to `YYYYMMDDHHmmss_name.sql` |
| `relation "..." does not exist` | Table renamed in earlier migration | Grep for `RENAME TO` |
| `Network is unreachable` / `failed SASL auth` | Someone reintroduced `--db-url` | Revert to `supabase link` + `--linked` |

### Reading run logs (SSH to the Forgejo host)

Logs live on the Forgejo host inside container `forgejo` at:

```
/data/gitea/actions_log/groot/DeepSoilAI/<hexdir>/<taskid>.log.zst
# hexdir = hex(task_id), e.g. task 117 → dir "75", file 117.log.zst
```

Retrieve and decode (from any machine with SSH to `ripper`):

```bash
ssh ripper 'ssh root@192.168.10.95 "docker exec forgejo sh -c \"base64 /data/gitea/actions_log/groot/DeepSoilAI/75/117.log.zst\""' \
  | base64 -d | zstd -dc | grep -iE "applying|migration summary|✅|exit|error"
```

**Gotcha:** successful runs may report `log_in_storage=false` and the file under `actions_log` may appear **asynchronously** (or stay buffered). If the file/dir isn't there yet, use the step-status recipe below — the run is almost certainly fine.

### Reading run/step status from the Forgejo DB

Forgejo is Postgres-backed (`forgejo-db`, db/user `forgejo`). Query the internal tables (path-agnostic, no quoting hell — base64 your SQL):

```bash
ssh ripper 'ssh root@192.168.10.95 "docker exec forgejo-db psql -U forgejo -d forgejo -tA -c \\"'$(printf '%s' "SELECT ..." | base64 | base64 -d)'\\""'
```

Simpler one-liner (base64 the SQL locally, pipe in):

```bash
SQL="SELECT 'RUN:'||id||' idx='||index||' sha='||left(commit_sha,7)||' st='||status||' '||title FROM action_run WHERE repo_id=(SELECT id FROM repository WHERE name='DeepSoilAI') ORDER BY id DESC LIMIT 5;"
ssh ripper "ssh root@192.168.10.95 \"echo $(printf '%s' "$SQL" | base64) | base64 -d | docker exec -i forgejo-db psql -U forgejo -d forgejo -tA\""
```

Key tables: `action_run` (repo_id, `index`, commit_sha, status), `action_task` (status, runner_id, log_filename, log_in_storage, commit_sha), `action_task_step` (per-step status), `action_runner`.

**Status codes:** `1` = success, `2` = failure, `4` = skipped (e.g. Fallback checkout when checkout passed). Run #67 (task 117) shows status `1` for all 11 steps.

### Triggering a run without an API token

No Forgejo API write token exists for this repo (MCP proxy has one server-side, but none usable from CI/cli). To force a new run without adding secrets:

- **Push any `supabase/migrations/*.sql` change** (works reliably; content can be a `--` comment if the only goal is a fresh run — but prefer a real change).
- Or use the UI **Run workflow** button (needs no token).

The dispatch API endpoint exists (`POST /api/v1/repos/{owner}/{repo}/actions/workflows/{workflowname}/dispatches`) but requires a write token.

---

## Pinning the Supabase CLI

Step 3 downloads the CLI from a **pinned** release URL. To upgrade intentionally:

1. Check the latest release: `https://github.com/supabase/cli/releases`
2. Update the URL in step 3 of `.github/workflows/db-migrate.yml`:
   ```bash
   https://github.com/supabase/cli/releases/download/v2.117.0/supabase_linux_amd64.tar.gz
   ```
3. Push the `.github/workflows/db-migrate.yml` change and **dispatch a fresh run** (do not re-run the old run) to verify — the pinned version must still parse this repo's `config.toml` (an old CLI emits `Unknown config fields` warnings and can misbehave).

Why pin (vs `.../latest/download/...`): reproducibility and controlled upgrades. `latest` silently changes behavior and made Run #60-era debugging harder to reason about.

---

## Workflow File Location

```
.github/workflows/db-migrate.yml
```

Validate before pushing workflow changes:

```bash
python3 -c "
import yaml
yaml.safe_load(open('.github/workflows/db-migrate.yml'))
print('YAML valid')
"
```

---

## Related Documents

- [DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md](DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md) — full incident timeline, infra facts, forensic record.
- [SECRETS_INVENTORY.md](SECRETS_INVENTORY.md) — secret ownership and pruning.
- [DEPLOYMENT_CICD.md](DEPLOYMENT_CICD.md) — broader CI/CD topology (Forgejo + GitHub mirror, runner setup).
- [../supabase/migrations/README.md](../supabase/migrations/README.md) — migration authoring quick reference.