CREATE TABLE public.ph_readings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pile_id UUID NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    reading_date TIMESTAMPTZ NOT NULL DEFAULT now(),
    ph_value NUMERIC(4, 2) NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT fk_ph_readings_pile
        FOREIGN KEY (pile_id)
        REFERENCES public.piles(id)
        ON DELETE CASCADE
);

CREATE INDEX idx_ph_readings_pile_id ON public.ph_readings(pile_id);
CREATE INDEX idx_ph_readings_user_id ON public.ph_readings(user_id);

ALTER TABLE public.ph_readings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow users to see their own ph_readings"
ON public.ph_readings
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Allow users to insert their own ph_readings"
ON public.ph_readings
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to update their own ph_readings"
ON public.ph_readings
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow users to delete their own ph_readings"
ON public.ph_readings
FOR DELETE
USING (auth.uid() = user_id);

COMMENT ON TABLE public.ph_readings IS 'Stores pH readings for compost piles.';
COMMENT ON COLUMN public.ph_readings.pile_id IS 'Foreign key to the compost pile this pH reading belongs to.';
COMMENT ON COLUMN public.ph_readings.user_id IS 'Foreign key to the user who owns this pH reading.';
COMMENT ON COLUMN public.ph_readings.reading_date IS 'Date and time when the pH reading was taken.';
COMMENT ON COLUMN public.ph_readings.ph_value IS 'The measured pH value.';
COMMENT ON COLUMN public.ph_readings.notes IS 'Optional notes about the pH reading.'; 