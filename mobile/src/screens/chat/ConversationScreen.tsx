import React, { useState, useCallback, useEffect } from 'react';
import { GiftedChat, IMessage } from 'react-native-gifted-chat';
import { useGetMessages, useSendMessage } from '../../hooks/useChat';
import { useAuth } from '../../auth/AuthContext';
import { ConversationMessage } from '../../types';
import { ActivityIndicator, View, StyleSheet } from 'react-native';

export function ConversationScreen({ route }: any) {
  const { sessionId } = route.params;
  const { user } = useAuth();
  const { data: initialMessages = [], isLoading } = useGetMessages(sessionId);
  const { mutate: sendMessage } = useSendMessage();
  const [messages, setMessages] = useState<IMessage[]>([]);

  useEffect(() => {
    if (initialMessages) {
      const formattedMessages = initialMessages.map((msg: ConversationMessage) => ({
        _id: msg.id,
        text: msg.content,
        createdAt: new Date(msg.timestamp),
        user: {
          _id: msg.role === 'user' ? user!.id : 'assistant',
          name: msg.role === 'user' ? user!.email : 'DeepSoil AI',
        },
      }));
      setMessages(formattedMessages.reverse());
    }
  }, [initialMessages, user]);

  const onSend = useCallback((newMessages: IMessage[] = []) => {
    const message = newMessages[0];
    sendMessage({
      session_id: sessionId,
      message: message.text,
    });
    setMessages(previousMessages => GiftedChat.append(previousMessages, newMessages));
  }, [sendMessage, sessionId]);

  if (isLoading) {
    return <ActivityIndicator size="large" style={styles.centered} />;
  }

  return (
    <View style={styles.container}>
      <GiftedChat
        messages={messages}
        onSend={onSend}
        user={{
          _id: user!.id,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    centered: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
}); 