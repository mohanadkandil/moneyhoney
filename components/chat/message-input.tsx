import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { IconSymbol } from '@/components/ui/icon-symbol';

const colors = {
  primary: '#1E40AF',
  white: '#FFFFFF',
  gray50: '#F9FAFB',
  gray200: '#E5E7EB',
  gray300: '#D1D5DB',
  dark: '#0F172A',
  muted: '#64748B',
  expense: '#EF4444',
  budget: '#8B5CF6',
  investment: '#10B981',
};

interface MessageInputProps {
  onSendMessage: (text: string) => void;
  isLoading?: boolean;
}

export function MessageInput({ onSendMessage, isLoading }: MessageInputProps) {
  const [message, setMessage] = useState('');

  const handleSend = () => {
    if (message.trim()) {
      onSendMessage(message.trim());
      setMessage('');
    }
  };

  const quickActions = [
    { icon: 'minus.circle', label: 'Add Expense', color: colors.expense, prompt: 'Help me track a new expense' },
    { icon: 'chart.pie', label: 'Budget', color: colors.budget, prompt: 'Help me create a monthly budget' },
    { icon: 'chart.line.uptrend.xyaxis', label: 'Invest', color: colors.investment, prompt: 'Give me investment advice for my goals' },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.quickActionsContainer}>
        {quickActions.map((action, index) => (
          <TouchableOpacity
            key={index}
            style={styles.quickActionButton}
            onPress={() => setMessage(action.prompt)}
          >
            <IconSymbol name={action.icon as any} size={16} color={action.color} />
            <Text style={styles.quickActionText}>{action.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.inputContainer}>
        <View style={styles.textInputWrapper}>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Ask about your finances..."
            placeholderTextColor={colors.muted}
            multiline
            style={styles.textInput}
          />
        </View>

        <TouchableOpacity
          onPress={handleSend}
          style={[
            styles.sendButton,
            {
              backgroundColor: message.trim() && !isLoading ? colors.primary : colors.gray300
            }
          ]}
          disabled={!message.trim() || isLoading}
        >
          {isLoading ? (
            <IconSymbol name="arrow.clockwise" size={20} color="white" />
          ) : (
            <IconSymbol name="arrow.up" size={20} color="white" />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.gray200,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  quickActionsContainer: {
    flexDirection: 'row',
    marginBottom: 12,
    gap: 12,
  },
  quickActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gray50,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  quickActionText: {
    color: colors.dark,
    fontWeight: '500',
    marginLeft: 8,
    fontSize: 14,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  textInputWrapper: {
    flex: 1,
    backgroundColor: colors.gray50,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  textInput: {
    color: colors.dark,
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 20,
    maxHeight: 96,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});