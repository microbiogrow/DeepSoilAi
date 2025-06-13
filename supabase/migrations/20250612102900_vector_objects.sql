-- Migration to add all objects that depend on the public.vector type
-- This migration must run after the vector extension is installed and visible

-- First, ensure the vector extension is properly installed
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
        
        -- Try creating in default schema first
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

-- 1. Create the documents table with a vector embedding column
CREATE TABLE IF NOT EXISTS "public"."documents" (
    "id" bigint NOT NULL,
    "user_id" uuid,
    "content" text NOT NULL,
    "metadata" jsonb,
    "embedding" public.vector(1536),
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "public"."documents" OWNER TO "postgres";

COMMENT ON TABLE "public"."documents" IS 'Stores document chunks and their vector embeddings for the RAG system.';
COMMENT ON COLUMN "public"."documents"."user_id" IS 'Foreign key to the user who owns this document. Null if it is a global document available to all users.';
COMMENT ON COLUMN "public"."documents"."content" IS 'The raw text content of the document chunk that is used for embedding.';
COMMENT ON COLUMN "public"."documents"."metadata" IS 'Structured metadata about the document, e.g., { "source": "filename.md", "chunk_number": 1 }.';
COMMENT ON COLUMN "public"."documents"."embedding" IS 'Vector embedding for the content, used for semantic similarity search. The dimension (1536) is dependent on the embedding model used.';

CREATE SEQUENCE IF NOT EXISTS "public"."documents_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER TABLE "public"."documents_id_seq" OWNER TO "postgres";
-- Set sequence ownership (safe to run multiple times)
ALTER SEQUENCE "public"."documents_id_seq" OWNED BY "public"."documents"."id";

-- Add foreign key constraint only if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'documents_user_id_fkey' 
        AND table_name = 'documents' 
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE "public"."documents" 
        ADD CONSTRAINT "documents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
    END IF;
END $$;

-- 2. Create the match_documents function
CREATE OR REPLACE FUNCTION "public"."match_documents"(
    "query_embedding" public.vector,
    "match_count" integer,
    "p_user_id" uuid DEFAULT NULL::uuid,
    "filter" jsonb DEFAULT '{}'::jsonb
) RETURNS TABLE(
    "id" bigint,
    "content" text,
    "metadata" jsonb,
    "similarity" double precision
) LANGUAGE plpgsql AS $$
begin
  return query
  select
    documents.id,
    documents.content,
    documents.metadata,
    1 - (documents.embedding <=> query_embedding) as similarity
  from documents
  where
    (documents.user_id = p_user_id or documents.user_id is null)
    and documents.metadata @> filter
  order by documents.embedding <=> query_embedding
  limit match_count;
end;
$$;
ALTER FUNCTION "public"."match_documents"("query_embedding" public.vector, "match_count" integer, "p_user_id" uuid, "filter" jsonb) OWNER TO "postgres";
COMMENT ON FUNCTION "public"."match_documents"("query_embedding" public.vector, "match_count" integer, "p_user_id" uuid, "filter" jsonb) IS 'Performs a semantic search on the documents table to find the most similar document chunks based on a query embedding.';

-- 3. Create the HNSW index for vector search (only if it doesn't exist)
CREATE INDEX IF NOT EXISTS "documents_embedding_hnsw_idx" ON "public"."documents" USING "hnsw" ("embedding" public.vector_cosine_ops); 