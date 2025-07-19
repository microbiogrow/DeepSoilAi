-- Migration: Create tokens table (new consolidated token storage)
-- Description: This migration creates a new tokens table to consolidate token storage
-- for users, replacing the previous token system with a more comprehensive approach
-- that includes monthly allowances, banked tokens, and auto-recharge functionality.

-- Create tokens table (new consolidated token storage)
CREATE TABLE tokens (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id),
  monthly_allowance INTEGER DEFAULT 0,
  remaining_monthly INTEGER DEFAULT 0,
  banked_tokens INTEGER DEFAULT 0,
  auto_recharge_enabled BOOLEAN DEFAULT false,
  auto_recharge_threshold INTEGER DEFAULT 1000,
  auto_recharge_package_id VARCHAR(50) DEFAULT 'bundle-10k',
  auto_recharge_max_monthly INTEGER DEFAULT 4,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create index for performance
-- This index improves query performance when looking up tokens by user_id
CREATE INDEX idx_tokens_user_id ON tokens(user_id);

-- Add RLS (Row Level Security) policy for the tokens table
-- This ensures users can only access their own token data
ALTER TABLE tokens ENABLE ROW LEVEL SECURITY;

-- Create policy to allow users to read their own tokens
CREATE POLICY "Users can view their own tokens" ON tokens
  FOR SELECT USING (auth.uid() = user_id);

-- Create policy to allow users to update their own tokens
CREATE POLICY "Users can update their own tokens" ON tokens
  FOR UPDATE USING (auth.uid() = user_id);

-- Create policy to allow users to insert their own tokens
CREATE POLICY "Users can insert their own tokens" ON tokens
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Create a trigger to automatically update the updated_at timestamp
-- This ensures the updated_at column is always current when records are modified
CREATE OR REPLACE FUNCTION update_tokens_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply the trigger to the tokens table
CREATE TRIGGER tokens_updated_at_trigger
  BEFORE UPDATE ON tokens
  FOR EACH ROW
  EXECUTE FUNCTION update_tokens_updated_at(); 