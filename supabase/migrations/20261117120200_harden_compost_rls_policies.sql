-- Defense-in-depth hardening for compost-table RLS.
-- Ensures temperature readings are tied to a pile owned by the caller, and
-- makes pile_turns policies explicitly authenticated-only.

BEGIN;

ALTER TABLE public.piles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.temperature_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moisture_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pile_turns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable insert temperature readings for authenticated users only" ON public.temperature_readings;
CREATE POLICY "Enable insert temperature readings for authenticated users only"
  ON public.temperature_readings FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM public.piles p
      WHERE p.id = temperature_readings.pile_id AND p.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Allow insert for pile owners" ON public.pile_turns;
CREATE POLICY "Allow insert for pile owners"
  ON public.pile_turns FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT p.user_id FROM public.piles p WHERE p.id = pile_turns.pile_id)
      = auth.uid()
  );

DROP POLICY IF EXISTS "Allow select for pile owners" ON public.pile_turns;
CREATE POLICY "Allow select for pile owners"
  ON public.pile_turns FOR SELECT TO authenticated
  USING (
    (SELECT p.user_id FROM public.piles p WHERE p.id = pile_turns.pile_id)
      = auth.uid()
  );

DROP POLICY IF EXISTS "Allow update for pile owners" ON public.pile_turns;
CREATE POLICY "Allow update for pile owners"
  ON public.pile_turns FOR UPDATE TO authenticated
  USING (
    (SELECT p.user_id FROM public.piles p WHERE p.id = pile_turns.pile_id)
      = auth.uid()
  )
  WITH CHECK (
    (SELECT p.user_id FROM public.piles p WHERE p.id = pile_turns.pile_id)
      = auth.uid()
  );

DROP POLICY IF EXISTS "Allow delete for pile owners" ON public.pile_turns;
CREATE POLICY "Allow delete for pile owners"
  ON public.pile_turns FOR DELETE TO authenticated
  USING (
    (SELECT p.user_id FROM public.piles p WHERE p.id = pile_turns.pile_id)
      = auth.uid()
  );

COMMIT;
