-- Add value column to existing moisture_readings table
ALTER TABLE public.moisture_readings
ADD COLUMN value TEXT;

COMMENT ON COLUMN public.moisture_readings.value IS 'The actual moisture reading value (can be numeric, a scale, or descriptive text). To be refined later into structured input.';

-- Ensure RLS is enabled (if not already)
-- ALTER TABLE public.moisture_readings ENABLE ROW LEVEL SECURITY; -- Uncomment if needed

-- Ensure appropriate RLS policies exist (example from previous message, adjust as needed)
/*
DROP POLICY IF EXISTS "Users can manage moisture readings for their piles" ON public.moisture_readings;
CREATE POLICY "Users can manage moisture readings for their piles"
ON public.moisture_readings
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.piles p
    WHERE p.id = moisture_readings.pile_id AND p.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.piles p
    WHERE p.id = moisture_readings.pile_id AND p.user_id = auth.uid()
  )
);
*/ 