-- Add the SQL statement to modify the table
ALTER TABLE public.xylo_chat_history
ALTER COLUMN session_id SET NOT NULL;
