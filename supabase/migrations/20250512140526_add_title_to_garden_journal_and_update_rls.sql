-- Migration File: Add title to garden_journal_entries and Update RLS

-- Add title column to garden_journal_entries table
ALTER TABLE public.garden_journal_entries
ADD COLUMN title TEXT;

COMMENT ON COLUMN public.garden_journal_entries.title IS 'Optional title for the garden journal entry.';

-- If you decide titles should be mandatory, you would later run:
-- ALTER TABLE public.garden_journal_entries ALTER COLUMN title SET NOT NULL;
-- (But only after ensuring all existing entries have titles or your code always provides one)

-- Also, let's ensure RLS is enabled and set up for this table if not already comprehensive.
-- This is a generic policy; adjust as per your exact needs if you have more complex roles.
-- Assuming 'user_id' on garden_journal_entries links to auth.users(id)
-- and 'garden_id' links to a 'gardens' table that also has 'user_id'.

-- Enable RLS if not already enabled (idempotent)
ALTER TABLE public.garden_journal_entries ENABLE ROW LEVEL SECURITY;

-- Policy: Users can manage (SELECT, INSERT, UPDATE, DELETE) their own journal entries.
DROP POLICY IF EXISTS "Users can manage their own garden journal entries" ON public.garden_journal_entries;
CREATE POLICY "Users can manage their own garden journal entries"
ON public.garden_journal_entries
FOR ALL
TO authenticated -- Or specific roles
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policy: Users can view journal entries for gardens they own (if direct user_id isn't on garden_journal_entries but on gardens)
-- This is an example if ownership is primarily determined by the parent garden.
-- You might already have this or a similar RLS through the garden_id relationship.
-- If garden_journal_entries has its own user_id directly linked to the creator, the above policy is often sufficient.
-- Consider if you need a SELECT policy based on garden ownership if users other than the entry creator should see entries.
-- For example:
-- DROP POLICY IF EXISTS "Users can view journal entries for gardens they are associated with" ON public.garden_journal_entries;
-- CREATE POLICY "Users can view journal entries for gardens they are associated with"
-- ON public.garden_journal_entries
-- FOR SELECT
-- TO authenticated
-- USING (
--   EXISTS (
--     SELECT 1
--     FROM public.gardens g
--     WHERE g.id = garden_journal_entries.garden_id AND g.user_id = auth.uid()
--   )
-- );

-- End of migration script 