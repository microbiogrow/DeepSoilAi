-- Create the plant_dimension_logs table
-- This table stores periodic measurements of plant dimensions to track growth over time.

CREATE TABLE IF NOT EXISTS public.plant_dimension_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plant_id UUID REFERENCES public.plantings(id) ON DELETE CASCADE,
    log_date TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    plant_height NUMERIC,
    plant_width NUMERIC,
    plant_length NUMERIC,
    dimension_units TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Add comments to the table and columns for better understanding
COMMENT ON TABLE public.plant_dimension_logs IS 'Stores periodic measurements of plant dimensions (height, width, length) to track growth over time.';
COMMENT ON COLUMN public.plant_dimension_logs.id IS 'Unique identifier for each dimension log entry.';
COMMENT ON COLUMN public.plant_dimension_logs.plant_id IS 'Foreign key referencing the specific plant in the plantings table.';
COMMENT ON COLUMN public.plant_dimension_logs.log_date IS 'Timestamp when the dimension measurement was taken.';
COMMENT ON COLUMN public.plant_dimension_logs.plant_height IS 'Measured height of the plant at the time of logging.';
COMMENT ON COLUMN public.plant_dimension_logs.plant_width IS 'Measured width of the plant (e.g., canopy spread) at the time of logging.';
COMMENT ON COLUMN public.plant_dimension_logs.plant_length IS 'Measured length of the plant (e.g., trunk diameter or non-symmetrical canopy) at the time of logging.';
COMMENT ON COLUMN public.plant_dimension_logs.dimension_units IS 'Units used for the plant dimensions (e.g., cm, inches).';
COMMENT ON COLUMN public.plant_dimension_logs.notes IS 'Any additional notes or observations related to the measurement.';
COMMENT ON COLUMN public.plant_dimension_logs.created_at IS 'Timestamp when the log entry was created in the database.';

-- Optional: Add an index on plant_id for faster lookups if you frequently query by plant
-- CREATE INDEX IF NOT EXISTS idx_plant_dimension_logs_plant_id ON public.plant_dimension_logs(plant_id);

-- Optional: Add an index on log_date for faster time-based queries
-- CREATE INDEX IF NOT EXISTS idx_plant_dimension_logs_log_date ON public.plant_dimension_logs(log_date); 