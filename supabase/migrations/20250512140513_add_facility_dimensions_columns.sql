-- Add dimension columns to the 'facilities' table
-- This migration adds length, width, depth, and dimension_units columns to the 'facilities' table
-- to store the physical dimensions of a facility.

-- Add 'length' column for facility length
ALTER TABLE public.facilities
ADD COLUMN length NUMERIC;

-- Add 'width' column for facility width
ALTER TABLE public.facilities
ADD COLUMN width NUMERIC;

-- Add 'depth' column for facility depth
ALTER TABLE public.facilities
ADD COLUMN depth NUMERIC;

-- Add 'dimension_units' column for the units of measurement (e.g., meters, feet)
ALTER TABLE public.facilities
ADD COLUMN dimension_units TEXT;

-- Comments explaining the new columns and their purpose.
-- Consider adding CHECK constraints if dimensions must be positive, e.g.:
-- ALTER TABLE public.facilities ADD CONSTRAINT check_positive_length CHECK (length > 0);
-- ALTER TABLE public.facilities ADD CONSTRAINT check_positive_width CHECK (width > 0);
-- ALTER TABLE public.facilities ADD CONSTRAINT check_positive_depth CHECK (depth > 0); 