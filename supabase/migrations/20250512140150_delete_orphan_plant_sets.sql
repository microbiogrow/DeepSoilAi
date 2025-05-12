-- Migration: Delete orphaned plant_set records
-- Why: Remove plant_sets linked to a non-existent bed_id to allow FK constraint
-- How: Deletes plant_sets where bed_id = '18cd1c77-fb44-417f-b787-53716ff29598'
-- Timestamp: 20250512140150 (before FK constraint migration)

DELETE FROM public.plant_sets WHERE bed_id = '18cd1c77-fb44-417f-b787-53716ff29598'; 