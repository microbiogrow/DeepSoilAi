-- Admin Panel Database Schema
-- File: sql/create_admin_panel_tables.sql
-- Purpose: Core database tables for the admin panel pricing management system

-- =====================================================
-- 1. AI Model Pricing Management Table
-- =====================================================
-- This table stores dynamic pricing configuration for all AI models
-- allowing real-time adjustments without code deployments

CREATE TABLE IF NOT EXISTS ai_model_pricing (
  id SERIAL PRIMARY KEY,
  model_id VARCHAR(100) UNIQUE NOT NULL, -- e.g., 'anthropic_claude-3-5-sonnet-20241022'
  model_name VARCHAR(200) NOT NULL, -- e.g., 'Anthropic Claude 3.5 Sonnet'
  provider VARCHAR(100) NOT NULL, -- e.g., 'anthropic', 'openai', 'google'
  text_tokens INTEGER NOT NULL DEFAULT 1, -- Token cost for text interactions
  image_tokens INTEGER NOT NULL DEFAULT 2, -- Token cost for image interactions
  target_margin_percent DECIMAL(5,2) NOT NULL DEFAULT 35.00, -- Target profit margin %
  is_active BOOLEAN NOT NULL DEFAULT true, -- Whether model is available for use
  is_recommended BOOLEAN NOT NULL DEFAULT false, -- Featured/recommended model
  performance_tier VARCHAR(20) DEFAULT 'balanced', -- 'fast', 'balanced', 'premium'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  created_by UUID REFERENCES auth.users(id), -- Admin who created this entry
  updated_by UUID REFERENCES auth.users(id), -- Admin who last updated this entry
  
  -- Constraints
  CONSTRAINT check_positive_tokens CHECK (text_tokens > 0 AND image_tokens > 0),
  CONSTRAINT check_margin_range CHECK (target_margin_percent >= 0 AND target_margin_percent <= 1000),
  CONSTRAINT check_performance_tier CHECK (performance_tier IN ('fast', 'balanced', 'premium'))
);

-- Index for fast lookups during AI interactions
CREATE INDEX IF NOT EXISTS idx_ai_model_pricing_model_id ON ai_model_pricing(model_id);
CREATE INDEX IF NOT EXISTS idx_ai_model_pricing_active ON ai_model_pricing(is_active);
CREATE INDEX IF NOT EXISTS idx_ai_model_pricing_provider ON ai_model_pricing(provider);

-- =====================================================
-- 2. User Role Management
-- =====================================================
-- Add role column to profiles table for admin access control
-- Note: We're using profiles table instead of auth.users for RLS compatibility

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user';

-- Create index for role-based queries
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);

-- Add constraint to ensure valid roles (using DO block for conditional creation)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'check_valid_role' 
    AND table_name = 'profiles'
  ) THEN
    ALTER TABLE profiles ADD CONSTRAINT check_valid_role 
      CHECK (role IN ('user', 'admin', 'super_admin'));
  END IF;
END $$;

-- =====================================================
-- 3. Pricing Change Audit Trail
-- =====================================================
-- This table logs all changes to model pricing for compliance and debugging

CREATE TABLE IF NOT EXISTS pricing_change_history (
  id SERIAL PRIMARY KEY,
  model_id VARCHAR(100) NOT NULL, -- Reference to ai_model_pricing.model_id
  field_changed VARCHAR(100) NOT NULL, -- e.g., 'text_tokens', 'target_margin_percent', 'bulk_update'
  old_value TEXT, -- Previous value (JSON for complex changes)
  new_value TEXT NOT NULL, -- New value (JSON for complex changes)
  changed_by UUID NOT NULL REFERENCES auth.users(id), -- Admin who made the change
  changed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  reason TEXT, -- Optional reason for the change
  ip_address INET, -- IP address of the admin making the change
  user_agent TEXT, -- Browser/client information
  
  -- Foreign key constraint (soft reference to allow model deletion)
  CONSTRAINT fk_pricing_history_model FOREIGN KEY (model_id) 
    REFERENCES ai_model_pricing(model_id) ON DELETE CASCADE
);

-- Indexes for audit queries
CREATE INDEX IF NOT EXISTS idx_pricing_history_model_id ON pricing_change_history(model_id);
CREATE INDEX IF NOT EXISTS idx_pricing_history_changed_by ON pricing_change_history(changed_by);
CREATE INDEX IF NOT EXISTS idx_pricing_history_changed_at ON pricing_change_history(changed_at);

