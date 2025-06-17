-- SQL Migration: Pricing Monitor Tables
-- File: sql/pricing_monitor_tables.sql
-- Purpose: Creates tables to support automated pricing monitoring and synchronization

-- =====================================================
-- Provider Pricing Changes Table
-- Tracks all detected pricing changes from providers (separate from admin changes)
-- =====================================================

CREATE TABLE IF NOT EXISTS provider_pricing_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id VARCHAR(200) NOT NULL,
  provider VARCHAR(100) NOT NULL,
  model_name VARCHAR(200) NOT NULL,
  field_changed VARCHAR(50) NOT NULL CHECK (field_changed IN ('input_cost', 'output_cost', 'both')),
  old_value DECIMAL(10,4) NOT NULL,
  new_value DECIMAL(10,4) NOT NULL,
  percentage_change DECIMAL(8,2) NOT NULL,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL DEFAULT 'detected' CHECK (status IN ('detected', 'approved', 'applied', 'rejected')),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  applied_at TIMESTAMPTZ,
  changed_by VARCHAR(100) DEFAULT 'pricing_monitor_system',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_provider_pricing_changes_model_id ON provider_pricing_changes(model_id);
CREATE INDEX IF NOT EXISTS idx_provider_pricing_changes_provider ON provider_pricing_changes(provider);
CREATE INDEX IF NOT EXISTS idx_provider_pricing_changes_status ON provider_pricing_changes(status);
CREATE INDEX IF NOT EXISTS idx_provider_pricing_changes_detected_at ON provider_pricing_changes(detected_at);

-- =====================================================
-- Pricing Margin Configuration Table
-- Stores margin settings per provider and model tier
-- =====================================================

CREATE TABLE IF NOT EXISTS pricing_margin_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR(100) NOT NULL,
  model_tier VARCHAR(20) NOT NULL CHECK (model_tier IN ('fast', 'balanced', 'premium')),
  min_margin_percent DECIMAL(5,2) NOT NULL DEFAULT 15.0,
  target_margin_percent DECIMAL(5,2) NOT NULL DEFAULT 35.0,
  max_margin_percent DECIMAL(5,2) NOT NULL DEFAULT 100.0,
  auto_update_enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(provider, model_tier)
);

-- Add index for quick lookups
CREATE INDEX IF NOT EXISTS idx_pricing_margin_config_provider_tier ON pricing_margin_config(provider, model_tier);

-- =====================================================
-- Pricing Monitor Runs Table
-- Logs each pricing monitor execution for tracking
-- =====================================================

CREATE TABLE IF NOT EXISTS pricing_monitor_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
  changes_detected INTEGER DEFAULT 0,
  changes_applied INTEGER DEFAULT 0,
  providers_checked TEXT[], -- Array of provider names checked
  run_duration_ms INTEGER, -- Execution time in milliseconds
  error_message TEXT,
  triggered_by VARCHAR(100) DEFAULT 'automated_schedule',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add index for performance
CREATE INDEX IF NOT EXISTS idx_pricing_monitor_runs_run_at ON pricing_monitor_runs(run_at DESC);
CREATE INDEX IF NOT EXISTS idx_pricing_monitor_runs_status ON pricing_monitor_runs(status);

-- =====================================================
-- Admin Notifications Table
-- Stores notifications for admins about pricing changes
-- =====================================================

CREATE TABLE IF NOT EXISTS admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  type VARCHAR(50) NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  data JSONB, -- Additional structured data
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_admin_notifications_user_id ON admin_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_type ON admin_notifications(type);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_created_at ON admin_notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_unread ON admin_notifications(user_id, read_at) WHERE read_at IS NULL;

-- =====================================================
-- Update ai_model_pricing table to include provider costs
-- Adds columns to track actual provider pricing
-- =====================================================

-- Add provider cost tracking columns if they don't exist
DO $$ 
BEGIN
    -- Add provider_input_cost column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'ai_model_pricing' 
                   AND column_name = 'provider_input_cost') THEN
        ALTER TABLE ai_model_pricing 
        ADD COLUMN provider_input_cost DECIMAL(10,4);
    END IF;
    
    -- Add provider_output_cost column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'ai_model_pricing' 
                   AND column_name = 'provider_output_cost') THEN
        ALTER TABLE ai_model_pricing 
        ADD COLUMN provider_output_cost DECIMAL(10,4);
    END IF;
    
    -- Add context_window column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'ai_model_pricing' 
                   AND column_name = 'context_window') THEN
        ALTER TABLE ai_model_pricing 
        ADD COLUMN context_window INTEGER;
    END IF;
    
    -- Add last_provider_sync column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'ai_model_pricing' 
                   AND column_name = 'last_provider_sync') THEN
        ALTER TABLE ai_model_pricing 
        ADD COLUMN last_provider_sync TIMESTAMPTZ;
    END IF;
