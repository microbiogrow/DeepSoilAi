-- Add message_image_url to xylo_chat_history table
ALTER TABLE public.xylo_chat_history
ADD COLUMN IF NOT EXISTS message_image_url TEXT NULL;

COMMENT ON COLUMN public.xylo_chat_history.message_image_url IS 'Publicly accessible URL of an image associated with this specific user message, if any. Image is stored in Supabase Storage.';

-- Optional: If you want to add an index for queries that might filter or use this URL, though likely not common for filtering.
-- CREATE INDEX IF NOT EXISTS idx_xylo_chat_history_message_image_url ON public.xylo_chat_history(message_image_url); 