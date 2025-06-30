/**
 * Migration: Add detailed pricing columns to the `ai_model_pricing` table.
 *
 * Details:
 * This migration adds two new columns to support a more granular and accurate
 * token pricing model. Instead of a single estimated cost, we now store the
 * cost per million for both input (prompt) and output (completion) tokens.
 * This is essential for our business model to maintain profitability by

 * charging based on actual usage, not estimates.
 *
 * Columns Added:
 * - input_token_price_per_million: Stores the cost for 1 million input tokens.
 * - output_token_price_per_million: Stores the cost for 1 million output tokens.
 *
 * Both columns are non-nullable and default to 0 to ensure data integrity
 * for existing model configurations.
 */

ALTER TABLE public.ai_model_pricing
ADD COLUMN input_token_price_per_million NUMERIC NOT NULL DEFAULT 0,
ADD COLUMN output_token_price_per_million NUMERIC NOT NULL DEFAULT 0;

-- Optional: You may want to backfill these values for existing models.
-- Example for a specific model:
-- UPDATE public.ai_model_pricing
-- SET 
--   input_token_price_per_million = 3.0,  -- Example: $3.00 per 1M input tokens
--   output_token_price_per_million = 15.0 -- Example: $15.00 per 1M output tokens
-- WHERE model_id = 'anthropic_claude-3-5-sonnet'; 