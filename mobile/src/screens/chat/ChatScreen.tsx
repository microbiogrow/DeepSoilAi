import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useGetSessions, useCreateSession } from '../../hooks/useChat';
import { ConversationSession } from '../../types';
import { Card } from '../../components/common/Card';
import Button from '../../components/common/Button';
import { theme } from '../../theme';

export function ChatScreen({ navigation }: any) {
  const { data: sessions = [], isLoading, isError, error } = useGetSessions();
  const { mutate: createSession } = useCreateSession();

  const handleCreateSession = () => {
    createSession(undefined, {
      onSuccess: (response) => {
        if (response.success && response.data) {
          navigation.navigate('Conversation', { sessionId: response.data.id });
        }
      },
    });
  };

  const renderSession = ({ item }: { item: ConversationSession }) => (
    <TouchableOpacity onPress={() => navigation.navigate('Conversation', { sessionId: item.id })}>
      <Card style={styles.sessionCard}>
        <Text style={styles.sessionTitle}>{item.title || 'New Conversation'}</Text>
        <Text style={styles.sessionDate}>Last message: {new Date(item.last_message_at || item.created_at).toLocaleString()}</Text>
      </Card>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Button title="New Conversation" onPress={handleCreateSession} />
      {isLoading ? (
        <ActivityIndicator size="large" style={styles.centered} />
      ) : isError ? (
        <Text style={styles.errorText}>Error: {error?.message}</Text>
      ) : (
        <FlatList
          data={sessions}
          renderItem={renderSession}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: theme.spacing.m,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingVertical: theme.spacing.m,
  },
  sessionCard: {
    padding: theme.spacing.l,
    marginBottom: theme.spacing.m,
  },
  sessionTitle: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: 'bold',
  },
  sessionDate: {
    fontSize: theme.typography.fontSizes.s,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.s,
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    marginTop: theme.spacing.l,
  },
}); 