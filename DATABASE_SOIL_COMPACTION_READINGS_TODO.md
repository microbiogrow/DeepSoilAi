# Potential Column Redundancy in `soil_compaction_readings` Table

**Date Identified:** June 7, 2024

**Issue:**
The `public.soil_compaction_readings` table currently contains two timestamp columns that appear to serve a very similar purpose: recording when the compaction reading was taken.

1.  `reading_at` (TIMESTAMPTZ, NOT NULL, DEFAULT timezone('utc'::text, now())) - This appears to be the original column for this purpose.
2.  `reading_date` (TIMESTAMPTZ, NOT NULL, DEFAULT now()) - This column was added on June 7, 2024, during a series of migrations.

**Potential Problems:**
*   **Data Inconsistency:** If both columns are populated or updated independently, they might hold different values for the same record, leading to confusion.
*   **Redundant Storage:** Storing essentially the same information twice is inefficient.
*   **Query Complexity/Confusion:** Developers and analysts might be unsure which column to use for querying or display, potentially leading to errors or inconsistent reporting.

**Action Required (Future Task):**
A clear decision needs to be made on which column should be the canonical source for the reading timestamp. The following steps should then be considered for a future database migration:

1.  **Identify the Preferred Column:** Determine whether `reading_at` or `reading_date` (or perhaps a renamed version like `recorded_at`) should be the single source of truth.
2.  **Data Migration (if necessary):** Before dropping any column, ensure that any valuable historical data from the column to be dropped is migrated to the preferred column. For instance, if `reading_at` is the original and `reading_date` was populated with `DEFAULT NOW()` for some records:
    ```sql
    -- Example: If reading_at holds the true historical timestamp and reading_date is to be the final column
    -- UPDATE public.soil_compaction_readings
    -- SET reading_date = reading_at
    -- WHERE reading_date IS DISTINCT FROM reading_at; -- Or a more specific condition
    ```
3.  **Drop Redundant Column:** Once data is consolidated, drop the column that is no longer needed.
    ```sql
    -- Example: If reading_at is deemed redundant and reading_date is preferred
    -- ALTER TABLE public.soil_compaction_readings
    -- DROP COLUMN reading_at;
    ```
    Alternatively, if `reading_date` was the redundant one:
    ```sql
    -- ALTER TABLE public.soil_compaction_readings
    -- DROP COLUMN reading_date;
    ```
4.  **Rename (if necessary):** If the preferred column's name isn't the most semantically correct (e.g., if `reading_date` was kept but `reading_at` was the better final name), rename it.
    ```sql
    -- Example: If reading_date is the chosen column but should be named reading_at
    -- ALTER TABLE public.soil_compaction_readings
    -- RENAME COLUMN reading_date TO reading_at;
    ```

**Goal:** Ensure there is only one clear, unambiguous, and consistently used column for storing the timestamp of when soil compaction readings were taken. 