END $$;

-- =====================================================
-- Insert Default Margin Configurations
-- Sets up reasonable default margins for each provider
-- =====================================================

INSERT INTO pricing_margin_config (provider, model_tier, min_margin_percent, target_margin_percent, max_margin_percent, auto_update_enabled)
VALUES 
  -- Anthropic margins
  ('anthropic', 'fast', 20.0, 25.0, 50.0, true),      -- Haiku models
  ('anthropic', 'balanced', 25.0, 35.0, 60.0, true),  -- Sonnet models  
  ('anthropic', 'premium', 35.0, 45.0, 80.0, true),   -- Opus models
  
  -- OpenAI margins
  ('openai', 'fast', 30.0, 40.0, 70.0, true),         -- Mini models
  ('openai', 'balanced', 35.0, 50.0, 80.0, true),     -- Standard models
  ('openai', 'premium', 40.0, 55.0, 100.0, true),     -- Premium models (o1, GPT-4)
  
  -- Google margins  
  ('google', 'fast', 25.0, 35.0, 60.0, true),         -- Flash models
  ('google', 'balanced', 30.0, 40.0, 70.0, true),     -- Pro models
  ('google', 'premium', 35.0, 50.0, 85.0, true)       -- Ultra models
ON CONFLICT (provider, model_tier) 
DO UPDATE SET
  updated_at = NOW();

-- =====================================================
-- Update Current Models with Provider Costs
-- Initializes provider cost data for existing models
-- =====================================================

-- Update Anthropic models with current provider costs
UPDATE ai_model_pricing 
SET 
  provider_input_cost = CASE model_id
    WHEN 'anthropic_claude-3-5-sonnet-20241022' THEN 3.00
    WHEN 'anthropic_claude-3-5-haiku-20241022' THEN 0.80
    WHEN 'anthropic_claude-3-opus-20240229' THEN 15.00
    ELSE provider_input_cost
  END,
  provider_output_cost = CASE model_id
    WHEN 'anthropic_claude-3-5-sonnet-20241022' THEN 15.00
    WHEN 'anthropic_claude-3-5-haiku-20241022' THEN 4.00
    WHEN 'anthropic_claude-3-opus-20240229' THEN 75.00
    ELSE provider_output_cost
  END,
  context_window = CASE model_id
    WHEN 'anthropic_claude-3-5-sonnet-20241022' THEN 200000
    WHEN 'anthropic_claude-3-5-haiku-20241022' THEN 200000
    WHEN 'anthropic_claude-3-opus-20240229' THEN 200000
    ELSE context_window
  END,
  last_provider_sync = NOW()
WHERE provider = 'anthropic';

-- Update OpenAI models with current provider costs
UPDATE ai_model_pricing 
SET 
  provider_input_cost = CASE model_id
    WHEN 'openai_gpt-4o' THEN 2.50
    WHEN 'openai_gpt-4o-mini' THEN 0.15
    WHEN 'openai_gpt-4-turbo' THEN 10.00
    ELSE provider_input_cost
  END,
  provider_output_cost = CASE model_id
    WHEN 'openai_gpt-4o' THEN 10.00
    WHEN 'openai_gpt-4o-mini' THEN 0.60
    WHEN 'openai_gpt-4-turbo' THEN 30.00
    ELSE provider_output_cost
  END,
  context_window = CASE model_id
    WHEN 'openai_gpt-4o' THEN 128000
    WHEN 'openai_gpt-4o-mini' THEN 128000
    WHEN 'openai_gpt-4-turbo' THEN 128000
    ELSE context_window
  END,
  last_provider_sync = NOW()
WHERE provider = 'openai';

