/**
 * ChatInput — the message input bar with send button.
 */

import React, { useState, useRef } from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography } from '@/theme';

interface ChatInputProps {
  onSend: (text: string) => void;
  isStreaming?: boolean;
  onStop?: () => void;
}

export function ChatInput({ onSend, isStreaming, onStop }: ChatInputProps) {
  const [text, setText] = useState('');
  const inputRef = useRef<TextInput>(null);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (isStreaming) {
      onStop?.();
      return;
    }

    onSend(trimmed);
    setText('');
  };

  return (
    <View style={styles.container}>
      <View style={styles.inputRow}>
        <TextInput
          ref={inputRef}
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder={isStreaming ? 'Streaming response...' : 'Ask Xylo anything...'}
          placeholderTextColor={colors.textMuted}
          multiline
          maxLength={2000}
          returnKeyType="default"
          onSubmitEditing={handleSend}
          blurOnSubmit={false}
        />
        <TouchableOpacity
          style={[
            styles.sendButton,
            isStreaming ? styles.stopButton : null,
            !text.trim() && !isStreaming ? styles.sendDisabled : null,
          ]}
          onPress={handleSend}
          disabled={!text.trim() && !isStreaming}
        >
          <Text style={styles.sendIcon}>
            {isStreaming ? '⏹' : '➤'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    ...typography.bodySmall,
    backgroundColor: colors.surfaceVariant,
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    maxHeight: 100,
    color: colors.text,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopButton: {
    backgroundColor: colors.error,
  },
  sendDisabled: {
    opacity: 0.5,
  },
  sendIcon: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
});
