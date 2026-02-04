# Supabase Storage Provisioning Issue & Workaround Log

**Date Identified:** 2025-05-16

**Affected Supabase Feature:** Storage (specifically, server-side provisioning of the `storage` PostgreSQL extension and its functions, like `storage.create_bucket`).

## Issue Summary

Our production Supabase instance (Project Ref: `[Your Production Project Ref ID - PLEASE FILL IN]`) is experiencing an issue where the `storage.create_bucket` PostgreSQL function is missing, or the entire `storage` PostgreSQL extension is not correctly installed/provisioned on the server. This prevents programmatic creation of storage buckets via database migrations (`supabase db push`).

**Error Manifestations:**

1.  Initial error during migrations:
    `ERROR: function storage.create_bucket(text, jsonb) does not exist (SQLSTATE 42883)`
2.  Subsequent diagnostic error (potentially from Supabase support or deeper CLI interaction):
    `ERROR: 0A000: extension "storage" is not available`
    `DETAIL: Could not open extension control file "/usr/lib/postgresql/share/postgresql/extension/storage.control": No such file or directory.`

Attempts to query the `pg_catalog.pg_proc` table for `storage.create_bucket` on the production instance return no rows, confirming its absence. However, other functions within the `storage` schema *do* exist, suggesting a partial or faulty provisioning.

The Supabase Dashboard UI for the production project incorrectly shows the Storage feature as "active" and healthy.

A support ticket has been filed with Supabase (Ticket ID: `[Your Supabase Ticket ID - PLEASE FILL IN IF YOU HAVE ONE]`).

## Implemented Workaround (to unblock migrations)

To allow other unrelated database migrations to proceed, the following temporary workaround has been implemented:

1.  **Migration Modification:**
    *   The migration file responsible for creating the `plant-species-images` bucket (`supabase/migrations/20250512140545_create_plant_species_images_bucket.sql`) has been modified.
    *   The `SELECT storage.create_bucket(...)` call within this migration has been commented out.
    *   Detailed comments have been added to the migration file explaining the workaround and the need for manual intervention.

2.  **Manual Bucket Creation:**
    *   The `plant-species-images` bucket must be manually created in the Supabase Dashboard UI for **all** relevant environments (Development, Staging, Production) with the following settings:
        *   **Name:** `plant-species-images`
        *   **Public:** `false` (Private)
        *   **File Size Limit:** `5MB`
        *   **Allowed MIME Types:** `image/jpeg`, `image/png`, `image/gif`, `image/webp`
    *   This ensures that the RLS policies and other grants defined in the migration file can still apply to a correctly named (albeit manually created) bucket.

## Future Considerations & Resolution Path

1.  **Supabase Support:** The primary resolution path is dependent on Supabase Support rectifying the Storage extension provisioning on the affected production instance(s).
2.  **Post-Fix Actions:**
    *   Once Supabase confirms the `storage` extension and `storage.create_bucket` function are correctly provisioned on production:
        *   The commented-out `SELECT storage.create_bucket(...)` section in `...45_create_plant_species_images_bucket.sql` should be **uncommented**.
        *   The explanatory comments regarding the workaround should be updated or removed.
        *   Consider if this migration needs to be re-run on production. Since the bucket would have been manually created, attempting to re-run `storage.create_bucket` might fail if it doesn't handle existing buckets gracefully (e.g., using `IF NOT EXISTS` logic, though the function itself might do this internally). A safer approach might be to confirm the manually created bucket matches all desired programmatic settings and then simply ensure future buckets are created programmatically.
        *   Alternatively, a new corrective migration could be created to ensure all buckets are properly defined as code if discrepancies are found between manual setup and desired programmatic state.
3.  **New Supabase Instances:** When provisioning new Supabase projects in the future:
    *   Thoroughly test Storage functionality programmatically (e.g., via a test migration creating and deleting a dummy bucket) immediately after project creation and enabling Storage.
    *   If the same issue occurs, refer to this document and the Supabase support ticket for context.

This workaround allows development to proceed on other features but introduces a temporary deviation from managing all infrastructure as code. It should be rectified as soon as the underlying platform issue is resolved. 