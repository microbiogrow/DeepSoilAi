-- =================================================================
-- MIGRATION: Drop Duplicate Indexes
-- Description: This migration removes redundant unique indexes that
-- were identified by the Supabase Performance Advisor. These indexes
-- are functionally identical to the primary key indexes and can be
-- safely dropped to improve write performance.
-- =================================================================

-- Step 1: Drop the redundant unique index from the `piles` table.
-- The `piles_pkey` index is sufficient for enforcing the primary key constraint.
DROP INDEX IF EXISTS public.piles_id_key;

-- Step 2: Drop the redundant unique index from the `temperature_readings` table.
-- The `temperature_readings_pkey` is sufficient.
DROP INDEX IF EXISTS public.temperature_readings_id_key; 