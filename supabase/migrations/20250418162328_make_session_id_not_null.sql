-- Add the SQL statement to modify the table
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_attribute AS a
        JOIN pg_catalog.pg_class AS c ON a.attrelid = c.oid
        JOIN pg_catalog.pg_namespace AS ns ON c.relnamespace = ns.oid
        WHERE ns.nspname = 'public'
          AND c.relname = 'xylo_chat_history'
          AND a.attname = 'session_id'
          AND NOT a.attnotnull -- True if the column IS NULLABLE (can be set to NOT NULL)
    ) THEN
        ALTER TABLE public.xylo_chat_history ALTER COLUMN session_id SET NOT NULL;
    END IF;
END$$;
