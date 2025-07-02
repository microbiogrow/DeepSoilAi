-- =====================================================
-- Bundle Token System Database Migration
-- File: 20250725120500_create_bundle_token_system.sql
-- Date: 2025-01-13
-- Purpose: Implement bundle token purchasing system with analytics
-- =====================================================

-- =====================================================
-- 1. ENHANCE PROFILES TABLE WITH BUNDLE PREFERENCES
-- =====================================================
-- Add bundle-related preference and tracking fields to user profiles
-- These fields manage auto-recharge settings and purchase history

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS auto_recharge_pack_preference VARCHAR(50) DEFAULT 'bundle-10k';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_bundle_purchase_date TIMESTAMP;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS preferred_bundle_tier VARCHAR(20);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS total_bundle_purchases INTEGER DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS total_bundle_tokens_purchased INTEGER DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS auto_recharge_package_id VARCHAR(50) DEFAULT 'bundle-10k';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS auto_recharge_max_monthly INTEGER DEFAULT 4;

-- =====================================================
-- 2. CREATE BUNDLE ANALYTICS TABLE
-- =====================================================
-- Comprehensive tracking table for bundle purchase analytics
-- Stores detailed purchase information for business intelligence

CREATE TABLE IF NOT EXISTS bundle_analytics (
    id SERIAL PRIMARY KEY,
    bundle_id VARCHAR(100) NOT NULL,                    -- Unique bundle product identifier
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,  -- Links to user profile
    purchase_date TIMESTAMP DEFAULT NOW(),             -- When the bundle was purchased
    total_amount INTEGER NOT NULL,                     -- Total purchase amount in cents
    token_quantity INTEGER NOT NULL,                   -- Number of tokens in bundle
    bundle_tier VARCHAR(20) NOT NULL,                  -- Bundle tier (e.g., 'basic', 'pro', 'enterprise')
    discount_amount INTEGER DEFAULT 0,                 -- Discount applied in cents
    customer_type VARCHAR(20),                         -- Customer category for segmentation
    conversion_source VARCHAR(50),                     -- How user found/converted to purchase
    stripe_payment_intent_id VARCHAR(100),             -- Stripe payment reference
    metadata JSONB,                                    -- Additional flexible data storage
    created_at TIMESTAMP DEFAULT NOW(),               -- Record creation timestamp
    updated_at TIMESTAMP DEFAULT NOW()                -- Record last update timestamp
);

-- =====================================================
-- 3. CREATE PERFORMANCE INDEXES
-- =====================================================
-- Optimized indexes for common query patterns in bundle analytics

CREATE INDEX IF NOT EXISTS idx_bundle_analytics_date ON bundle_analytics(purchase_date);
CREATE INDEX IF NOT EXISTS idx_bundle_analytics_bundle ON bundle_analytics(bundle_id);
CREATE INDEX IF NOT EXISTS idx_bundle_analytics_user ON bundle_analytics(user_id);
CREATE INDEX IF NOT EXISTS idx_bundle_analytics_tier ON bundle_analytics(bundle_tier);
CREATE INDEX IF NOT EXISTS idx_bundle_analytics_source ON bundle_analytics(conversion_source);
CREATE INDEX IF NOT EXISTS idx_bundle_analytics_customer_type ON bundle_analytics(customer_type);

-- =====================================================
-- 4. ENHANCE TOKEN TRANSACTIONS TABLE
-- =====================================================
-- Add bundle-specific tracking fields to existing token transaction system

ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS bundle_details JSONB;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS conversion_source VARCHAR(50);

-- =====================================================
-- 5. CONFIGURE ROW LEVEL SECURITY (RLS)
-- =====================================================
-- Ensure users can only access their own bundle data for privacy

ALTER TABLE bundle_analytics ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only see their own bundle analytics
CREATE POLICY "Users can view own bundle analytics" ON bundle_analytics
    FOR SELECT USING (auth.uid() = user_id);

-- RLS Policy: Allow inserts for bundle purchases (system level)
-- This allows the system to create new bundle analytics records
CREATE POLICY "Allow bundle analytics inserts" ON bundle_analytics
    FOR INSERT WITH CHECK (true);

-- =====================================================
-- 6. CREATE BUSINESS INTELLIGENCE VIEWS
-- =====================================================

-- Bundle Performance Summary View
-- Provides comprehensive analytics on bundle performance by product and tier
CREATE OR REPLACE VIEW bundle_performance_summary AS
SELECT 
    bundle_id,                                         -- Bundle product identifier
    bundle_tier,                                       -- Bundle tier level
    COUNT(*) as total_purchases,                       -- Total number of purchases
    SUM(token_quantity) as total_tokens_sold,          -- Total tokens sold in this bundle
    SUM(total_amount) as total_revenue,                -- Total revenue generated
    AVG(total_amount) as avg_order_value,              -- Average order value
    SUM(discount_amount) as total_discounts,           -- Total discounts given
    COUNT(DISTINCT user_id) as unique_customers,       -- Number of unique customers
    MIN(purchase_date) as first_purchase,              -- Date of first purchase
    MAX(purchase_date) as latest_purchase              -- Date of most recent purchase
FROM bundle_analytics
GROUP BY bundle_id, bundle_tier
ORDER BY total_revenue DESC;

-- Customer Conversion Summary View  
-- Analyzes customer conversion patterns and sources
CREATE OR REPLACE VIEW customer_conversion_summary AS
SELECT 
    customer_type,                                     -- Type of customer (new, returning, etc.)
    conversion_source,                                 -- How they discovered/converted
    COUNT(*) as purchase_count,                        -- Number of purchases from this source
    SUM(total_amount) as total_revenue,                -- Total revenue from this source
    AVG(total_amount) as avg_order_value,              -- Average order value for this source
    AVG(token_quantity) as avg_tokens_per_purchase     -- Average tokens purchased per transaction
FROM bundle_analytics
GROUP BY customer_type, conversion_source
ORDER BY total_revenue DESC;

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================
-- The Bundle Token System is now ready for:
-- 1. Bundle purchase tracking and analytics
-- 2. User preference management for auto-recharge
-- 3. Business intelligence reporting on bundle performance
-- 4. Customer conversion analysis
-- 5. Enhanced token transaction tracking
-- ===================================================== 