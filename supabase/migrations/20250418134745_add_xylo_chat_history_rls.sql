-- Enable Row Level Security for the table
ALTER TABLE public.xylo_chat_history ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy 
        WHERE polname = 'Allow individual user SELECT access' AND polrelid = 'public.xylo_chat_history'::regclass
    ) THEN
        CREATE POLICY "Allow individual user SELECT access"
        ON public.xylo_chat_history
        FOR SELECT
        USING (auth.uid() = user_id);
    END IF;
END$$;

-- Policy: Allow logged-in users to insert (create) new chat history entries
-- Assumes the 'user_id' column has a default value of auth.uid() or is set correctly by the backend
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy
        WHERE polname = 'Allow individual user INSERT access' AND polrelid = 'public.xylo_chat_history'::regclass
    ) THEN
        CREATE POLICY "Allow individual user INSERT access"
        ON public.xylo_chat_history
        FOR INSERT
        WITH CHECK (auth.uid() = user_id); -- This check ensures a user can only insert rows with their own user_id
    END IF;
END$$;

-- Optional: Allow users to update their own records (uncomment if needed later)
-- DO $$
-- BEGIN
--     IF NOT EXISTS (
--         SELECT 1 FROM pg_policy
--         WHERE polname = 'Allow individual user UPDATE access' AND polrelid = 'public.xylo_chat_history'::regclass
--     ) THEN
--         CREATE POLICY "Allow individual user UPDATE access"
--         ON public.xylo_chat_history
--         FOR UPDATE
--         USING (auth.uid() = user_id)
--         WITH CHECK (auth.uid() = user_id);
--     END IF;
-- END$$;

-- Optional: Allow users to delete their own records (uncomment if needed later)
-- DO $$
-- BEGIN
--     IF NOT EXISTS (
--         SELECT 1 FROM pg_policy
--         WHERE polname = 'Allow individual user DELETE access' AND polrelid = 'public.xylo_chat_history'::regclass
--     ) THEN
--         CREATE POLICY "Allow individual user DELETE access"
--         ON public.xylo_chat_history
--         FOR DELETE
--         USING (auth.uid() = user_id);
--     END IF;
-- END$$;