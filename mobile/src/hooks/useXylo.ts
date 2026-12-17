/**
 * React Query hooks and streaming state for Xylo chat.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { xyloApi, queryKeys } from '@/lib/api';
import type { XyloConversation, XyloMessage, SendMessagePayload } from '@/types/xylo';

// ── Conversations ────────────────────────────────────────────────────────────

export function useConversations() {
  return useQuery({
    queryKey: [...queryKeys.xylo.conversations()],
    queryFn: () => xyloApi.fetchConversations(),
    staleTime: 1000 * 60,
  });
}

export function useMessages(sessionId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.xylo.messages(sessionId!),
    queryFn: () => xyloApi.fetchMessages(sessionId!),
    enabled: !!sessionId,
    staleTime: 1000 * 30,
  });
}

// ── Chat State (streaming-aware) ─────────────────────────────────────────────

export function useChat(sessionId: string | undefined) {
  const queryClient = useQueryClient();
  const [activeSessionId, setActiveSessionId] = useState(sessionId);
  const sessionIdRef = useRef(sessionId);
  const { data: messages, isLoading: messagesLoading } = useMessages(activeSessionId);

  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const abortRef = useRef<(() => void) | null>(null);

  // Invalidate conversations when messages change
  const refreshConversations = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: [...queryKeys.xylo.conversations()] });
  }, [queryClient]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.();
    };
  }, []);

  const send = useCallback(
    (text: string, options?: { webSearchEnabled?: boolean }) => {
      if (!text.trim()) return;

      // Abort any existing stream
      abortRef.current?.();
      setStreamingText('');
      setStreamError(null);
      setIsStreaming(true);

      let fullReply = '';

      const payload: SendMessagePayload = {
        message: text.trim(),
        session_id: sessionIdRef.current,
        webSearchEnabled: options?.webSearchEnabled,
      };

      const { abort } = xyloApi.sendMessageStream(payload, {
        onSession: (info) => {
          sessionIdRef.current = info.sessionId;
          setActiveSessionId(info.sessionId);
        },
        onToken: (delta) => {
          fullReply += delta;
          setStreamingText(fullReply);
        },
        onError: (msg) => {
          setStreamError(msg);
          setIsStreaming(false);
        },
        onDone: () => {
          setIsStreaming(false);
          const currentSession = sessionIdRef.current;
          if (currentSession) {
            queryClient.invalidateQueries({ queryKey: queryKeys.xylo.messages(currentSession) });
          }
          refreshConversations();
        },
      });

      abortRef.current = abort;
    },
    [queryClient, refreshConversations],
  );

  const stopStreaming = useCallback(() => {
    abortRef.current?.();
    setIsStreaming(false);
  }, []);

  const mergedMessages = [...(messages || [])];
  if (isStreaming && streamingText) {
    mergedMessages.push({
      id: 'streaming',
      session_id: sessionId || '',
      role: 'assistant',
      content: streamingText,
      created_at: new Date().toISOString(),
    });
  }

  return {
    messages: mergedMessages,
    isLoading: messagesLoading,
    isStreaming,
    streamError,
    send,
    stopStreaming,
  };
}

// ── Rename conversation ──────────────────────────────────────────────────────

export function useRenameConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      xyloApi.renameConversation(id, title),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeys.xylo.conversations()] });
    },
  });
}
