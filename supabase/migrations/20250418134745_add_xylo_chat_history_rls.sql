-- Enable Row Level Security for the table
ALTER TABLE public.xylo_chat_history ENABLE ROW LEVEL SECURITY;

-- Policy: Allow users to select (read) their own chat history entries
CREATE POLICY "Allow individual user SELECT access"
ON public.xylo_chat_history
FOR SELECT
USING (auth.uid() = user_id);

-- Policy: Allow logged-in users to insert (create) new chat history entries
-- Assumes the 'user_id' column has a default value of auth.uid() or is set correctly by the backend
CREATE POLICY "Allow individual user INSERT access"
ON public.xylo_chat_history
FOR INSERT
WITH CHECK (auth.uid() = user_id); -- This check ensures a user can only insert rows with their own user_id

-- Optional: Allow users to update their own records (uncomment if needed later)
-- CREATE POLICY "Allow individual user UPDATE access"
-- ON public.xylo_chat_history
-- FOR UPDATE
-- USING (auth.uid() = user_id)
-- WITH CHECK (auth.uid() = user_id);

-- Optional: Allow users to delete their own records (uncomment if needed later)
-- CREATE POLICY "Allow individual user DELETE access"
-- ON public.xylo_chat_history
-- FOR DELETE
-- USING (auth.uid() = user_id);