-- =====================================================
-- 4. Admin System Statistics (Daily Aggregations)
-- =====================================================
-- This table stores daily statistics for the admin dashboard

CREATE TABLE IF NOT EXISTS admin_system_stats (
  id SERIAL PRIMARY KEY,
  stat_date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_users INTEGER NOT NULL DEFAULT 0, -- Total registered users
  active_users INTEGER NOT NULL DEFAULT 0, -- Users active in the last 30 days
  monthly_revenue DECIMAL(10,2) NOT NULL DEFAULT 0.00, -- Revenue for the current month
  tokens_sold_month INTEGER NOT NULL DEFAULT 0, -- Tokens sold this month
  total_active_models INTEGER NOT NULL DEFAULT 0, -- Number of active AI models
  average_margin_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00, -- Average margin across all models
  total_ai_interactions INTEGER NOT NULL DEFAULT 0, -- Total AI interactions today
  most_popular_model VARCHAR(100), -- Most used model today
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  -- Ensure one record per date
  CONSTRAINT unique_stat_date UNIQUE(stat_date)
);

-- Index for date-based queries
CREATE INDEX IF NOT EXISTS idx_admin_stats_date ON admin_system_stats(stat_date);

-- =====================================================
-- 5. Admin Session Tracking
-- =====================================================
-- Track admin login sessions for security monitoring

CREATE TABLE IF NOT EXISTS admin_session_log (
  id SERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  login_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  logout_at TIMESTAMP WITH TIME ZONE,
  ip_address INET NOT NULL,
  user_agent TEXT,
  session_duration_minutes INTEGER, -- Calculated on logout
  actions_performed INTEGER DEFAULT 0 -- Number of admin actions in this session
);

-- Index for security queries
CREATE INDEX IF NOT EXISTS idx_admin_session_user_id ON admin_session_log(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_session_login_at ON admin_session_log(login_at);

-- =====================================================
-- 6. Insert Initial Model Data
-- =====================================================
-- Populate the table with current model pricing from our existing credit system

INSERT INTO ai_model_pricing (
  model_id, model_name, provider, text_tokens, image_tokens, 
  target_margin_percent, is_active, is_recommended, performance_tier
) VALUES 
  -- Anthropic Models (from existing creditService.ts)
  ('anthropic_claude-3-5-haiku-20241022', 'Anthropic Claude 3.5 Haiku', 'anthropic', 1, 2, 25.00, true, false, 'fast'),
  ('anthropic_claude-3-5-sonnet-20241022', 'Anthropic Claude 3.5 Sonnet', 'anthropic', 1, 2, 35.00, true, true, 'balanced'),
  ('anthropic_claude-3-opus-20240229', 'Anthropic Claude 3 Opus', 'anthropic', 2, 3, 45.00, true, false, 'premium'),
  ('anthropic_claude-3-sonnet-20240229', 'Anthropic Claude 3 Sonnet', 'anthropic', 1, 2, 35.00, true, false, 'balanced'),
  ('anthropic_claude-3-haiku-20240307', 'Anthropic Claude 3 Haiku', 'anthropic', 1, 2, 20.00, true, false, 'fast'),
  
  -- OpenAI Models
  ('openai_gpt-4o', 'OpenAI GPT-4o', 'openai', 2, 3, 50.00, true, false, 'premium'),
  ('openai_gpt-4o-mini', 'OpenAI GPT-4o Mini', 'openai', 1, 2, 40.00, true, false, 'balanced'),
  ('openai_gpt-4-turbo', 'OpenAI GPT-4 Turbo', 'openai', 2, 4, 60.00, true, false, 'premium'),
  
  -- Google Models
  ('google_gemini-2.5-pro', 'Google Gemini 2.5 Pro', 'google', 3, 5, 65.00, true, false, 'premium'),
  ('google_gemini-1.5-flash', 'Google Gemini 1.5 Flash', 'google', 1, 2, 35.00, true, false, 'fast'),
  
  -- Embedding Models (for RAG operations)
  ('embedding_text-embedding-ada-002', 'OpenAI Text Embedding Ada 002', 'openai', 1, 1, 15.00, true, false, 'fast'),
  ('embedding_text-embedding-3-small', 'OpenAI Text Embedding 3 Small', 'openai', 1, 1, 12.00, true, true, 'fast'),
  ('embedding_text-embedding-3-large', 'OpenAI Text Embedding 3 Large', 'openai', 1, 2, 25.00, true, false, 'balanced')
ON CONFLICT (model_id) DO UPDATE SET
  text_tokens = EXCLUDED.text_tokens,
  image_tokens = EXCLUDED.image_tokens,
  target_margin_percent = EXCLUDED.target_margin_percent,
  is_active = EXCLUDED.is_active,
  is_recommended = EXCLUDED.is_recommended,
  performance_tier = EXCLUDED.performance_tier,
  updated_at = CURRENT_TIMESTAMP;

-- =====================================================
-- 7. Row Level Security (RLS) Policies
-- =====================================================
-- Enable RLS on admin tables for security

ALTER TABLE ai_model_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_change_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_system_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_session_log ENABLE ROW LEVEL SECURITY;

-- Policy: Only admins can read/write pricing data
CREATE POLICY admin_pricing_access ON ai_model_pricing
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- Policy: Only admins can read audit history
CREATE POLICY admin_history_access ON pricing_change_history
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- Policy: Only admins can read system stats
CREATE POLICY admin_stats_access ON admin_system_stats
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- Policy: Admins can only see their own session logs
CREATE POLICY admin_session_access ON admin_session_log
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role = 'super_admin'
  ));

