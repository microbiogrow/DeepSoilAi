/**
 * Xylo AI — conversation list + quick "new chat" entry.
 */

import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { colors, spacing, typography } from '@/theme';
import { useConversations, useRenameConversation } from '@/hooks/useXylo';

export default function XyloConversationsScreen() {
  const router = useRouter();
  const { data, isLoading, isFetching, isError, error, refetch } = useConversations();
  const renameConv = useRenameConversation();

  const onRefresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const handleNewChat = () => {
    router.push('/(tabs)/xylo/chat?sessionId=new');
  };

  const handleRename = (id: string, currentTitle: string) => {
    Alert.prompt
      ? Alert.prompt('Rename', 'Enter a new title:', (text) => {
          if (text?.trim()) renameConv.mutate({ id, title: text.trim() });
        }, 'plain-text', currentTitle)
      : Alert.alert('Rename', 'Editing coming soon');
  };

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Failed to load</Text>
        <Text style={styles.errorBody}>{error instanceof Error ? error.message : 'Unknown error'}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const conversations = data?.sessions ?? [];

  return (
    <View style={styles.container}>
      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={isFetching} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push(`/(tabs)/xylo/chat?sessionId=${item.id}`)}
            onLongPress={() => handleRename(item.id, item.session_title)}
            activeOpacity={0.7}
          >
            <View style={styles.cardContent}>
              <Text style={styles.title} numberOfLines={1}>{item.session_title}</Text>
              {item.last_message ? (
                <Text style={styles.preview} numberOfLines={2}>{item.last_message}</Text>
              ) : null}
              <View style={styles.metaRow}>
                {item.message_count != null && (
                  <Text style={styles.meta}>{item.message_count} messages</Text>
                )}
                {item.last_message_at && (
                  <Text style={styles.meta}>
                    {new Date(item.last_message_at).toLocaleDateString()}
                  </Text>
                )}
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No Conversations Yet</Text>
            <Text style={styles.emptyBody}>Start a new chat with Xylo, your AI soil & compost assistant.</Text>
          </View>
        }
      />

      <TouchableOpacity style={styles.fab} onPress={handleNewChat}>
        <Text style={styles.fabIcon}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, gap: spacing.md, paddingBottom: 80 },
  centered: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: colors.background, padding: spacing.lg,
  },
  errorTitle: { ...typography.h3, color: colors.error },
  errorBody: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' },
  retryButton: { marginTop: spacing.md, backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: 8 },
  retryText: { ...typography.body, color: colors.white, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface, borderRadius: 12, padding: spacing.md,
    borderWidth: 1, borderColor: colors.border,
  },
  cardContent: { gap: spacing.xs },
  title: { ...typography.body, color: colors.text, fontWeight: '600' },
  preview: { ...typography.bodySmall, color: colors.textSecondary },
  metaRow: { flexDirection: 'row', gap: spacing.sm },
  meta: { ...typography.caption, color: colors.textMuted },
  empty: { alignItems: 'center', paddingVertical: spacing.xxl },
  emptyTitle: { ...typography.h3, color: colors.textSecondary },
  emptyBody: { ...typography.bodySmall, color: colors.textMuted, marginTop: spacing.xs, textAlign: 'center', paddingHorizontal: spacing.lg },
  fab: {
    position: 'absolute', bottom: spacing.lg, right: spacing.lg,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.primary,
    justifyContent: 'center', alignItems: 'center',
    elevation: 4,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  fabIcon: {
    color: colors.white,
    fontSize: 28,
    fontWeight: '300',
    lineHeight: 30,
  },
});
