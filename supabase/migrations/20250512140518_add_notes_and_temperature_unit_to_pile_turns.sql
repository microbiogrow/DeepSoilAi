-- Add notes and temperature_unit columns to pile_turns table

ALTER TABLE public.pile_turns
ADD COLUMN notes TEXT NULL,
ADD COLUMN temperature_unit TEXT NULL;

-- Optional: Add a comment to describe the new columns
COMMENT ON COLUMN public.pile_turns.notes IS 'General notes specific to this compost pile turn.';
COMMENT ON COLUMN public.pile_turns.temperature_unit IS 'The unit of measurement for the temperature recorded at this turn (e.g., Celsius, Fahrenheit).'; 