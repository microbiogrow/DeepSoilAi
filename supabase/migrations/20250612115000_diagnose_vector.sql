-- Diagnostic migration to understand vector extension state
-- This will help us understand why public.vector type is not accessible

DO $$
BEGIN
    -- Check if vector extension exists and in which schema
    RAISE NOTICE 'Checking vector extension status...';
    
    -- List all installed extensions
    FOR rec IN 
        SELECT extname, nspname as schema_name 
        FROM pg_extension e 
        JOIN pg_namespace n ON e.extnamespace = n.oid 
        WHERE extname = 'vector'
    LOOP
        RAISE NOTICE 'Vector extension found in schema: %', rec.schema_name;
    END LOOP;
    
    -- Check if vector type exists and in which schema
    FOR rec IN 
        SELECT typname, nspname as schema_name 
        FROM pg_type t 
        JOIN pg_namespace n ON t.typnamespace = n.oid 
        WHERE typname = 'vector'
    LOOP
        RAISE NOTICE 'Vector type found in schema: %', rec.schema_name;
    END LOOP;
    
    -- Check current search path
    RAISE NOTICE 'Current search_path: %', current_setting('search_path');
    
    -- Try to reference vector type with different schema qualifications
    BEGIN
        PERFORM 'vector'::regtype;
        RAISE NOTICE 'vector type accessible without schema qualification';
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'vector type NOT accessible without schema qualification: %', SQLERRM;
    END;
    
    BEGIN
        PERFORM 'public.vector'::regtype;
        RAISE NOTICE 'public.vector type accessible';
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'public.vector type NOT accessible: %', SQLERRM;
    END;
    
END $$; 