import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { IconSymbol } from '@/components/ui/icon-symbol';

const colors = {
  primary: '#a855f7', // purple-500
  white: '#ffffff',
  gray50: '#faf8ff', // purple-50 (background)
  gray100: '#efe1ff', // purple-100
  gray200: '#e9d5ff', // purple-200
  gray300: '#d8b4fe', // purple-300
  dark: '#2f025a', // purple-950
  muted: '#8c52bd', // sidebar-text-muted
  expense: '#ef4444',
  budget: '#a855f7', // purple-500
  investment: '#10b981',
};

interface MessageInputProps {
  onSendMessage: (text: string) => void;
  isLoading?: boolean;
  hasMessages?: boolean;
}

export function MessageInput({ onSendMessage, isLoading, hasMessages }: MessageInputProps) {
  const [message, setMessage] = useState('');

  const handleSend = () => {
    if (message.trim()) {
      onSendMessage(message.trim());
      setMessage('');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.inputContainer}>
        <View style={styles.textInputWrapper}>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Ask me anything about your finances..."
            placeholderTextColor={colors.muted}
            multiline
            style={styles.textInput}
          />

          <TouchableOpacity
            onPress={handleSend}
            style={[
              styles.sendButton,
              {
                opacity: message.trim() && !isLoading ? 1 : 0.3
              }
            ]}
            disabled={!message.trim() || isLoading}
          >
            {isLoading ? (
              <IconSymbol name="arrow.clockwise" size={16} color={colors.primary} />
            ) : (
              <IconSymbol name="arrow.up.circle.fill" size={28} color={colors.primary} />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingBottom: 24,
  },
  inputContainer: {
    alignItems: 'flex-end',
  },
  textInputWrapper: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    paddingRight: 50,
    minHeight: 48,
    maxHeight: 120,
    borderWidth: 1.5,
    borderColor: colors.gray200,
    position: 'relative',
    shadowColor: colors.primary,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  textInput: {
    color: colors.dark,
    fontSize: 16,
    lineHeight: 22,
    maxHeight: 100,
    fontWeight: '400',
  },
  sendButton: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});