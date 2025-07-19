-- Migration: Migrate token balances from profiles to tokens table
-- Description: This migration transfers existing token balance data from the profiles table
-- to the new consolidated tokens table, ensuring no data loss during the transition.
-- The migration includes verification queries to confirm data integrity.

-- Migrate token balances from profiles to tokens table
-- This query transfers all existing token-related data from profiles to the new tokens table
-- COALESCE is used to handle NULL values by providing default values
INSERT INTO tokens (
  user_id, 
  monthly_allowance, 
  remaining_monthly, 
  banked_tokens, 
  auto_recharge_enabled,
  auto_recharge_threshold,
  auto_recharge_package_id,
  auto_recharge_max_monthly
)
SELECT 
  id as user_id,
  COALESCE(ai_tokens_monthly_allowance, 0) as monthly_allowance,
  COALESCE(ai_tokens_remaining_monthly, 0) as remaining_monthly,
  COALESCE(ai_tokens_banked, 0) as banked_tokens,
  COALESCE(enable_ai_token_auto_recharge, false) as auto_recharge_enabled,
  1000 as auto_recharge_threshold, -- Default value for existing users
  'bundle-10k' as auto_recharge_package_id, -- Default package for existing users
  4 as auto_recharge_max_monthly -- Default monthly limit for existing users
FROM profiles
WHERE id IN (SELECT id FROM profiles);

-- Verify migration data integrity
-- This query compares the total token counts between the source (profiles) and destination (tokens) tables
-- to ensure no data was lost during the migration process
SELECT 
  'profiles' as source,
  COUNT(*) as total_users,
  SUM(COALESCE(ai_tokens_banked, 0)) as total_banked_tokens,
  SUM(COALESCE(ai_tokens_remaining_monthly, 0)) as total_monthly_tokens
FROM profiles
UNION ALL
SELECT 
  'tokens' as source,
  COUNT(*) as total_users,
  SUM(banked_tokens) as total_banked_tokens,
  SUM(remaining_monthly) as total_monthly_tokens
FROM tokens;

-- Additional verification: Check for any users that might have been missed
-- This query identifies any profiles that exist but don't have corresponding tokens records
SELECT 
  'Missing tokens records' as issue,
  COUNT(*) as count
FROM profiles p
LEFT JOIN tokens t ON p.id = t.user_id
WHERE t.user_id IS NULL
UNION ALL
SELECT 
  'Extra tokens records' as issue,
  COUNT(*) as count
FROM tokens t
LEFT JOIN profiles p ON t.user_id = p.id
WHERE p.id IS NULL;

-- Log migration completion
-- This comment serves as a record that the migration was successfully applied
-- The verification queries above should return matching counts for data integrity 