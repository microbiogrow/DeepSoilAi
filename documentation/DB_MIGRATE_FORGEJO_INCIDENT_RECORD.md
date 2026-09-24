# DB Migrate — Forgejo Migration Incident Record

**Purpose:** Permanent forensic record of the effort to move `Database Migrate` (Supabase migrations) from GitHub Actions to the self-hosted Forgejo instance (Sept 2026), including every run, root cause, fix, infrastructure fact, and debugging recipe. Read this (plus the [Runbook](SUPABASE_MIGRATIONS_RUNBOOK.md)) before debugging future migration failures.

**Status:** ✅ RESOLVED — Runs #67 & #68 green (2026-09-24).
**Owner:** DevOps. **Last updated:** 2026-09-24.

---

## 1. Objective

- Migrate deep-soil CI/CD from GitHub Actions to Forgejo (backend, xylo, frontend, parent compose deploy).
- Disable redundant GitHub Actions on mirror repos; keep dormant workflow files inert.
- Get `db-migrate.yml` (Supabase migrations) working end-to-end **on Forgejo** and applied to production.

## 2. Environment / Infrastructure Facts

| Item | Value |
|------|-------|
| Forgejo URL | `192.168.10.95:3000` (`localhost:3000` inside homelab) |
| Repo | `groot/DeepSoilAI` (public), default branch `main` |
| Forgejo DB container | `forgejo-db` (postgres:15-alpine; user/db `forgejo`; password `ChangeThisSecurePassword123!`) |
| Forgejo app container | `forgejo` (data at `/data/gitea`) |
| Actions logs path | `/data/gitea/actions_log/groot/DeepSoilAI/<hexdir>/<taskid>.log.zst` |
| Runner 1 | `forgejo-runner` — **HEALTHY** — runs db-migrate jobs. Label `ubuntu-latest` → `docker://catthehacker/ubuntu:act-latest` |
| Runner 2 | `romantic_darwin` — **BROKEN** (`instance address is empty`) — do not use |
| Runner host | node `ripper` (Proxmox Debian) |
| Git remote | `ssh://git@forgejo:2222/groot/DeepSoilAI.git` |
| Supabase | Managed project; connection via Management API (`supabase link`), NOT direct Postgres |
| Supabase project ref | `SUPABASE_PROJECT_REF` secret (e.g. `ddsrypwylgrutelawafo`); host-note: pooler at `aws-0-us-east-1.pooler.supabase.com`, role `postgres.<ref>` |

### DB tables used for diagnosis

- `repository` — `id`, `name`, `owner_id`
- `action_run` — `id`, `title`, `repo_id`, `index`, `commit_sha`, `status` (1=success, 2=failure), `started/stopped`
- `action_task` — `id`, `job_id`, `runner_id`, `status`, `log_filename`, `log_in_storage`, `log_length`, `log_size`, `commit_sha`, `repo_id`
- `action_task_step` — per-step `name`, `index`, `status` (1=success, 2=failure, 4=skipped)
- `action_runner` — runner registration/health

### Hexdir mapping

`actions_log` subdir = hex of the task id: task 110 → `6e`, 111 → `6f`, 115 → `73`, 116 → `74`, 117 → `75`.

---

## 3. Full Run Timeline (Forgejo `groot/DeepSoilAI`)

| Run | Date/time | Commit | Title/trigger | Result | Root cause / fix |
|-----|-----------|--------|---------------|--------|------------------|
| #1 | 2026-04-11 | — | Phase 4: Add xylo-service to Docker orchestration | failure | Historical |
| #57 | 2026-09-22 12:30 | — | ci: GITHUB_SERVER_URL fallback checkout | failure | Checkout fallback work |
| #58 | 2026-09-23 18:19 | — | Deploy Compose to Production | failure | — |
| #59 | 2026-09-23 18:26 | `3da0452` | ci: deploy compose as github_actions_deployer | ✅ success | Compose deploy green |
| #60 | 2026-09-24 11:57 | — | Database Migrate | failure | **Blocker 10**: `supabase/setup-cli@v1` unresolvable on Forgejo |
| #61 | 2026-09-24 12:54 | `387132e` | Database Migrate | failure | **Blocker 9**: ran OLD code — re-run pins original SHA |
| #61b | 2026-09-24 13:13 | `387132e` | Database Migrate (re-run) | failure | Same pinned SHA — stale code again |
| #62 | 2026-09-24 13:22 | `62ca3dc` | ci: inert comment to trigger push dispatch | failure | **Blocker 15 prelude**: surfaced 28P01 auth (good!) |
| #63 | 2026-09-24 13:25 | `ef6f8a2` | ci: surface migration list errors; diag marker | failure | `|| true` removed → real error surfaced |
| #64 | 2026-09-24 13:33 | — | Database Migrate | failure | Password still wrong (28P01) |
| #65 | 2026-09-24 13:34–13:42 | — | Database Migrate (×3) | failure ×3 | Password still wrong (28P01) |
| #66 | 2026-09-24 13:44 | `87cfed4` | ci: diag marker v3 post DB password rotation | failure | **Blocker 16**: real SQL error now visible — 23505 duplicate key in 20260729163500 |
| #67 | 2026-09-24 13:47 | `e3d5b6a` | fix: dedupe before NULLS NOT DISTINCT index | ✅ SUCCESS | Dedupe fix applied; all steps green |
| #68 | 2026-09-24 13:51 | `8f116ac` | chore: remove trigger diag markers | ✅ SUCCESS | Cleanup commit; still green |

