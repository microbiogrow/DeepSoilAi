/**
 * Xylo chat types — for conversation list and messages.
 */

export interface XyloConversation {
  id: string;
  session_title: string;
  created_at: string;
  updated_at: string;
  last_message?: string | null;
  last_message_at?: string | null;
  message_count?: number;
}

export interface XyloMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  tool_calls?: unknown;
  token_usage?: number | null;
}

export interface SendMessagePayload {
  message: string;
  session_id?: string;
  llm_provider?: string;
  webSearchEnabled?: boolean;
}

export interface SendMessageResponse {
  session_id: string;
  message: XyloMessage;
  reply: XyloMessage;
}
