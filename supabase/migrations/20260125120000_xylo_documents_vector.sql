-- Migration to create xylo_documents table and vector search helpers
-- This migration defines a dedicated table for Xylo user-context documents
-- and a match_xylo_documents function for semantic search over that table.

-- 1. Create the xylo_documents table with a vector embedding column
CREATE TABLE IF NOT EXISTS public.xylo_documents (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    doc_id text NOT NULL,
    user_id uuid NOT NULL,
    entity_type text NOT NULL,
    entity_id text NOT NULL,
    scope text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    metadata jsonb NOT NULL,
    embedding public.vector(1536),
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

COMMENT ON TABLE public.xylo_documents IS 'Stores user-specific Xylo AI context documents and their vector embeddings.';
COMMENT ON COLUMN public.xylo_documents.doc_id IS 'Stable logical identifier for the document, used for upsert/delete operations.';
COMMENT ON COLUMN public.xylo_documents.user_id IS 'Owner of this Xylo document; always scoped to a single user.';
COMMENT ON COLUMN public.xylo_documents.entity_type IS 'Domain entity type, e.g. compost_pile, compost_reading, garden_bed, facility, biology_sample_frame.';
COMMENT ON COLUMN public.xylo_documents.entity_id IS 'Primary key of the underlying domain entity this document summarizes.';
COMMENT ON COLUMN public.xylo_documents.scope IS 'Document scope, e.g. user_system_overview, entity_summary, event_detail.';
COMMENT ON COLUMN public.xylo_documents.embedding IS 'Vector embedding for the body text, used for semantic similarity search.';

-- Ensure a unique constraint on logical doc_id per user
ALTER TABLE public.xylo_documents
  ADD CONSTRAINT IF NOT EXISTS xylo_documents_user_doc_unique
  UNIQUE (user_id, doc_id);

-- Helpful indexes for common filters
CREATE INDEX IF NOT EXISTS xylo_documents_user_idx
  ON public.xylo_documents (user_id);

CREATE INDEX IF NOT EXISTS xylo_documents_entity_idx
  ON public.xylo_documents (entity_type, entity_id);

CREATE INDEX IF NOT EXISTS xylo_documents_scope_idx
  ON public.xylo_documents (scope);

-- 2. Create the match_xylo_documents function
CREATE OR REPLACE FUNCTION public.match_xylo_documents(
    query_embedding public.vector,
    match_count integer,
    p_user_id uuid,
    p_entity_types text[] DEFAULT NULL::text[],
    p_scopes text[] DEFAULT NULL::text[]
) RETURNS TABLE (
    doc_id text,
    user_id uuid,
    entity_type text,
    entity_id text,
    scope text,
    title text,
    body text,
    metadata jsonb,
    similarity double precision
) LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT
    d.doc_id,
    d.user_id,
    d.entity_type,
    d.entity_id,
    d.scope,
    d.title,
    d.body,
    d.metadata,
    1 - (d.embedding <=> query_embedding) AS similarity
  FROM public.xylo_documents AS d
  WHERE
    d.user_id = p_user_id
    AND (p_entity_types IS NULL OR d.entity_type = ANY (p_entity_types))
    AND (p_scopes IS NULL OR d.scope = ANY (p_scopes))
  ORDER BY d.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

COMMENT ON FUNCTION public.match_xylo_documents(public.vector, integer, uuid, text[], text[]) IS 'Performs a semantic search on the xylo_documents table to find the most relevant user-specific context documents.';

-- 3. Create the HNSW index for vector search (only if it does not exist)
CREATE INDEX IF NOT EXISTS xylo_documents_embedding_hnsw_idx
  ON public.xylo_documents USING hnsw (embedding public.vector_cosine_ops);
