import { useQuery, useMutation } from '@tanstack/react-query';
import { chatService, SendMessagePayload, DEFAULT_MODEL, FALLBACK_MODEL } from '../services/api/chatService';
import { queryKeys, invalidateQueries } from '../api/client';

export { DEFAULT_MODEL, FALLBACK_MODEL };

export const useGetSessions = () => {
  return useQuery({
    queryKey: queryKeys.conversations.list(),
    queryFn: async () => {
      const response = await chatService.getSessions();
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch sessions');
      }
      return response.data;
    },
  });
};

export const useCreateSession = () => {
  return useMutation({
    mutationFn: (title?: string) => chatService.createSession(title),
    onSuccess: () => {
      invalidateQueries.conversations();
    },
  });
};

export const useGetMessages = (sessionId: string) => {
  return useQuery({
    queryKey: queryKeys.conversations.messages(sessionId),
    queryFn: async () => {
      const response = await chatService.getMessages(sessionId);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch messages');
      }
      return response.data;
    },
    enabled: !!sessionId,
  });
};

export const useSendMessage = () => {
  return useMutation({
    mutationFn: (payload: SendMessagePayload) => chatService.sendMessage(payload),
    onSuccess: (data) => {
      if (data.success && data.data) {
        invalidateQueries.conversations(data.data.session_id);
      } else {
        invalidateQueries.conversations();
      }
    },
    onError: (error) => {
      console.error('[useChat] Send message error:', error);
    },
  });
};

/**
 * Hook to send a message with a specific model (no fallback).
 */
export const useSendMessageWithModel = () => {
  return useMutation({
    mutationFn: ({ payload, model }: { payload: SendMessagePayload; model: string }) => 
      chatService.sendMessageWithModel(payload, model),
    onSuccess: (data) => {
      if (data.success && data.data) {
        invalidateQueries.conversations(data.data.session_id);
      }
    },
  });
}; 