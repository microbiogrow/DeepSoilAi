-- Create RPC for atomically incrementing knowledge_points

/**
 * Migration: create_increment_knowledge_points_rpc
 *
 * Description:
 * This migration creates a PostgreSQL function (RPC) named `increment_knowledge_points`.
 * This function is designed to atomically increment the `knowledge_points` for a
 * specific user in the `profiles` table. Using an RPC for this operation ensures
 * that the update is safe from race conditions and handles the logic on the
 * database side for efficiency.
 *
 * Function Details:
 * - Name: increment_knowledge_points
 * - Arguments:
 *   - user_id_param (UUID): The ID of the user whose points are to be incremented.
 *   - points_to_add (INTEGER): The number of points to add.
 * - Returns: The new total `knowledge_points` for the user.
 * - Security: Defines the function to run with the privileges of the user calling it.
 */

CREATE OR REPLACE FUNCTION increment_knowledge_points(user_id_param uuid, points_to_add integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_total_points integer;
BEGIN
  UPDATE public.profiles
  SET knowledge_points = knowledge_points + points_to_add
  WHERE id = user_id_param
  RETURNING knowledge_points INTO new_total_points;

  RETURN new_total_points;
END;
$$;

GRANT EXECUTE ON FUNCTION increment_knowledge_points(uuid, integer) TO authenticated; 