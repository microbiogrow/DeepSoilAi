-- Migration: Add new columns for Garden Bed Info Edit feature
-- Timestamp: 2025-05-10 13:00:00
--
-- WHY: This migration supports the Garden Bed Info Edit feature by allowing users to store more detailed information about each garden bed.
-- WHAT: Adds the following nullable columns to the garden_beds table:
--   - length (numeric): The length of the garden bed
--   - width (numeric): The width of the garden bed
--   - depth (numeric): The depth of the garden bed
--   - unit (text): The unit of measurement (e.g., cm, in, ft)
--   - soil_type (text): The type of soil in the bed
--   - notes (text): Any additional notes about the bed
-- HOW: Uses ALTER TABLE to add each column as nullable, ensuring backward compatibility and minimal disruption to existing data.

ALTER TABLE garden_beds
  ADD COLUMN length numeric,
  ADD COLUMN width numeric,
  ADD COLUMN depth numeric,
  ADD COLUMN unit text,
  ADD COLUMN soil_type text,
  ADD COLUMN notes text; 