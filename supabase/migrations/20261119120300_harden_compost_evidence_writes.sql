-- Harden evidence integrity:
--   * Browser/authenticated clients may read compost evidence but must not
--     insert/update/delete it directly; writes go through the backend.
--   * Pile review/progress fields cannot be changed by the owner directly.

DROP POLICY IF EXISTS "Enable insert temperature readings for authenticated users only" ON public.temperature_readings;
DROP POLICY IF EXISTS "Allow authenticated users to update their own temperature readi" ON public.temperature_readings;
DROP POLICY IF EXISTS "Enable delete of temperature readings for authenticated users b" ON public.temperature_readings;

DROP POLICY IF EXISTS "Allow authenticated INSERT on own moisture_readings" ON public.moisture_readings;
DROP POLICY IF EXISTS "Allow authenticated UPDATE on own moisture_readings" ON public.moisture_readings;
DROP POLICY IF EXISTS "Allow authenticated DELETE on own moisture_readings" ON public.moisture_readings;

DROP POLICY IF EXISTS "Allow insert for pile owners" ON public.pile_turns;
DROP POLICY IF EXISTS "Allow update for pile owners" ON public.pile_turns;
DROP POLICY IF EXISTS "Allow delete for pile owners" ON public.pile_turns;

CREATE OR REPLACE FUNCTION public.prevent_unauthorized_pile_review_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Service-role/backend writes have no end-user auth context.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF
    OLD.review_status IS DISTINCT FROM NEW.review_status OR
    OLD.review_requested_at IS DISTINCT FROM NEW.review_requested_at OR
    OLD.review_completed_at IS DISTINCT FROM NEW.review_completed_at OR
    OLD.reviewed_by IS DISTINCT FROM NEW.reviewed_by OR
    OLD.successional_review_status IS DISTINCT FROM NEW.successional_review_status OR
    OLD.successional_review_requested_at IS DISTINCT FROM NEW.successional_review_requested_at OR
    OLD.successional_review_completed_at IS DISTINCT FROM NEW.successional_review_completed_at OR
    OLD.successional_reviewed_by IS DISTINCT FROM NEW.successional_reviewed_by OR
    OLD.target_successional_stage IS DISTINCT FROM NEW.target_successional_stage OR
    OLD.progress_snapshot IS DISTINCT FROM NEW.progress_snapshot OR
    OLD.thermophilic_turn_count IS DISTINCT FROM NEW.thermophilic_turn_count OR
    OLD.maturation_entry_timestamp IS DISTINCT FROM NEW.maturation_entry_timestamp OR
    OLD.current_stage IS DISTINCT FROM NEW.current_stage OR
    OLD.completed_at IS DISTINCT FROM NEW.completed_at OR
    OLD.ambient_temperature_threshold IS DISTINCT FROM NEW.ambient_temperature_threshold OR
    OLD.ambient_temperature_unit IS DISTINCT FROM NEW.ambient_temperature_unit OR
    OLD.review_snapshot IS DISTINCT FROM NEW.review_snapshot OR
    OLD.successional_review_snapshot IS DISTINCT FROM NEW.successional_review_snapshot
  THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid()
        AND user_role IN ('compliance', 'admin', 'super_admin')
    ) THEN
      RAISE EXCEPTION 'Compliance reviewer role required to change pile certification fields.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_unauthorized_pile_review_changes ON public.piles;
CREATE TRIGGER prevent_unauthorized_pile_review_changes
  BEFORE UPDATE ON public.piles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_unauthorized_pile_review_changes();
