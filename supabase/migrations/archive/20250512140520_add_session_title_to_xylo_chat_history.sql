-- Add session_title column to xylo_chat_history
ALTER TABLE public.xylo_chat_history
ADD COLUMN session_title TEXT NULL;

-- Optional: Add a comment to the column for clarity
COMMENT ON COLUMN public.xylo_chat_history.session_title IS 'User-defined title for the chat session'; 