**Result:** Migrations through `20260729163800_backfill_custody_events.sql` are applied to production. Workflow green.

---

## 4. Root-Cause Reference (the real pathology cascade)

1. **`supabase/setup-cli@v1` cannot resolve on Forgejo.** act_runner resolves third-party Actions against `code.forgejo.org` and the clone isn't mirrored there → step fails at setup.
   → Fix: direct binary download of the CLI `.tar.gz` from GitHub Releases (commit `387132e`).
2. **Pinned old CLI (v1.187.8) was wrong.** It emitted `Unknown config fields for "config.toml"` and behaved differently vs modern sections in the repo's `config.toml`.
   → Fix: switch to **latest** CLI tarball.
3. **`supabase link` prompts interactively** for the DB password in non-interactive CI → use `--password "${{ secrets.SUPABASE_DB_PASSWORD }}"` (commit `c526f3a`).
4. **`migration list`/`migration repair` need `--linked`** to run against the linked project (commit `c526f3a`).
5. **`|| true` masked real failures.** The repair step's `migration list 2>&1 || true` hid a failing command and printed a false "No orphaned remote migrations found." → rewrite with `set +e`, capture exit code + output, emit WARNING (commit `ef6f8a2`).
6. **Forgejo re-run pins the original commit SHA.** Re-running Run #61 showed the pre-fix code because the re-run reused `387132e`. Every future fix requires a NEW run trigger.
7. **`SUPABASE_DB_PASSWORD` was wrong**, so `db push` died at apply with `SQLSTATE 28P01`. Rotating the real DB password and updating the Forgejo secret (user action) made auth pass and exposed the next (real SQL) error.
8. **Migration `20260729163500_media_checksum_and_uniqueness.sql`** created `uq_sample_frame_media_link (frame_id, bucket, path) NULLS NOT DISTINCT` but `sample_frame_media.bucket`/`path` are nullable and production had **duplicate placeholder rows** sharing `(frame_id, NULL, NULL)` → `SQLSTATE 23505` at apply.
   → Fix (commit `e3d5b6a`): delete duplicates with `row_number() OVER (PARTITION BY frame_id, bucket, path ORDER BY ctid)` before the `CREATE UNIQUE INDEX`.
9. Cleanup of diagnostic comment markers (commit `8f116ac`) — safe because `db push` is version-keyed (already-applied versions are skipped regardless of file content changes).

### Note on `media_assets` vs `sample_frame_media`

`media_assets.bucket`/`path` are `NOT NULL` with `uq_media_bucket_path` → no dedupe needed there. Only `sample_frame_media` (nullable columns + `NULLS NOT DISTINCT`) had duplicates.

---

## 5. Verification Facts (post-resolution)

- DB row Run #67: `idx=67 | sha=e3d5b6a | st=1` (success); Run #68: `sha=8f116ac | st=1`.
- `action_task` 117 → `logfile=groot/DeepSoilAI/75/117.log.zst`, `log_in_storage=false`.
- `action_task_step` for task 117 — every step status `1`:

  | 0 Checkout repository | 1 |
  |---|---|
  | 1 Fallback checkout with retry | 4 (skipped — checkout OK) |
  | 2 Identify target environment | 1 |
  | 3 Install Supabase CLI (binary download) | 1 |
  | 4 Validate secrets | 1 |
  | 5 Link Supabase project | 1 |
  | 6 Repair orphaned remote migrations | 1 |
  | 7 List pending migrations | 1 |
  | 8 Dry-run migrations | 1 |
  | 9 Apply migrations | 1 |
  | 10 Migration summary | 1 |

