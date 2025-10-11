import { useChat as useAIChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';
import { generateAPIUrl } from '@/utils';
import { Message } from '@/app/(tabs)/chat';

export function useChat() {
  const { messages: aiMessages, sendMessage: aiSendMessage, status } = useAIChat({
    transport: new DefaultChatTransport({
      fetch: expoFetch as unknown as typeof globalThis.fetch,
      api: generateAPIUrl('/api/chat'),
    }),
    onError: error => console.error(error, 'ERROR'),
  });

  // Convert AI SDK messages to our custom Message format
  const messages: Message[] = [
    // Initial welcome message
    {
      id: 'welcome',
      text: "Hi! I'm your personal finance AI assistant. How can I help you manage your money today?",
      isUser: false,
      timestamp: new Date(),
      type: 'text'
    },
    // Convert AI SDK messages
    ...aiMessages.map((msg) => {
      const textContent = msg.parts
        ?.filter(part => part.type === 'text')
        ?.map(part => part.text)
        ?.join('') || '';

      return {
        id: msg.id,
        text: textContent,
        isUser: msg.role === 'user',
        timestamp: new Date(),
        type: detectMessageType(textContent)
      };
    })
  ];

  const sendMessage = (text: string) => {
    aiSendMessage({ text });
  };

  const isLoading = status === 'streaming' || status === 'submitted';

  return {
    messages,
    sendMessage,
    isLoading
  };
}

function detectMessageType(content: string): 'text' | 'expense' | 'budget' | 'investment' {
  const lowerContent = content.toLowerCase();

  if (lowerContent.includes('expense') || lowerContent.includes('spend') || lowerContent.includes('cost')) {
    return 'expense';
  }
  if (lowerContent.includes('budget') || lowerContent.includes('plan')) {
    return 'budget';
  }
  if (lowerContent.includes('invest') || lowerContent.includes('stock') || lowerContent.includes('portfolio')) {
    return 'investment';
  }

  return 'text';
}