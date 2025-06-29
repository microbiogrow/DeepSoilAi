-- Add knowledge_points to profiles table for Xylo Evolution System

/**
 * Migration: add_knowledge_points_to_profiles
 *
 * Description:
 * This migration adds a 'knowledge_points' column to the 'profiles' table.
 * This column is essential for the Xylo Evolution System, a gamification
 * feature that rewards users for adding data to their Knowledge Base.
 *
 * Column Details:
 * - knowledge_points: An integer representing the total points a user has accumulated.
 *   - Defaults to 0 for all existing and new users.
 *   - Cannot be null.
 *   - A check constraint ensures the value is always non-negative.
 */

ALTER TABLE public.profiles
ADD COLUMN knowledge_points INTEGER NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.profiles.knowledge_points IS 'Stores the total accumulated knowledge points for the Xylo Evolution System.';

-- Add a check constraint to ensure knowledge_points are not negative.
ALTER TABLE public.profiles
ADD CONSTRAINT non_negative_knowledge_points CHECK (knowledge_points >= 0); 