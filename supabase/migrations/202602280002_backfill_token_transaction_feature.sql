-- Backfill feature attribution for historical token deduction rows
-- Heuristics prioritize known explicit patterns first, then broader fallbacks.

-- Microscopy / analysis tier usage
UPDATE public.token_transactions
SET feature = 'microscopy_analysis'
WHERE feature IS NULL
  AND transaction_type = 'deduction'
  AND (
    provider = 'ai_analysis'
    OR model LIKE 'analysis_tier_%'
    OR COALESCE(metadata::text, '') ILIKE '%analysis_tier%'
    OR COALESCE(description, '') ILIKE '%microscopy%'
    OR COALESCE(description, '') ILIKE '%analysis%'
  );

-- RAG report / query usage
UPDATE public.token_transactions
SET feature = 'rag_report'
WHERE feature IS NULL
  AND transaction_type = 'deduction'
  AND (
    COALESCE(metadata->>'operation', '') IN ('rag_query', 'automatic_rag_context')
    OR COALESCE(description, '') ILIKE '%rag%query%'
    OR COALESCE(description, '') ILIKE '%rag report%'
  );

-- RAG ingestion usage
UPDATE public.token_transactions
SET feature = 'rag_ingestion'
WHERE feature IS NULL
  AND transaction_type = 'deduction'
  AND (
    COALESCE(metadata->>'operation', '') = 'document_ingestion'
    OR COALESCE(description, '') ILIKE '%ingest%'
    OR COALESCE(description, '') ILIKE '%document ingestion%'
  );

-- Soil sample analysis usage
UPDATE public.token_transactions
SET feature = 'soil_sample_analysis'
WHERE feature IS NULL
  AND transaction_type = 'deduction'
  AND (
    COALESCE(metadata->>'frame_id', '') <> ''
    OR COALESCE(description, '') ILIKE '%soil sample%'
    OR COALESCE(description, '') ILIKE '%frame analysis%'
  );

-- Context-query usage from Xylo contextual enrichment
UPDATE public.token_transactions
SET feature = 'context_query'
WHERE feature IS NULL
  AND transaction_type = 'deduction'
  AND (
    COALESCE(metadata->>'operation', '') = 'xylo_user_context'
    OR COALESCE(description, '') ILIKE '%context%'
  );

-- Default chat usage for known LLM providers
UPDATE public.token_transactions
SET feature = 'xylo_chat'
WHERE feature IS NULL
  AND transaction_type = 'deduction'
  AND provider IN ('openai', 'anthropic', 'google', 'ollama');

-- Fallback for any remaining deduction rows
UPDATE public.token_transactions
SET feature = 'unknown'
WHERE feature IS NULL
  AND transaction_type = 'deduction';
