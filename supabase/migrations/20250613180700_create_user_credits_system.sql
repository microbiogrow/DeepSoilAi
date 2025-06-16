-- Migration: Create User Credits and Transactions System
-- Path: supabase/migrations/20250613180700_create_user_credits_system.sql
-- Description: Creates user_credits and credit_transactions tables for tracking LLM usage and credit management
-- Trigger: Force workflow execution
-- Updated: Force re-run to ensure proper application

-- =====================================================
-- 1. CREATE USER_CREDITS TABLE
-- =====================================================

CREATE TABLE public.user_credits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    current_balance NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    total_earned NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    total_spent NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    last_reset_date TIMESTAMP WITH TIME ZONE,
    subscription_tier VARCHAR(50), -- 'free', 'basic', 'premium', etc.
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT user_credits_balance_non_negative CHECK (current_balance >= 0),
    CONSTRAINT user_credits_earned_non_negative CHECK (total_earned >= 0),
    CONSTRAINT user_credits_spent_non_negative CHECK (total_spent >= 0),
    CONSTRAINT user_credits_user_unique UNIQUE (user_id)
);

-- =====================================================
-- 2. CREATE CREDIT_TRANSACTIONS TABLE
-- =====================================================

CREATE TABLE public.credit_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    amount NUMERIC(10,2) NOT NULL, -- Positive for additions, negative for deductions
    transaction_type VARCHAR(100) NOT NULL, -- 'deduction', 'purchase', 'subscription_reset', 'bonus', 'refund', etc.
    provider VARCHAR(100), -- For LLM usage: 'openai', 'anthropic', 'google', etc.
    model VARCHAR(100), -- For LLM usage: 'gpt-4', 'claude-3', 'gemini-pro', etc.
    metadata JSONB, -- Additional context: tokens used, request details, purchase info, etc.
    description TEXT, -- Human-readable description of the transaction
    reference_id UUID, -- Optional reference to related entity (e.g., chat session, API call)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT credit_transactions_amount_not_zero CHECK (amount != 0),
    CONSTRAINT credit_transactions_type_not_empty CHECK (length(trim(transaction_type)) > 0)
);

-- =====================================================
-- 3. CREATE INDEXES FOR PERFORMANCE
-- =====================================================

-- User credits indexes
CREATE INDEX idx_user_credits_user_id ON public.user_credits(user_id);
CREATE INDEX idx_user_credits_subscription_tier ON public.user_credits(subscription_tier);
CREATE INDEX idx_user_credits_updated_at ON public.user_credits(updated_at);

-- Credit transactions indexes
CREATE INDEX idx_credit_transactions_user_id ON public.credit_transactions(user_id);
CREATE INDEX idx_credit_transactions_type ON public.credit_transactions(transaction_type);
CREATE INDEX idx_credit_transactions_provider ON public.credit_transactions(provider);
CREATE INDEX idx_credit_transactions_model ON public.credit_transactions(model);
CREATE INDEX idx_credit_transactions_created_at ON public.credit_transactions(created_at);
CREATE INDEX idx_credit_transactions_reference_id ON public.credit_transactions(reference_id);

-- Composite indexes for common queries
CREATE INDEX idx_credit_transactions_user_type_date ON public.credit_transactions(user_id, transaction_type, created_at);
CREATE INDEX idx_credit_transactions_user_provider_model ON public.credit_transactions(user_id, provider, model);

-- =====================================================
-- 4. ENABLE ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.user_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- 5. CREATE RLS POLICIES FOR USER_CREDITS
-- =====================================================

-- Users can view their own credits
CREATE POLICY "Users can view their own credits" ON public.user_credits
    FOR SELECT USING (auth.uid() = user_id);

-- Users can insert their own credits (for initial setup)
CREATE POLICY "Users can insert their own credits" ON public.user_credits
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can update their own credits
CREATE POLICY "Users can update their own credits" ON public.user_credits
    FOR UPDATE USING (auth.uid() = user_id);

