-- Migration: Update "basic" to "beginner" plan references
-- Description: This migration updates all plan_id references from "basic" to "beginner"
-- in both the profiles and subscriptions tables to standardize the naming convention.
-- This change ensures consistency across the application and aligns with the new plan naming.

-- Update all "basic" to "beginner" in profiles table
-- This change standardizes the plan naming convention for user profiles
UPDATE profiles SET plan_id = 'beginner' WHERE plan_id = 'basic';

-- Update all "basic" to "beginner" in subscriptions table  
-- This change ensures subscription records match the updated plan naming
UPDATE subscriptions SET plan_id = 'beginner' WHERE plan_id = 'basic';

-- Verify the updates by showing current plan distribution
-- This query shows the distribution of plan types in the profiles table after the update
SELECT 
  'profiles' as table_name,
  plan_id, 
  COUNT(*) as user_count 
FROM profiles 
GROUP BY plan_id 
ORDER BY user_count DESC;

-- Verify subscription plan distribution
-- This query shows the distribution of plan types in the subscriptions table after the update
SELECT 
  'subscriptions' as table_name,
  plan_id, 
  COUNT(*) as subscription_count 
FROM subscriptions 
GROUP BY plan_id 
ORDER BY subscription_count DESC;

-- Verify no "basic" records remain in either table
-- This verification ensures that all "basic" references have been successfully updated
-- Both queries should return 0 for basic_count if the migration was successful
SELECT 
  'profiles' as table_name,
  COUNT(*) as basic_count 
FROM profiles 
WHERE plan_id = 'basic'
UNION ALL
SELECT 
  'subscriptions' as table_name,
  COUNT(*) as basic_count 
FROM subscriptions 
WHERE plan_id = 'basic';

-- Additional verification: Check for any orphaned or invalid plan references
-- This query helps identify any potential data integrity issues after the update
SELECT 
  'profiles_invalid_plans' as issue,
  plan_id,
  COUNT(*) as count
FROM profiles 
WHERE plan_id NOT IN ('beginner', 'pro', 'enterprise', 'custom')
GROUP BY plan_id
UNION ALL
SELECT 
  'subscriptions_invalid_plans' as issue,
  plan_id,
  COUNT(*) as count
FROM subscriptions 
WHERE plan_id NOT IN ('beginner', 'pro', 'enterprise', 'custom')
GROUP BY plan_id;

-- Log migration completion
-- This comment serves as a record that the plan naming standardization was successfully applied
-- The verification queries above should confirm that all "basic" references were updated to "beginner" 