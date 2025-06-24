-- =================================================================
-- MIGRATION: Drop Duplicate Indexes
-- Description: This migration removes redundant unique indexes that
-- were identified by the Supabase Performance Advisor. These indexes
-- are functionally identical to the primary key indexes and can be
-- safely dropped to improve write performance.
-- =================================================================

-- Step 1: Drop the redundant unique constraint from the `piles` table.
-- The `piles_pkey` primary key constraint already enforces uniqueness.
-- We must drop the constraint, not the index directly.
ALTER TABLE public.piles DROP CONSTRAINT IF EXISTS piles_id_key;

-- Step 2: Drop the redundant unique constraint from the `temperature_readings` table.
-- The `temperature_readings_pkey` is sufficient.
ALTER TABLE public.temperature_readings DROP CONSTRAINT IF EXISTS temperature_readings_id_key; 