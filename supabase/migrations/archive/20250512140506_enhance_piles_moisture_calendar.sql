-- Migration Start
-- Comprehensive schema enhancements for piles, moisture tracking, and calendar events.
-- Made idempotent using IF NOT EXISTS clauses.

-- Section 1: Pile Stages and Enhanced Pile Information

-- Create the ENUM type for pile stages if it doesn't already exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'pile_stage') THEN
        CREATE TYPE public.pile_stage AS ENUM (
            'Prep',
            'Active',
            'Cook',
            'Maturation',
            'Complete'
        );
    END IF;
END$$;

-- Add new columns to the piles table for stages and detailed tracking
ALTER TABLE public.piles
ADD COLUMN IF NOT EXISTS current_stage public.pile_stage DEFAULT 'Prep' NOT NULL,
ADD COLUMN IF NOT EXISTS is_recipe_complete BOOLEAN DEFAULT FALSE NOT NULL,
ADD COLUMN IF NOT EXISTS recipe_completed_at TIMESTAMPTZ NULL,
ADD COLUMN IF NOT EXISTS activation_timestamp TIMESTAMPTZ NULL,
-- ADD COLUMN IF NOT EXISTS buildout_timestamp TIMESTAMPTZ NULL, -- Ensure this is uncommented if needed and not present
ADD COLUMN IF NOT EXISTS last_high_temp_at TIMESTAMPTZ NULL,
ADD COLUMN IF NOT EXISTS last_turned_at TIMESTAMPTZ NULL,
ADD COLUMN IF NOT EXISTS turn_count INTEGER DEFAULT 0 NOT NULL,
ADD COLUMN IF NOT EXISTS maturation_start_at TIMESTAMPTZ NULL,
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ NULL,
ADD COLUMN IF NOT EXISTS current_stage_notes TEXT NULL;

-- Section 2: Moisture Tracking

-- Create the ENUM type for moisture status if it doesn't already exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'moisture_status') THEN
        CREATE TYPE public.moisture_status AS ENUM (
            'Very Dry',
            'Dry',
            'Optimal',
            'Wet',
            'Very Wet'
        );
    END IF;
END$$;

-- Create the moisture_readings table if it doesn't already exist
CREATE TABLE IF NOT EXISTS public.moisture_readings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pile_id UUID NOT NULL REFERENCES public.piles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    reading_date DATE NOT NULL,
    moisture_1 NUMERIC(5,2) NULL,
    moisture_2 NUMERIC(5,2) NULL,
    moisture_3 NUMERIC(5,2) NULL,
    moisture_avg NUMERIC(5,2) NULL,
    notes TEXT NULL,
    status public.moisture_status NULL
);

-- Create indexes if they don't already exist
CREATE INDEX IF NOT EXISTS idx_moisture_readings_pile_id ON public.moisture_readings(pile_id);
CREATE INDEX IF NOT EXISTS idx_moisture_readings_user_id ON public.moisture_readings(user_id);
CREATE INDEX IF NOT EXISTS idx_moisture_readings_reading_date ON public.moisture_readings(reading_date);


-- Section 3: Universal Calendar Enhancements

-- Create ENUM for calendar event types if it doesn't already exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'calendar_event_type') THEN
        CREATE TYPE public.calendar_event_type AS ENUM (
            'PILE_CREATED',
            'PILE_RECIPE_DEFINED',
            'PILE_RECIPE_COMPLETED',
            'PILE_ACTIVATED',
            'PILE_STAGE_CHANGED',
            'PILE_BUILDOUT_LOGGED',
            'PILE_TURNED',
            'PILE_MATURATION_STARTED',
            'PILE_COMPLETED',
            'PILE_DELETED',
            'TEMPERATURE_READING_LOGGED',
            'MOISTURE_READING_LOGGED',
            'NOTE_ADDED_TO_PILE',
            'FACILITY_CREATED',
            'BED_CREATED',
            'GENERAL_LOG_ENTRY'
        );
    END IF;
END$$;

-- Create ENUM for related entity types in calendar events if it doesn't already exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'calendar_event_entity_type') THEN
        CREATE TYPE public.calendar_event_entity_type AS ENUM (
            'PILE',
            'PILE_RECIPE',
            'TEMPERATURE_READING',
            'MOISTURE_READING',
            'FACILITY',
            'GARDEN_BED',
            'USER_NOTE',
            'NONE'
        );
    END IF;
END$$;

-- Alter the calendar_events table
ALTER TABLE public.calendar_events
ADD COLUMN IF NOT EXISTS event_type public.calendar_event_type NULL,
ADD COLUMN IF NOT EXISTS related_entity_type public.calendar_event_entity_type NULL,
ADD COLUMN IF NOT EXISTS metadata JSONB NULL;

-- Add comments for new calendar_events columns
COMMENT ON COLUMN public.calendar_events.event_type IS 'Structured type of the calendar event (e.g., PILE_TURNED, MOISTURE_READING_LOGGED).';
COMMENT ON COLUMN public.calendar_events.related_entity_type IS 'Specifies the type of entity that related_entity_id refers to (e.g., PILE, MOISTURE_READING).';
COMMENT ON COLUMN public.calendar_events.metadata IS 'JSONB field to store additional, event-specific details (e.g., old/new stage for stage changes, avg moisture for readings).';

-- Potentially update existing calendar_events:
-- Consider running this separately or ensuring it's what you want, as it modifies existing data.
-- For idempotency, you might add a WHERE clause to only update if not already updated.
-- UPDATE public.calendar_events SET event_type = 'GENERAL_LOG_ENTRY', related_entity_type = 'NONE' WHERE event_type IS NULL AND related_entity_type IS NULL;

-- Migration End 