-- =====================================================
-- 8. Functions and Triggers
-- =====================================================

-- Function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to automatically update updated_at
CREATE TRIGGER update_ai_model_pricing_updated_at 
  BEFORE UPDATE ON ai_model_pricing 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to log pricing changes automatically
CREATE OR REPLACE FUNCTION log_pricing_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Only log if this is an UPDATE operation
  IF TG_OP = 'UPDATE' THEN
    -- Log each field that changed
    IF OLD.text_tokens != NEW.text_tokens THEN
      INSERT INTO pricing_change_history (model_id, field_changed, old_value, new_value, changed_by)
      VALUES (NEW.model_id, 'text_tokens', OLD.text_tokens::TEXT, NEW.text_tokens::TEXT, NEW.updated_by);
    END IF;
    
    IF OLD.image_tokens != NEW.image_tokens THEN
      INSERT INTO pricing_change_history (model_id, field_changed, old_value, new_value, changed_by)
      VALUES (NEW.model_id, 'image_tokens', OLD.image_tokens::TEXT, NEW.image_tokens::TEXT, NEW.updated_by);
    END IF;
    
    IF OLD.target_margin_percent != NEW.target_margin_percent THEN
      INSERT INTO pricing_change_history (model_id, field_changed, old_value, new_value, changed_by)
      VALUES (NEW.model_id, 'target_margin_percent', OLD.target_margin_percent::TEXT, NEW.target_margin_percent::TEXT, NEW.updated_by);
    END IF;
    
    IF OLD.is_active != NEW.is_active THEN
      INSERT INTO pricing_change_history (model_id, field_changed, old_value, new_value, changed_by)
      VALUES (NEW.model_id, 'is_active', OLD.is_active::TEXT, NEW.is_active::TEXT, NEW.updated_by);
    END IF;
    
    IF OLD.is_recommended != NEW.is_recommended THEN
      INSERT INTO pricing_change_history (model_id, field_changed, old_value, new_value, changed_by)
      VALUES (NEW.model_id, 'is_recommended', OLD.is_recommended::TEXT, NEW.is_recommended::TEXT, NEW.updated_by);
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to automatically log pricing changes
CREATE TRIGGER log_pricing_changes_trigger 
  AFTER UPDATE ON ai_model_pricing 
  FOR EACH ROW EXECUTE FUNCTION log_pricing_change();

-- =====================================================
-- 9. Grant Necessary Permissions
-- =====================================================

-- Grant service role access to all admin tables
GRANT ALL ON ai_model_pricing TO service_role;
GRANT ALL ON pricing_change_history TO service_role;
GRANT ALL ON admin_system_stats TO service_role;
GRANT ALL ON admin_session_log TO service_role;

-- Grant sequence permissions
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

COMMENT ON TABLE ai_model_pricing IS 'Dynamic pricing configuration for AI models, enabling real-time adjustments without code deployments';
COMMENT ON TABLE pricing_change_history IS 'Audit trail for all pricing changes made through the admin panel';
COMMENT ON TABLE admin_system_stats IS 'Daily aggregated statistics for the admin dashboard';
COMMENT ON TABLE admin_session_log IS 'Security log tracking admin user sessions and activities'; 