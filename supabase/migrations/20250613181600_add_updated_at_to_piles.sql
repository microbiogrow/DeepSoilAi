--
-- File: 20250613181600_add_updated_at_to_piles.sql
-- Title: Add updated_at Column to Piles Table
--
-- Description:
-- This migration adds an updated_at timestamp column to the piles table to track
-- when pile records are modified. This improves data auditing and change tracking
-- capabilities for the compost pile management system.
--

-- Add updated_at column to piles table
ALTER TABLE public.piles 
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Update existing records to have the same updated_at as created_at initially
UPDATE public.piles 
SET updated_at = created_at 
WHERE updated_at IS NULL;

-- Make the column NOT NULL after setting initial values
ALTER TABLE public.piles 
ALTER COLUMN updated_at SET NOT NULL;

-- Create or replace the trigger function to automatically update the updated_at column
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger to automatically update updated_at on pile updates
DROP TRIGGER IF EXISTS trigger_piles_updated_at ON public.piles;
CREATE TRIGGER trigger_piles_updated_at
    BEFORE UPDATE ON public.piles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Add helpful comment to the column
COMMENT ON COLUMN public.piles.updated_at IS 'Timestamp when the pile record was last updated, automatically maintained by trigger';

-- Verify the column was added successfully
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'piles' 
  AND column_name = 'updated_at'; 