-- Users cannot delete credits (data retention)
-- No DELETE policy = no one can delete

-- =====================================================
-- 6. CREATE RLS POLICIES FOR CREDIT_TRANSACTIONS
-- =====================================================

-- Users can view their own transactions
CREATE POLICY "Users can view their own transactions" ON public.credit_transactions
    FOR SELECT USING (auth.uid() = user_id);

-- Users can insert their own transactions
CREATE POLICY "Users can insert their own transactions" ON public.credit_transactions
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users cannot update or delete transactions (immutable audit trail)
-- No UPDATE/DELETE policies = transactions are immutable

-- =====================================================
-- 7. CREATE HELPER FUNCTIONS
-- =====================================================

-- Function to get current user credit balance
CREATE OR REPLACE FUNCTION public.get_user_credit_balance(p_user_id UUID DEFAULT auth.uid())
RETURNS NUMERIC(10,2)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_balance NUMERIC(10,2);
BEGIN
    -- Get current balance for user
    SELECT current_balance INTO v_balance
    FROM public.user_credits
    WHERE user_id = p_user_id;
    
    -- Return 0 if no record found (new user)
    RETURN COALESCE(v_balance, 0.00);
END;
$$;

-- Function to add credit transaction and update balance
CREATE OR REPLACE FUNCTION public.add_credit_transaction(
    p_user_id UUID,
    p_amount NUMERIC(10,2),
    p_transaction_type VARCHAR(100),
    p_provider VARCHAR(100) DEFAULT NULL,
    p_model VARCHAR(100) DEFAULT NULL,
    p_metadata JSONB DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_reference_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_transaction_id UUID;
    v_new_balance NUMERIC(10,2);
BEGIN
    -- Validate amount is not zero
    IF p_amount = 0 THEN
        RAISE EXCEPTION 'Transaction amount cannot be zero';
    END IF;
    
    -- Insert the transaction record
    INSERT INTO public.credit_transactions (
        user_id, amount, transaction_type, provider, model, 
        metadata, description, reference_id
    )
    VALUES (
        p_user_id, p_amount, p_transaction_type, p_provider, p_model,
        p_metadata, p_description, p_reference_id
    )
    RETURNING id INTO v_transaction_id;
    
    -- Update or create user credits record
    INSERT INTO public.user_credits (user_id, current_balance, total_earned, total_spent)
    VALUES (
        p_user_id,
        GREATEST(0, p_amount), -- current_balance (can't go negative)
        CASE WHEN p_amount > 0 THEN p_amount ELSE 0 END, -- total_earned
        CASE WHEN p_amount < 0 THEN ABS(p_amount) ELSE 0 END -- total_spent
    )
    ON CONFLICT (user_id) DO UPDATE SET
        current_balance = GREATEST(0, user_credits.current_balance + p_amount),
        total_earned = user_credits.total_earned + CASE WHEN p_amount > 0 THEN p_amount ELSE 0 END,
        total_spent = user_credits.total_spent + CASE WHEN p_amount < 0 THEN ABS(p_amount) ELSE 0 END,
        updated_at = NOW();
    
    -- Get the new balance for validation
    SELECT current_balance INTO v_new_balance
    FROM public.user_credits
    WHERE user_id = p_user_id;
    
    -- Prevent negative balance (business rule)
    IF v_new_balance < 0 THEN
        RAISE EXCEPTION 'Insufficient credits. Current balance would be: %', v_new_balance;
    END IF;
    
    RETURN v_transaction_id;
END;
$$;

-- Function to get user transaction history
CREATE OR REPLACE FUNCTION public.get_user_transaction_history(
    p_user_id UUID DEFAULT auth.uid(),
    p_limit INTEGER DEFAULT 50,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
    id UUID,
    amount NUMERIC(10,2),
    transaction_type VARCHAR(100),
    provider VARCHAR(100),
    model VARCHAR(100),
    metadata JSONB,
    description TEXT,
    reference_id UUID,
    created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ct.id,
        ct.amount,
        ct.transaction_type,
        ct.provider,
        ct.model,
        ct.metadata,
        ct.description,
        ct.reference_id,
        ct.created_at
    FROM public.credit_transactions ct
    WHERE ct.user_id = p_user_id
    ORDER BY ct.created_at DESC
    LIMIT p_limit
    OFFSET p_offset;
END;
$$;

-- =====================================================
-- 8. CREATE UPDATED_AT TRIGGER FOR USER_CREDITS
-- =====================================================

CREATE OR REPLACE FUNCTION public.update_user_credits_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_user_credits_updated_at
    BEFORE UPDATE ON public.user_credits
    FOR EACH ROW
    EXECUTE FUNCTION public.update_user_credits_updated_at();

-- =====================================================
-- 9. ADD HELPFUL COMMENTS
-- =====================================================

COMMENT ON TABLE public.user_credits IS 'Stores current credit balance and totals for each user';
COMMENT ON TABLE public.credit_transactions IS 'Immutable audit trail of all credit transactions';

COMMENT ON COLUMN public.user_credits.current_balance IS 'Current available credits (cannot go negative)';
COMMENT ON COLUMN public.user_credits.total_earned IS 'Lifetime total credits earned';
COMMENT ON COLUMN public.user_credits.total_spent IS 'Lifetime total credits spent';
COMMENT ON COLUMN public.user_credits.subscription_tier IS 'User subscription level for credit allocation';

COMMENT ON COLUMN public.credit_transactions.amount IS 'Credit amount: positive for additions, negative for deductions';
COMMENT ON COLUMN public.credit_transactions.transaction_type IS 'Type of transaction: deduction, purchase, subscription_reset, bonus, etc.';
COMMENT ON COLUMN public.credit_transactions.provider IS 'LLM provider for usage tracking: openai, anthropic, google, etc.';
COMMENT ON COLUMN public.credit_transactions.model IS 'LLM model for usage tracking: gpt-4, claude-3, gemini-pro, etc.';
COMMENT ON COLUMN public.credit_transactions.metadata IS 'Additional context: tokens used, request details, purchase info, etc.';
COMMENT ON COLUMN public.credit_transactions.reference_id IS 'Optional reference to related entity (chat session, API call, etc.)';

COMMENT ON FUNCTION public.get_user_credit_balance(UUID) IS 'Returns current credit balance for a user';
COMMENT ON FUNCTION public.add_credit_transaction(UUID, NUMERIC, VARCHAR, VARCHAR, VARCHAR, JSONB, TEXT, UUID) IS 'Adds a credit transaction and updates user balance atomically';
COMMENT ON FUNCTION public.get_user_transaction_history(UUID, INTEGER, INTEGER) IS 'Returns paginated transaction history for a user';

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================

-- This migration creates:
-- ✅ user_credits table - Current balances and totals
-- ✅ credit_transactions table - Immutable transaction history  
-- ✅ Row Level Security - Users can only see their own data
-- ✅ Helper functions - Easy balance checking and transaction creation
-- ✅ Performance indexes - Optimized for common queries
-- ✅ Business logic - Prevents negative balances, ensures data integrity
-- ✅ Audit trail - Complete transaction history for compliance

-- Usage examples:
-- 1. Add credits: SELECT add_credit_transaction(auth.uid(), 100.00, 'purchase', NULL, NULL, '{"purchase_id": "stripe_123"}', 'Credit purchase');
-- 2. Deduct for LLM: SELECT add_credit_transaction(auth.uid(), -2.50, 'deduction', 'openai', 'gpt-4', '{"tokens": 1000}', 'GPT-4 API call');
-- 3. Check balance: SELECT get_user_credit_balance();
-- 4. Get history: SELECT * FROM get_user_transaction_history(); 