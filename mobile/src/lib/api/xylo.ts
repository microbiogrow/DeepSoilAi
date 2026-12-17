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
  const raw = Array.isArray(data)
    ? data
    : (payload.sessions as Array<Record<string, unknown>> | undefined) ?? [];

  const sessions = raw.map((row) => ({
    id: String(row.session_id ?? row.id ?? ''),
    session_title: String(row.session_title ?? 'Untitled'),
    created_at: String(row.created_at ?? row.last_updated ?? ''),
    updated_at: String(row.updated_at ?? row.last_updated ?? ''),
    last_message: (row.last_message ?? null) as string | null,
    last_message_at: (row.last_updated ?? row.last_message_at ?? null) as string | null,
    message_count: row.message_count != null ? Number(row.message_count) : undefined,
  }));

  return {
    sessions,
    hasMore: payload.has_more === true,
  };
}

export async function fetchMessages(sessionId: string): Promise<XyloMessage[]> {
  const data = await apiGet<unknown>(`xylo/history?session_id=${encodeURIComponent(sessionId)}`);
  const payload = data as Record<string, unknown>;
  const rows = Array.isArray(data)
    ? data
    : (payload.messages as Array<Record<string, unknown>> | undefined) ?? [];

  return rows.flatMap((row) => {
    const session = String(row.session_id ?? sessionId);
    const createdAt = String(row.created_at ?? '');
    const id = String(row.id ?? '');

    if (typeof row.role === 'string' && typeof row.content === 'string') {
      return [{
        id,
        session_id: session,
        role: row.role as 'user' | 'assistant',
        content: row.content,
        created_at: createdAt,
      }];
    }

    const messages: XyloMessage[] = [];
    if (typeof row.user_message === 'string' && row.user_message.trim()) {
      messages.push({
        id: `${id}-user`,
        session_id: session,
        role: 'user',
        content: row.user_message,
        created_at: createdAt,
      });
    }
    if (typeof row.xylo_response === 'string' && row.xylo_response.trim()) {
      messages.push({
        id: `${id}-assistant`,
        session_id: session,
        role: 'assistant',
        content: row.xylo_response,
        created_at: createdAt,
      });
    }
    return messages;
  });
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
    let doneCalled = false;
    const finish = () => {
      if (doneCalled) return;
      doneCalled = true;
      handlers.onDone?.();
    };

    try {
      const url = constructApiUrl('xylo/stream');
      const token = (await supabase.auth.getSession()).data.session?.access_token;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Source-System': 'mobile',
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
        finish();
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
                finish();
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

      finish();
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        finish();
        return;
      }
      handlers.onError?.((err as Error).message || 'Stream interrupted');
      finish();
    }
  })();

  return { abort: () => controller.abort() };
}
