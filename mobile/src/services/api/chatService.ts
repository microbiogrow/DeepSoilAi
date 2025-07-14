import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../constants/api';
import { ApiResponse, ConversationMessage, ConversationSession } from '../../types';

export type SendMessagePayload = {
  message: string;
  session_id?: string;
  image_url?: string;
  context_pile_id?: string;
  context_garden_id?: string;
};

export type SendMessageResponse = {
  response: string;
  session_id: string;
  tokens_used: number;
  ai_provider: string;
  context_sources?: string[];
};

class ChatService {
  /**
   * Fetches the list of conversation sessions for the user.
   */
  async getSessions(): Promise<ApiResponse<ConversationSession[]>> {
    return apiClient.get(API_ENDPOINTS.AI_CHAT.SESSIONS);
  }

  /**
   * Creates a new conversation session.
   */
  async createSession(title?: string): Promise<ApiResponse<ConversationSession>> {
    return apiClient.post(API_ENDPOINTS.AI_CHAT.NEW_SESSION, { title });
  }

  /**
   * Fetches the messages for a specific conversation session.
   */
  async getMessages(sessionId: string): Promise<ApiResponse<ConversationMessage[]>> {
    return apiClient.get(API_ENDPOINTS.AI_CHAT.MESSAGES(sessionId));
  }

  /**
   * Sends a new message to the AI chat.
   */
  async sendMessage(payload: SendMessagePayload): Promise<ApiResponse<SendMessageResponse>> {
    return apiClient.post(API_ENDPOINTS.AI_CHAT.SEND_MESSAGE, payload);
  }
}

export const chatService = new ChatService(); 