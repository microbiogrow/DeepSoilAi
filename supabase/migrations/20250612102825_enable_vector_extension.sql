-- Enable the vector extension for pgvector functionality
-- This ensures the public.vector type is available for embeddings and similarity search
-- Production-safe version that won't disrupt existing installations

CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "public";
