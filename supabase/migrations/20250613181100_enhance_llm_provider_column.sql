-- Enhance LLM Provider Column with Constraints and Indexing
-- File: supabase/migrations/20250613181100_enhance_llm_provider_column.sql
-- Purpose: Add validation, indexing, and documentation to the existing llm_provider column

-- =====================================================
-- Enhance Existing LLM Provider Column
-- =====================================================
-- The basic llm_provider column already exists, now we're adding:
-- 1. Constraint validation for valid model IDs
-- 2. Performance indexing
-- 3. Proper documentation
-- 4. Data cleanup for existing users

-- Add index for efficient queries when filtering by provider preference
CREATE INDEX IF NOT EXISTS idx_profiles_llm_provider ON profiles(llm_provider);

-- Add constraint to ensure valid LLM provider values
-- Based on the models from ai_model_pricing table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'check_valid_llm_provider' 
    AND table_name = 'profiles'
  ) THEN
    ALTER TABLE profiles 
    ADD CONSTRAINT check_valid_llm_provider 
    CHECK (llm_provider IN (
      -- Anthropic Models
      'anthropic_claude-3-5-haiku-20241022',
      'anthropic_claude-3-5-sonnet-20241022', 
      'anthropic_claude-3-opus-20240229',
      'anthropic_claude-3-sonnet-20240229',
      'anthropic_claude-3-haiku-20240307',
      
      -- OpenAI Models  
      'openai_gpt-4o',
      'openai_gpt-4o-mini',
      'openai_gpt-4-turbo',
      
      -- Google Models
      'google_gemini-2.5-pro',
      'google_gemini-1.5-flash',
      
      -- Embedding Models
      'embedding_text-embedding-ada-002',
      'embedding_text-embedding-3-small', 
      'embedding_text-embedding-3-large',
      
      -- Legacy/Simplified Names (for backward compatibility)
      'anthropic_claude-3-5-sonnet',
      'anthropic_claude-3-5-haiku',
      'openai_gpt-4o',
      'google_gemini-pro'
    ));
  END IF;
END $$;

-- Add comment to document the column purpose
COMMENT ON COLUMN profiles.llm_provider IS 'User preferred LLM provider/model for AI interactions. Must match valid model_id from ai_model_pricing table.';

-- Ensure all existing users have a valid provider (cleanup any invalid data)
UPDATE profiles 
SET llm_provider = 'anthropic_claude-3-5-sonnet' 
WHERE llm_provider IS NULL 
   OR llm_provider NOT IN (
     'anthropic_claude-3-5-haiku-20241022',
     'anthropic_claude-3-5-sonnet-20241022', 
     'anthropic_claude-3-opus-20240229',
     'anthropic_claude-3-sonnet-20240229',
     'anthropic_claude-3-haiku-20240307',
     'openai_gpt-4o',
     'openai_gpt-4o-mini',
     'openai_gpt-4-turbo',
     'google_gemini-2.5-pro',
     'google_gemini-1.5-flash',
     'embedding_text-embedding-ada-002',
     'embedding_text-embedding-3-small', 
     'embedding_text-embedding-3-large',
     'anthropic_claude-3-5-sonnet',
     'anthropic_claude-3-5-haiku',
     'openai_gpt-4o',
     'google_gemini-pro'
   );

-- Grant necessary permissions (ensure they exist)
GRANT SELECT, UPDATE ON profiles TO authenticated;

-- Log enhancement completion
INSERT INTO admin_system_stats (stat_date, total_users, updated_at) 
VALUES (CURRENT_DATE, (SELECT COUNT(*) FROM profiles), CURRENT_TIMESTAMP)
ON CONFLICT (stat_date) DO UPDATE SET updated_at = CURRENT_TIMESTAMP; 