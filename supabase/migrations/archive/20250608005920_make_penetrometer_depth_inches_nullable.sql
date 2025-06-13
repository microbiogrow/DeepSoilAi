
-- Migration: make_penetrometer_depth_inches_nullable
-- Description: Modifies the penetrometer_depth_inches column in soil_compaction_readings to allow NULL values.

ALTER TABLE public.soil_compaction_readings
ALTER COLUMN penetrometer_depth_inches DROP NOT NULL;

ALTER TABLE public.soil_compaction_readings
ALTER COLUMN penetrometer_depth_inches SET DEFAULT NULL;