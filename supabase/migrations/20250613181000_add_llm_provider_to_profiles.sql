-- Add LLM Provider Preference to User Profiles
-- File: supabase/migrations/20250613181000_add_llm_provider_to_profiles.sql
-- Purpose: Allow users to set their preferred LLM provider for AI interactions

-- =====================================================
-- Add LLM Provider Column to Profiles
-- =====================================================
-- This column stores the user's preferred LLM provider/model
-- Default is set to Anthropic Claude 3.5 Sonnet as it's our recommended model

ALTER TABLE profiles 
ADD COLUMN llm_provider VARCHAR(100) DEFAULT 'anthropic_claude-3-5-sonnet';

-- Add index for efficient queries when filtering by provider preference
CREATE INDEX IF NOT EXISTS idx_profiles_llm_provider ON profiles(llm_provider);

-- Add constraint to ensure valid LLM provider values
-- Based on the models from ai_model_pricing table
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

-- Add comment to document the column purpose
COMMENT ON COLUMN profiles.llm_provider IS 'User preferred LLM provider/model for AI interactions. Must match valid model_id from ai_model_pricing table.';

-- Grant necessary permissions
GRANT SELECT, UPDATE ON profiles TO authenticated;

-- Update existing users to have the default provider if null
UPDATE profiles 
SET llm_provider = 'anthropic_claude-3-5-sonnet' 
WHERE llm_provider IS NULL; 