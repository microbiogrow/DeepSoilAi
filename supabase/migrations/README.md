# Supabase Migrations

## Filename format (MANDATORY)

```
<YYYYMMDDHHmmss>_<description>.sql
```

14-digit timestamp. No dashes. No separators. Files that don't match are **silently skipped**.

```bash
# Generate timestamp
date -u +"%Y%m%d%H%M%S"
```

## Before writing SQL

1. Check for renamed tables: `grep -r "RENAME TO" migrations/`
2. Use `IF EXISTS` / `IF NOT EXISTS` on every DDL statement
3. Known renames: `soil_samples` → `samples`, `soil_sample_cores` → `sample_cores`

## Running migrations

Migrations are applied by the **Database Migrate** workflow on the **self-hosted Forgejo** instance (`groot/DeepSoilAI`), not GitHub Actions:

- **Automatic:** push a change to `supabase/migrations/*.sql` on `main` → triggers the workflow.
- **Manual:** Forgejo → Repo → Actions → **Database Migrate** → Run workflow.

> ⚠️ Forgejo "Re-run" reuses the original run's pinned SHA — after a fix, always push fresh or dispatch a new run (do not re-run the old run).

See [documentation/SUPABASE_MIGRATIONS_RUNBOOK.md](../documentation/SUPABASE_MIGRATIONS_RUNBOOK.md) for full details, and [documentation/DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md](../documentation/DB_MIGRATE_FORGEJO_INCIDENT_RECORD.md) for debugging history.

**Do NOT use `--db-url` in CI.** Supabase DB hosts are IPv6-only and the pooler breaks SCRAM auth for the CLI's pgx client. Use `supabase link` + `--linked` instead.
