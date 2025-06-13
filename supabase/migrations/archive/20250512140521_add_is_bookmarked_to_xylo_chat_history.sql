-- Add is_bookmarked column to xylo_chat_history table
ALTER TABLE public.xylo_chat_history
ADD COLUMN is_bookmarked BOOLEAN DEFAULT FALSE;

-- Optional: Add a comment to the new column for clarity
COMMENT ON COLUMN public.xylo_chat_history.is_bookmarked IS 'Indicates if the chat session is bookmarked by the user.'; 