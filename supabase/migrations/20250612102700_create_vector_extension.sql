-- Create the vector extension in the public schema if it does not exist
-- This extension provides the vector data type and similarity functions
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "public";

-- Verify the extension was created successfully
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type 
        WHERE typname = 'vector' 
        AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
    ) THEN
        RAISE EXCEPTION 'Vector extension failed to install - vector type not found in public schema';
    END IF;
    
    RAISE NOTICE 'Vector extension successfully installed - vector type is available';
END $$; 