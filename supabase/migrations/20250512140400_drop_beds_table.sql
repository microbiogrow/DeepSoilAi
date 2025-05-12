-- Migration: Drop the redundant 'beds' table
-- Why: Functionality and data are consolidated into the 'garden_beds' table.
-- How: Drops the public.beds table if it exists.
-- Timestamp: 20250512140400 (sequential, 2025)

DROP TABLE IF EXISTS public.beds; 