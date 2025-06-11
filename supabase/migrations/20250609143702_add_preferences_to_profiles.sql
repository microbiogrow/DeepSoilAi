-- migration_add_preferences_to_profiles.sql
-- Adds a JSONB column to the profiles table to store user preferences.

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS preferences JSONB;

COMMENT ON COLUMN public.profiles.preferences IS 'Stores user-specific preferences, such as selected LLM provider, in a JSONB format.'; 