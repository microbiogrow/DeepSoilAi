DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy 
        WHERE polname = 'Allow individual user UPDATE access' AND polrelid = 'public.xylo_chat_history'::regclass
    ) THEN
        CREATE POLICY "Allow individual user UPDATE access"
        ON public.xylo_chat_history
        FOR UPDATE
        USING (auth.uid() = user_id)  -- Ensures they can only target rows they own
        WITH CHECK (auth.uid() = user_id); -- Ensures they can't change the owner
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy 
        WHERE polname = 'Allow individual user DELETE access' AND polrelid = 'public.xylo_chat_history'::regclass
    ) THEN
        CREATE POLICY "Allow individual user DELETE access"
        ON public.xylo_chat_history
        FOR DELETE
        USING (auth.uid() = user_id); -- Ensures they can only delete rows they own
    END IF;
END$$;