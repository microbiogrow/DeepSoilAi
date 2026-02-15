-- Migration: Add Compost Activity Event Types to Unified Activity Calendar
-- Purpose: Extend calendar_events table with compost pile lifecycle, monitoring, and management events
-- Date: 2026-02-13

-- Add compost event types to calendar_event_type enum
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'PILE_CREATED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'PILE_UPDATED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'PILE_DELETED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'PILE_ACTIVATED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'PILE_BUILDOUT_LOGGED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'PILE_TURNED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'PILE_RECIPE_COMPLETED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'TEMPERATURE_READING_LOGGED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'MOISTURE_READING_LOGGED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'PH_READING_LOGGED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'PILE_NOTE_ADDED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'RECIPE_CREATED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'RECIPE_UPDATED';
ALTER TYPE calendar_event_type ADD VALUE IF NOT EXISTS 'RECIPE_NOTE_ADDED';
-- Note: COMPOST_APPLIED_TO_BED already exists from garden migration

-- Add compost entity types to calendar_event_entity_type enum
ALTER TYPE calendar_event_entity_type ADD VALUE IF NOT EXISTS 'COMPOST_PILE';
ALTER TYPE calendar_event_entity_type ADD VALUE IF NOT EXISTS 'TEMPERATURE_READING';
ALTER TYPE calendar_event_entity_type ADD VALUE IF NOT EXISTS 'MOISTURE_READING';
ALTER TYPE calendar_event_entity_type ADD VALUE IF NOT EXISTS 'PH_READING';
ALTER TYPE calendar_event_entity_type ADD VALUE IF NOT EXISTS 'PILE_RECIPE';

-- Create indexes for compost-related queries (if not already exists)
-- These indexes optimize querying by pile_id in metadata and by compost entity types
CREATE INDEX IF NOT EXISTS idx_calendar_events_metadata_pile_id 
  ON calendar_events USING gin ((metadata -> 'pileId'));

-- Index on related_entity_type for filtering by entity type
-- Note: Cannot use WHERE clause with newly added enum values in same transaction
CREATE INDEX IF NOT EXISTS idx_calendar_events_related_entity_type 
  ON calendar_events (related_entity_type);

-- Add comment documenting the compost activity tracking system
COMMENT ON TYPE calendar_event_type IS 'Event types for unified activity calendar. Includes garden (planting, facility, bed, plant set) and compost (pile lifecycle, readings, recipes) activities.';
COMMENT ON TYPE calendar_event_entity_type IS 'Entity types referenced in calendar events. Includes garden entities (facility, bed, planting, plant set) and compost entities (pile, readings, recipes).';
