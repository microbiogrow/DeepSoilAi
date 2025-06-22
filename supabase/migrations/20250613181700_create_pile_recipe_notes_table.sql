--
-- File: 20250613181700_create_pile_recipe_notes_table.sql
-- Title: Create Pile Recipe Notes Table
--
-- Description:
-- This migration creates the pile_recipe_notes table to store notes and observations
-- related to specific pile recipes and their implementation in actual compost piles.
-- This allows users to track recipe performance, modifications, and outcomes for
-- better compost management and recipe optimization.
--

-- Create pile_recipe_notes table
CREATE TABLE IF NOT EXISTS public.pile_recipe_notes (
    -- Primary key using UUID for distributed system compatibility
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Foreign key to pile_recipes table to link notes to specific recipes
    recipe_id UUID NOT NULL REFERENCES public.pile_recipes(id) ON DELETE CASCADE,
    
    -- Foreign key to piles table to link notes to specific pile implementations
    pile_id UUID NOT NULL REFERENCES public.piles(id) ON DELETE CASCADE,
    
    -- The actual note content - required field for meaningful data
    content TEXT NOT NULL,
    
    -- Audit timestamps using TIMESTAMPTZ for timezone awareness
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- User who created the note for accountability and tracking
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Create indexes for better query performance on frequently used columns
CREATE INDEX IF NOT EXISTS idx_pile_recipe_notes_recipe_id ON public.pile_recipe_notes(recipe_id);
CREATE INDEX IF NOT EXISTS idx_pile_recipe_notes_pile_id ON public.pile_recipe_notes(pile_id);
CREATE INDEX IF NOT EXISTS idx_pile_recipe_notes_user_id ON public.pile_recipe_notes(user_id);
CREATE INDEX IF NOT EXISTS idx_pile_recipe_notes_created_at ON public.pile_recipe_notes(created_at DESC);

-- Create composite index for common query patterns (recipe + pile combination)
CREATE INDEX IF NOT EXISTS idx_pile_recipe_notes_recipe_pile ON public.pile_recipe_notes(recipe_id, pile_id);

-- Add the trigger to automatically update the updated_at column
-- Note: Reusing the existing handle_updated_at function created in previous migration
CREATE TRIGGER trigger_pile_recipe_notes_updated_at
    BEFORE UPDATE ON public.pile_recipe_notes
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Add helpful comments to columns for documentation
COMMENT ON TABLE public.pile_recipe_notes IS 'Stores notes and observations about how specific pile recipes perform in actual compost piles';
COMMENT ON COLUMN public.pile_recipe_notes.id IS 'Unique identifier for the note record';
COMMENT ON COLUMN public.pile_recipe_notes.recipe_id IS 'Reference to the pile recipe this note is about';
COMMENT ON COLUMN public.pile_recipe_notes.pile_id IS 'Reference to the specific pile where the recipe was implemented';
COMMENT ON COLUMN public.pile_recipe_notes.content IS 'The actual note content describing observations, modifications, or outcomes';
COMMENT ON COLUMN public.pile_recipe_notes.created_at IS 'When the note was originally created';
COMMENT ON COLUMN public.pile_recipe_notes.updated_at IS 'When the note was last modified, automatically maintained by trigger';
COMMENT ON COLUMN public.pile_recipe_notes.user_id IS 'User who created this note for accountability';

-- Enable Row Level Security (RLS) for data protection
ALTER TABLE public.pile_recipe_notes ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for pile_recipe_notes access control
-- Users can only see and modify their own notes
CREATE POLICY "Users can view their own pile recipe notes" ON public.pile_recipe_notes
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own pile recipe notes" ON public.pile_recipe_notes
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pile recipe notes" ON public.pile_recipe_notes
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own pile recipe notes" ON public.pile_recipe_notes
    FOR DELETE USING (auth.uid() = user_id);

-- Verify the table was created successfully with all constraints and indexes
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'pile_recipe_notes'
ORDER BY ordinal_position; 