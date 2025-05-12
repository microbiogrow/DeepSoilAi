    -- Migration to create the calendar_events table
    
    CREATE TABLE IF NOT EXISTS public.calendar_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
        created_at timestamp with time zone NOT NULL DEFAULT now(),
        title text NOT NULL,
        event_date date NOT NULL,
        description text NULL,
        source text NOT NULL,
        related_entity_id uuid NULL
    );
    
    -- Enable Row Level Security (RLS)
    ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
    
    -- Create RLS Policies
    -- Policy: Allow individual read access
    DO $$
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow individual read access' AND polrelid = 'public.calendar_events'::regclass) THEN
            CREATE POLICY "Allow individual read access"
            ON public.calendar_events
            FOR SELECT
            USING (auth.uid() = user_id);
        END IF;
    END$$;
    
    -- Policy: Allow individual insert access
    DO $$
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow individual insert access' AND polrelid = 'public.calendar_events'::regclass) THEN
            CREATE POLICY "Allow individual insert access"
            ON public.calendar_events
            FOR INSERT
            WITH CHECK (auth.uid() = user_id);
        END IF;
    END$$;
    
    -- Policy: Allow individual update access
    DO $$
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow individual update access' AND polrelid = 'public.calendar_events'::regclass) THEN
            CREATE POLICY "Allow individual update access"
            ON public.calendar_events
            FOR UPDATE
            USING (auth.uid() = user_id)
            WITH CHECK (auth.uid() = user_id);
        END IF;
    END$$;
    
    -- Policy: Allow individual delete access
    DO $$
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow individual delete access' AND polrelid = 'public.calendar_events'::regclass) THEN
            CREATE POLICY "Allow individual delete access"
            ON public.calendar_events
            FOR DELETE
            USING (auth.uid() = user_id);
        END IF;
    END$$;
    
    -- Optional: Add comments on columns for clarity in Studio
    COMMENT ON COLUMN public.calendar_events.source IS 'Source of the event (e.g., manual, compost_turn_reminder)';
    COMMENT ON COLUMN public.calendar_events.related_entity_id IS 'Optional link to another entity (e.g., a specific compost pile ID)';