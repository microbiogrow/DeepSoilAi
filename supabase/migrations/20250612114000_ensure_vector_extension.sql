-- Ensure vector extension is properly installed
-- This migration addresses cases where the extension was marked as applied but didn't actually install

-- First, try to create the extension
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "public";

-- Verify the extension is working by checking if the vector type exists
DO $$
BEGIN
    -- Check if vector type exists in public schema
    IF NOT EXISTS (
        SELECT 1 FROM pg_type 
        WHERE typname = 'vector' 
        AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
    ) THEN
        -- If not found, try alternative installation methods
        RAISE NOTICE 'Vector type not found in public schema, attempting alternative installation...';
        
        -- Try creating in default schema first, then moving to public
        CREATE EXTENSION IF NOT EXISTS "vector";
        
        -- Check again
        IF NOT EXISTS (
            SELECT 1 FROM pg_type 
            WHERE typname = 'vector'
        ) THEN
            RAISE EXCEPTION 'Failed to install vector extension - please check if pgvector is available on this database instance';
        ELSE
            RAISE NOTICE 'Vector extension installed successfully';
        END IF;
    ELSE
        RAISE NOTICE 'Vector extension already properly installed in public schema';
    END IF;
END $$; 