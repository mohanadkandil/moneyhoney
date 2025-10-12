import React, { useRef, useEffect } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { MessageBubble } from './message-bubble';
import { TypingIndicator } from './typing-indicator';
import { EmptyState } from './empty-state';
import { Message } from '@/app/(tabs)/chat';

interface MessageListProps {
  messages: Message[];
  isLoading?: boolean;
  onSuggestionPress: (suggestion: string) => void;
}

export function MessageList({ messages, isLoading, onSuggestionPress }: MessageListProps) {
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (messages.length > 0) {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages, isLoading]);

  // Show empty state if no messages and not loading
  if (messages.length === 0 && !isLoading) {
    return (
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.emptyContentContainer}
      >
        <EmptyState onSuggestionPress={onSuggestionPress} />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      ref={scrollViewRef}
      style={styles.container}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.contentContainer}
    >
      {messages.map((message, index) => (
        <MessageBubble
          key={message.id}
          message={message}
          isFirst={index === 0 || messages[index - 1].isUser !== message.isUser}
          isLast={index === messages.length - 1 || messages[index + 1]?.isUser !== message.isUser}
        />
      ))}
      {isLoading && <TypingIndicator />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'transparent',
  },
  contentContainer: {
    paddingBottom: 20,
  },
  emptyContentContainer: {
    flexGrow: 1,
    paddingHorizontal: 0,
    paddingVertical: 0,
    backgroundColor: 'transparent',
  },
});