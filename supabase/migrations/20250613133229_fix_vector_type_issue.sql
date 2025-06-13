-- Fix vector extension schema issue
-- Ensure vector extension is properly installed in public schema
-- Production-safe version

DO $$
BEGIN
    -- Only create extension if it doesn't exist
    CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "public";
    
    RAISE NOTICE 'Vector extension ensured in public schema';
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Vector extension already exists or error: %', SQLERRM;
END $$;
