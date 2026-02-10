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

Migrations are pushed via GitHub Actions: **Actions → Database Migrate → Run workflow**

See [documentation/SUPABASE_MIGRATIONS_RUNBOOK.md](../documentation/SUPABASE_MIGRATIONS_RUNBOOK.md) for full details.

**Do NOT use `--db-url` in CI.** Supabase DB hosts are IPv6-only; GitHub runners are IPv4-only. Use `supabase link` + `--linked` instead.
