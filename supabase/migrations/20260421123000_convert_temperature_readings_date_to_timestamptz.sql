ALTER TABLE public.temperature_readings
ALTER COLUMN date TYPE TIMESTAMPTZ
USING (
  CASE
    WHEN date IS NULL THEN NULL
    WHEN created_at IS NOT NULL AND created_at::date = date THEN created_at
    ELSE ((date::timestamp + INTERVAL '12 hours') AT TIME ZONE 'utc')
  END
);

COMMENT ON COLUMN public.temperature_readings.date IS 'Timestamp when the temperature reading was taken. Legacy date-only rows were backfilled during migration.';