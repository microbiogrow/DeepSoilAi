-- Fix vector extension installation for Dev environment
-- This migration addresses the issue where the extension exists but the vector type is not accessible

-- Drop and recreate the vector extension to ensure it's properly installed
DROP EXTENSION IF EXISTS "vector";
CREATE EXTENSION "vector" WITH SCHEMA "public";

-- Verify the vector type is now accessible
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type 
        WHERE typname = 'vector' 
        AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
    ) THEN
        RAISE EXCEPTION 'Vector extension installation failed - vector type still not found in public schema';
    END IF;
    
    RAISE NOTICE 'Vector extension successfully installed and verified';
END $$; 