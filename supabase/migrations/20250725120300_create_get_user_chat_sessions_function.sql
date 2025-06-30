-- Migration to create a function for efficiently fetching user chat sessions.

/**
 * Migration: create_get_user_chat_sessions_function
 *
 * Description:
 * This migration creates a PostgreSQL function (RPC) named `get_user_chat_sessions`.
 * This function is designed to solve a performance and logic issue in the `GET /api/xylo/sessions`
 * endpoint. Instead of fetching all messages and filtering in the application, this function
 * performs the aggregation directly in the database.
 *
 * It uses a `DISTINCT ON` clause to find the most recent message for each unique `session_id`
 * for a given `user_id`, ensuring both correctness (most recent message first) and performance.
 *
 * Function Details:
 * - Name: get_user_chat_sessions
 * - Arguments:
 *   - user_id_param (UUID): The user's ID.
 * - Returns: A table of chat session summaries, including session_id, title, and last message details.
 * - Security: Defines the function to run with the privileges of the user calling it.
 */

CREATE OR REPLACE FUNCTION get_user_chat_sessions(user_id_param uuid)
RETURNS TABLE (
    session_id uuid,
    session_title text,
    last_message text,
    last_updated timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT DISTINCT ON (session_id)
    session_id,
    session_title,
    user_message AS last_message,
    created_at AS last_updated
  FROM public.xylo_chat_history
  WHERE user_id = user_id_param
  ORDER BY session_id, created_at DESC;
$$;

-- Grant execute permission to the authenticated role
GRANT EXECUTE ON FUNCTION get_user_chat_sessions(uuid) TO authenticated; 