/**
 * Xylo chat screen — streaming conversation with AI.
 */

import {
  View, FlatList, StyleSheet, KeyboardAvoidingView,
  Platform, ActivityIndicator, Text,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useCallback } from 'react';
import { colors, spacing, typography } from '@/theme';
import { useChat } from '@/hooks/useXylo';
import { ChatBubble, ChatInput } from '@/components';

export default function ChatScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const effectiveSessionId = sessionId === 'new' ? undefined : sessionId;

  const { messages, isLoading, isStreaming, streamError, send, stopStreaming } =
    useChat(effectiveSessionId);

  const flatListRef = useRef<FlatList>(null);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, []);

  if (isLoading && !isStreaming && messages.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id || item.created_at}
        contentContainerStyle={styles.messageList}
        onContentSizeChange={scrollToBottom}
        onLayout={scrollToBottom}
        renderItem={({ item }) => (
          <ChatBubble
            message={item}
            isStreaming={isStreaming && item.id === 'streaming'}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🤖</Text>
            <Text style={styles.emptyTitle}>Xylo AI</Text>
            <Text style={styles.emptyBody}>
              Your AI soil & composting assistant. Ask me about compost stages, garden planning, soil health, or anything farm-related!
            </Text>
          </View>
        }
      />

      {streamError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{streamError}</Text>
        </View>
      )}

      <ChatInput
        onSend={send}
        isStreaming={isStreaming}
        onStop={stopStreaming}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: colors.background,
  },
  messageList: {
    padding: spacing.md,
    gap: spacing.xs,
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { ...typography.h2, color: colors.text },
  emptyBody: {
    ...typography.bodySmall, color: colors.textSecondary,
    textAlign: 'center', lineHeight: 20,
  },
  errorBanner: {
    backgroundColor: colors.error + '20',
    padding: spacing.sm,
    marginHorizontal: spacing.md,
    borderRadius: 8,
  },
  errorText: { ...typography.caption, color: colors.error },
});
