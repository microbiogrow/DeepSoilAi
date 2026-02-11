import React, { useState, useEffect, useCallback } from 'react';
import { Chat, MessageType } from 'react-native-chat-ui';
import { useGetMessages, useSendMessage } from '../../hooks/useChat';
import { useAuth } from '../../auth/AuthContext';
import { ConversationMessage } from '../../types';
import { ActivityIndicator, View, StyleSheet, Platform, KeyboardAvoidingView, Text } from 'react-native';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

export function ConversationScreen({ route }: any) {
  const { sessionId } = route.params;
  const { user } = useAuth();
  const { data: initialMessages = [], isLoading, refetch } = useGetMessages(sessionId);
  const { mutate: sendMessage, isPending: isSending, error: sendError } = useSendMessage();
  const [messages, setMessages] = useState<MessageType.Any[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialMessages) {
      const formattedMessages: MessageType.Any[] = initialMessages.map((msg: ConversationMessage) => {
        const messageUser = {
          id: msg.role === 'user' ? user!.id : 'assistant',
          name: msg.role === 'user' ? user!.email : 'DeepSoil AI',
        };

        return {
          author: messageUser,
          createdAt: new Date(msg.timestamp).getTime(),
          id: msg.id,
          text: msg.content,
          type: 'text',
        } as MessageType.Text;
      });
      setMessages(formattedMessages.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)));
    }
  }, [initialMessages, user]);

  const onSendPress = useCallback((message: MessageType.PartialText) => {
    setErrorMessage(null);
    
    const textMessage: MessageType.Text = {
      author: { id: user!.id, name: user!.email! },
      createdAt: Date.now(),
      id: uuidv4(),
      text: message.text,
      type: 'text',
    };

    // Optimistically add user message
    setMessages(prev => [textMessage, ...prev]);

    sendMessage(
      {
        session_id: sessionId,
        message: message.text,
      },
      {
        onSuccess: (response) => {
          if (response.success && response.data) {
            // Add AI response to messages
            const aiMessage: MessageType.Text = {
              author: { id: 'assistant', name: 'DeepSoil AI' },
              createdAt: Date.now(),
              id: uuidv4(),
              text: response.data.response,
              type: 'text',
            };
            setMessages(prev => [aiMessage, ...prev]);
          } else {
            setErrorMessage(response.error?.message || 'Failed to get AI response');
          }
        },
        onError: (error) => {
          setErrorMessage(error.message || 'Failed to send message. Please try again.');
        },
      }
    );
  }, [sendMessage, sessionId, user]);

  if (isLoading) {
    return <ActivityIndicator size="large" style={styles.centered} />;
  }
  
  const chatComponent = (
    <>
      {errorMessage && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      )}
      <Chat
        messages={messages}
        onSendPress={onSendPress}
        user={{ id: user!.id }}
        showUserAvatars={true}
        showUserNames={true}
        sendButtonVisibilityMode={isSending ? 'hidden' : 'editing'}
        theme={{
          colors: {
            background: '#f7f7f7',
            primary: '#6a1b9a',
            secondary: '#f2f2f2',
            text: '#000',
            },
        }}
      />
    </>
  );

  if (Platform.OS === 'android') {
    return <View style={styles.container}>{chatComponent}</View>;
  }

  return (
      <KeyboardAvoidingView 
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        {chatComponent}
      </KeyboardAvoidingView>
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
    errorBanner: {
        backgroundColor: '#ffebee',
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#ef5350',
    },
    errorText: {
        color: '#c62828',
        textAlign: 'center',
        fontSize: 14,
    },
}); 