---

## 6. Known Limitations & Open Items

- **No Forgejo API write token** for this repo → cannot `workflow_dispatch` via API. UI dispatch and push-trigger work. (MCP proxy holds a server-side token only.)
- **CLI is pinned to `v2.117.0`** in step 3 → reproducible. To upgrade, bump the version in the workflow (see runbook "Pinning the Supabase CLI"). Tarball URL: `https://github.com/supabase/cli/releases/download/v2.117.0/supabase_linux_amd64.tar.gz` (flat `supabase` + `supabase-go` binaries).
- **`actions/checkout@v4`** clones the Forgejo mirror via HTTPS+token. For supply-chain hygiene it could be pinned to a full SHA commit. Fallback step covers rare checkout failures with retries.
- **`environment` input is informational** — all environments map to the same linked project (production). Env-segregated links would require future work if `dev`/`staging` targeting is truly needed.
- **Successful-run logs can stay buffered** (`log_in_storage=false`); do not panic, use `action_task_step` to verify.
- **Supabase CLI must stay recent** or `config.toml` parsing warns/breaks.
- Diagnostic comment markers were removed from `20260729163800_backfill_custody_events.sql` (commit `8f116ac`); the history in this doc is the permanent record of those investigations.

---

## 7. The Debugging Toolkit (copy/paste recipes)

All recipes assume SSH reachability: `ripper` is the runner/Forgejo host gateway.

### List run tasks (via MCP or API)
Use `forgejo_list_action_tasks(owner="groot", repo="DeepSoilAI", limit=N)` — shows run index, title, status, duration.

### Fetch + decode a run log
```bash
ssh ripper 'ssh root@192.168.10.95 "docker exec forgejo sh -c \"base64 /data/gitea/actions_log/groot/DeepSoilAI/<hexdir>/<taskid>.log.zst\""' \
  | base64 -d | zstd -dc | grep -iE "applying|migration summary|✅|error|23505|28P01"
```

### List newest action_log dirs (find next task's dir)
```bash
ssh ripper 'ssh root@192.168.10.95 "docker exec forgejo sh -c \"ls -t /data/gitea/actions_log/groot/DeepSoilAI/ | head -3\""'
```

### Per-step status for the latest runs
```bash
SQL="SELECT task_id, index AS step, name, status FROM action_task_step WHERE task_id=117 ORDER BY index;"
ssh ripper "ssh root@192.168.10.95 \"echo $(printf '%s' "$SQL" | base64) | base64 -d | docker exec -i forgejo-db psql -U forgejo -d forgejo -tA\""
```

### Latest runs + task + logfile mapping
```bash
SQL="SELECT 'RUN:'||id||' idx='||index||' sha='||left(commit_sha,7)||' st='||status||' '||title FROM action_run WHERE repo_id=(SELECT id FROM repository WHERE name='DeepSoilAI') ORDER BY id DESC LIMIT 5;"
ssh ripper "ssh root@192.168.10.95 \"echo $(printf '%s' "$SQL" | base64) | base64 -d | docker exec -i forgejo-db psql -U forgejo -d forgejo -tA\""
```

### Trigger a run without a token
- UI: Actions → Database Migrate → Run workflow.
- Push-trigger: commit any `supabase/migrations/*.sql` change → push to `main`.

### Where the runner config lives
- `forgejo-runner` config: `/data/config.yaml` on ripper — maps `ubuntu-latest` → `docker://catthehacker/ubuntu:act-latest`.
- Runner health: `forgejo_list_action_tasks` failures + `action_runner` table; broken runner `romantic_darwin` shows `instance address is empty`.

---

## 8. References

- Runbook (ops): `documentation/SUPABASE_MIGRATIONS_RUNBOOK.md`
- Workflow: `.github/workflows/db-migrate.yml`
- Fix commits: `387132e`, `c526f3a`, `ef6f8a2`, `87cfed4`, `e3d5b6a`, `8f116ac`; migration-disablement: `b8bb8cd`
- Migrations: `supabase/migrations/` (131 files; key: `20260729163500_media_checksum_and_uniqueness.sql`, `20260729163800_backfill_custody_events.sql`)