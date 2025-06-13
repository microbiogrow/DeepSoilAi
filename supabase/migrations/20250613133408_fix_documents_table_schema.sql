-- Fix documents table schema by adding missing embedding column
-- This addresses the issue where the table was created without the vector column

DO $$
BEGIN
    -- Check if the embedding column exists, if not add it
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'documents' 
        AND column_name = 'embedding' 
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE "public"."documents" 
        ADD COLUMN "embedding" public.vector(1536);
        
        RAISE NOTICE 'Added embedding column to documents table';
    ELSE
        RAISE NOTICE 'Embedding column already exists in documents table';
    END IF;
END $$;