-- Update Google models with current provider costs
UPDATE ai_model_pricing 
SET 
  provider_input_cost = CASE model_id
    WHEN 'google_gemini-2.5-pro' THEN 2.50
    WHEN 'google_gemini-1.5-flash' THEN 0.15
    ELSE provider_input_cost
  END,
  provider_output_cost = CASE model_id
    WHEN 'google_gemini-2.5-pro' THEN 15.00
    WHEN 'google_gemini-1.5-flash' THEN 0.60
    ELSE provider_output_cost
  END,
  context_window = CASE model_id
    WHEN 'google_gemini-2.5-pro' THEN 1000000
    WHEN 'google_gemini-1.5-flash' THEN 1000000
    ELSE context_window
  END,
  last_provider_sync = NOW()
WHERE provider = 'google';

-- =====================================================
-- Row Level Security (RLS) Policies
-- Ensures proper access controls for the new tables
-- =====================================================

-- Enable RLS on new tables
ALTER TABLE provider_pricing_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_margin_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_monitor_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_notifications ENABLE ROW LEVEL SECURITY;

-- Provider pricing changes policies (fixed to use profiles table)
CREATE POLICY "Admin users can view all provider pricing changes" ON provider_pricing_changes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

CREATE POLICY "Admin users can update provider pricing change status" ON provider_pricing_changes
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- Pricing margin config policies (fixed to use profiles table)
CREATE POLICY "Admin users can manage margin config" ON pricing_margin_config
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- Pricing monitor runs policies (fixed to use profiles table)
CREATE POLICY "Admin users can view monitor runs" ON pricing_monitor_runs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- Admin notifications policies
CREATE POLICY "Users can view their own notifications" ON admin_notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can update their own notifications" ON admin_notifications
  FOR UPDATE USING (user_id = auth.uid());

-- System can insert any data (for the pricing monitor service)
CREATE POLICY "System can insert provider pricing changes" ON provider_pricing_changes
  FOR INSERT WITH CHECK (true);

CREATE POLICY "System can insert monitor runs" ON pricing_monitor_runs
  FOR INSERT WITH CHECK (true);

CREATE POLICY "System can insert notifications" ON admin_notifications
  FOR INSERT WITH CHECK (true);

-- =====================================================
-- Helpful Views for Reporting
-- Creates convenient views for common queries
-- =====================================================

-- View for pending pricing changes
CREATE OR REPLACE VIEW pending_pricing_changes AS
SELECT 
  ppc.*,
  amp.model_name as current_model_name,
  amp.target_margin_percent,
  amp.is_active
FROM provider_pricing_changes ppc
LEFT JOIN ai_model_pricing amp ON ppc.model_id = amp.model_id
WHERE ppc.status = 'detected'
ORDER BY ppc.detected_at DESC;

-- View for pricing monitor dashboard
CREATE OR REPLACE VIEW pricing_monitor_dashboard AS
SELECT 
  (SELECT COUNT(*) FROM provider_pricing_changes WHERE status = 'detected') as pending_changes,
  (SELECT COUNT(*) FROM provider_pricing_changes WHERE status = 'applied' AND applied_at > NOW() - INTERVAL '24 hours') as changes_applied_today,
  (SELECT COUNT(*) FROM provider_pricing_changes WHERE status = 'applied' AND applied_at > NOW() - INTERVAL '7 days') as changes_applied_week,
  (SELECT run_at FROM pricing_monitor_runs WHERE status = 'completed' ORDER BY run_at DESC LIMIT 1) as last_successful_run,
  (SELECT COUNT(DISTINCT provider) FROM ai_model_pricing WHERE is_active = true) as providers_monitored,
  (SELECT COUNT(*) FROM ai_model_pricing WHERE is_active = true) as models_tracked;

-- Grant access to views for admin users
GRANT SELECT ON pending_pricing_changes TO authenticated;
GRANT SELECT ON pricing_monitor_dashboard TO authenticated;

-- =====================================================
-- Grant Necessary Permissions
-- =====================================================

-- Grant service role access to all new tables
GRANT ALL ON provider_pricing_changes TO service_role;
GRANT ALL ON pricing_margin_config TO service_role;
GRANT ALL ON pricing_monitor_runs TO service_role;
GRANT ALL ON admin_notifications TO service_role;

-- Grant sequence permissions
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Add table comments for documentation
COMMENT ON TABLE provider_pricing_changes IS 'Tracks all detected pricing changes from AI model providers for automated monitoring';
COMMENT ON TABLE pricing_margin_config IS 'Configuration for pricing margins per provider and model tier';
COMMENT ON TABLE pricing_monitor_runs IS 'Logs each pricing monitor execution for tracking and debugging';
COMMENT ON TABLE admin_notifications IS 'Stores notifications for admin users about system events and pricing changes'; 