-- Add a column to track the turn number for each pile turn.
-- This helps in understanding the sequence of turning operations for a specific compost pile.
ALTER TABLE public.pile_turns
ADD COLUMN pile_turn_number INTEGER; -- Stores the sequential number of the turn for a given pile. 