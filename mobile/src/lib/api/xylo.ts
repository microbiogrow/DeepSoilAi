/**
 * Xylo API client — send messages, list conversations, stream responses.
 * Mirrors DSAI_frontend/src/lib/api/xyloApi.ts pattern but adapted for React Native.
 */

import { apiGet, apiPost, constructApiUrl } from './client';
import type {
  XyloConversation, XyloMessage,
  SendMessagePayload, SendMessageResponse,
} from '@/types/xylo';
import { supabase } from '../supabase/client';

// ── Conversations ────────────────────────────────────────────────────────────

export async function fetchConversations(page = 1, pageSize = 20): Promise<{
  sessions: XyloConversation[];
  hasMore: boolean;
}> {
  const data = await apiGet<unknown>(`xylo/sessions?page=${page}&page_size=${pageSize}`);
  const payload = data as Record<string, unknown>;
  return {
    sessions: (payload.sessions as XyloConversation[]) || [],
    hasMore: (payload.has_more as boolean) || false,
  };
}

export async function fetchMessages(sessionId: string): Promise<XyloMessage[]> {
  const data = await apiGet<unknown>(`xylo/history?session_id=${encodeURIComponent(sessionId)}`);
  const payload = data as Record<string, unknown>;
  const messages = (payload.messages || payload) as XyloMessage[];
  if (!Array.isArray(messages)) throw new Error('Invalid response: expected messages array');
  return messages;
}

export async function renameConversation(sessionId: string, title: string): Promise<void> {
  await apiPost(`xylo/sessions/${encodeURIComponent(sessionId)}/rename`, {
    session_title: title,
  });
}

// ── Send Message (non-streaming) ─────────────────────────────────────────────

export async function sendMessage(payload: SendMessagePayload): Promise<SendMessageResponse> {
  return apiPost<SendMessageResponse>('xylo', payload);
}

// ── Streaming via SSE ────────────────────────────────────────────────────────

export interface StreamHandlers {
  onSession?: (info: { sessionId: string; provider?: string; model?: string }) => void;
  onToken: (text: string) => void;
  onError?: (message: string) => void;
  onDone?: () => void;
}

export function sendMessageStream(
  payload: SendMessagePayload,
  handlers: StreamHandlers,
): { abort: () => void } {
  const controller = new AbortController();

  (async () => {
    try {
      const url = constructApiUrl('xylo/stream');
      const token = (await supabase.auth.getSession()).data.session?.access_token;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: payload.message,
          session_id: payload.session_id,
          llm_provider: payload.llm_provider,
          webSearchEnabled: payload.webSearchEnabled,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        handlers.onError?.(`Stream request failed: ${response.status}`);
        handlers.onDone?.();
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      const processLine = (line: string) => {
        if (line.startsWith('event: ')) {
          buffer = line.slice(7).trim();
        } else if (line.startsWith('data: ')) {
          const data = line.slice(6);
          const eventType = buffer || 'message';
          buffer = '';

          try {
            const parsed = JSON.parse(data);
            switch (eventType) {
              case 'token':
                if (parsed?.text) handlers.onToken(parsed.text);
                break;
              case 'session':
                handlers.onSession?.(parsed);
                break;
              case 'error':
                handlers.onError?.(parsed?.message || 'Unknown error');
                break;
              case 'done':
                handlers.onDone?.();
                break;
            }
          } catch {
            // Ignore unparseable tokens
          }
        }
      };

      let chunk = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;

        chunk += decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');
        // Keep the last partial line
        chunk = lines.pop() || '';

        for (const line of lines) {
          processLine(line);
        }
      }

      // Process remaining
      if (chunk) processLine(chunk);

      handlers.onDone?.();
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        handlers.onDone?.();
        return;
      }
      handlers.onError?.((err as Error).message || 'Stream interrupted');
      handlers.onDone?.();
    }
  })();

  return { abort: () => controller.abort() };
}
