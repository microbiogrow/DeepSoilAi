-- Migration File: Setup RLS for New Garden-Related Tables

-- ---------------------------------------------------------------------------
-- Section 1: Enable RLS and Define Policies for public.gardens
-- ---------------------------------------------------------------------------
ALTER TABLE public.gardens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own gardens"
ON public.gardens
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Section 2: Enable RLS and Define Policies for public.garden_journal_entries
-- ---------------------------------------------------------------------------
ALTER TABLE public.garden_journal_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own garden journal entries"
ON public.garden_journal_entries
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Section 3: Enable RLS and Define Policies for public.plant_growth_photos
-- ---------------------------------------------------------------------------
ALTER TABLE public.plant_growth_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own plant growth photos"
ON public.plant_growth_photos
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- End of migration script 