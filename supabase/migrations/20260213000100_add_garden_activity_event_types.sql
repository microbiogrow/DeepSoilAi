-- Migration: Add Garden Activity Event Types
-- Description: Extends calendar_event_type and calendar_event_entity_type enums
--              to support comprehensive activity logging for garden system operations
--              (facilities, plantings, plant sets, growth tracking)
-- Date: 2026-02-13

-- Add new event types to calendar_event_type enum
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'FACILITY_UPDATED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'FACILITY_DELETED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'BED_UPDATED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'BED_DELETED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'PLANTING_CREATED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'PLANTING_UPDATED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'PLANTING_DELETED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'PLANTING_HARVESTED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'PLANT_SET_CREATED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'PLANT_SET_UPDATED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'PLANT_SET_DELETED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'GROWTH_PHOTO_ADDED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'DIMENSION_LOG_ADDED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'COMPOST_APPLIED_TO_BED';

-- Add new entity types to calendar_event_entity_type enum
ALTER TYPE "public"."calendar_event_entity_type" ADD VALUE IF NOT EXISTS 'PLANTING';
ALTER TYPE "public"."calendar_event_entity_type" ADD VALUE IF NOT EXISTS 'PLANT_SET';
ALTER TYPE "public"."calendar_event_entity_type" ADD VALUE IF NOT EXISTS 'GROWTH_PHOTO';
ALTER TYPE "public"."calendar_event_entity_type" ADD VALUE IF NOT EXISTS 'DIMENSION_LOG';

-- Add index on created_at for efficient activity feed queries
CREATE INDEX IF NOT EXISTS idx_calendar_events_created_at 
ON "public"."calendar_events" ("created_at" DESC);

-- Add composite index for user activity queries
CREATE INDEX IF NOT EXISTS idx_calendar_events_user_created 
ON "public"."calendar_events" ("user_id", "created_at" DESC);

-- Add index on source for filtering automated vs manual events
CREATE INDEX IF NOT EXISTS idx_calendar_events_source 
ON "public"."calendar_events" ("source");

-- Comment on migration
COMMENT ON INDEX "public"."idx_calendar_events_created_at" IS 
'Supports efficient chronological ordering for activity feed queries';

COMMENT ON INDEX "public"."idx_calendar_events_user_created" IS 
'Optimizes user-specific activity feed queries with pagination';

COMMENT ON INDEX "public"."idx_calendar_events_source" IS 
'Enables fast filtering between manual events and automated activity logs';
