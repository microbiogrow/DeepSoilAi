import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../constants/api';
import { ApiResponse, ConversationMessage, ConversationSession } from '../../types';

export type SendMessagePayload = {
  message: string;
  session_id?: string;
  image_url?: string;
  context_pile_id?: string;
  context_garden_id?: string;
  llm_provider?: string;
};

// Default fallback model when primary model fails
export const DEFAULT_MODEL = 'openai_gpt-4o-mini';
export const FALLBACK_MODEL = 'openai_gpt-3.5-turbo';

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
   * Sends a new message to the AI chat with automatic fallback.
   * If the primary model fails, retries with a fallback model.
   */
  async sendMessage(payload: SendMessagePayload): Promise<ApiResponse<SendMessageResponse>> {
    // Use default model if none specified
    const payloadWithModel = {
      ...payload,
      llm_provider: payload.llm_provider || DEFAULT_MODEL,
    };
    
    const response = await apiClient.post<SendMessageResponse>(
      API_ENDPOINTS.AI_CHAT.SEND_MESSAGE, 
      payloadWithModel
    );
    
    // If primary model fails, try fallback (only for server errors, not auth issues)
    if (!response.success && response.error?.code !== 'HTTP_401' && response.error?.code !== 'HTTP_403') {
      console.log('[ChatService] Primary model failed, attempting fallback...');
      const fallbackPayload = {
        ...payload,
        llm_provider: FALLBACK_MODEL,
      };
      const fallbackResponse = await apiClient.post<SendMessageResponse>(
        API_ENDPOINTS.AI_CHAT.SEND_MESSAGE, 
        fallbackPayload
      );
      
      if (fallbackResponse.success) {
        console.log('[ChatService] Fallback model succeeded');
        return fallbackResponse;
      }
    }
    
    return response;
  }

  /**
   * Sends a message with a specific model, no fallback.
   */
  async sendMessageWithModel(
    payload: SendMessagePayload, 
    model: string
  ): Promise<ApiResponse<SendMessageResponse>> {
    return apiClient.post(API_ENDPOINTS.AI_CHAT.SEND_MESSAGE, {
      ...payload,
      llm_provider: model,
    });
  }
}

export const chatService = new ChatService(); 