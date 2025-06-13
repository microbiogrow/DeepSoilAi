-- Migration to make the 'variety' column in the 'plantings' table nullable.
-- This allows records to be inserted or updated without specifying a variety.

ALTER TABLE plantings
ALTER COLUMN variety DROP NOT NULL; 