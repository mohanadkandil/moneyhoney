import { useChat as useAIChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';
import { generateAPIUrl } from '@/utils';
import { Message } from '@/app/(tabs)/chat';
import { useState, useEffect, useCallback, useRef } from 'react';
import { database, ChatMessage, Conversation } from '@/lib/database';
import { addMemories } from '@mem0/vercel-ai-provider';
import { LanguageModelV2Prompt } from "@ai-sdk/provider";

export function useChat(conversationId?: string) {
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(conversationId || null);
  const [storedMessages, setStoredMessages] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const currentConversationIdRef = useRef<string | null>(null);

  // Keep ref in sync with state
  useEffect(() => {
    currentConversationIdRef.current = currentConversationId;
  }, [currentConversationId]);

  const { messages: aiMessages, sendMessage: aiSendMessage, status } = useAIChat({
    transport: new DefaultChatTransport({
      fetch: expoFetch as unknown as typeof globalThis.fetch,
      api: generateAPIUrl('/api/chat'),
    }),
    onError: error => console.error(error, 'ERROR'),
    onFinish: async (result) => {
      console.log('onFinish called with result:', result);
      const convId = currentConversationIdRef.current;
      console.log('Current conversation ID in onFinish:', convId);

      // Extract the actual message from the result object
      const message = result.message;
      console.log('Extracted message:', message);

      if (convId && message && message.role === 'assistant') {
        console.log('Saving AI response from onFinish...');
        try {
          await saveMessageToStorage(message, convId);
          console.log('AI response saved successfully via onFinish');
        } catch (error) {
          console.error('Failed to save AI response from onFinish:', error);
        }
      } else {
        console.log('Cannot save - missing convId or not assistant message:', {
          convId,
          hasMessage: !!message,
          role: message?.role
        });
      }
    }
  });

  // Initialize database and load conversation
  useEffect(() => {
    initializeChat();
  }, []);

  // Load messages when conversation changes
  useEffect(() => {
    if (currentConversationId) {
      loadConversationMessages(currentConversationId);
    }
  }, [currentConversationId]);

  // Reload messages after AI response is saved (triggered by status change to awaiting_message)
  useEffect(() => {
    if (status === 'awaiting_message' && currentConversationId) {
      console.log('AI response complete, reloading messages...');
      loadConversationMessages(currentConversationId);
    }
  }, [status, currentConversationId]);

  const initializeChat = async () => {
    try {
      await database.init();

      // Load conversations list
      const allConversations = await database.getConversations();
      setConversations(allConversations);

      // If no conversation ID provided, create a new one or use the latest
      if (!currentConversationId) {
        if (allConversations.length > 0) {
          setCurrentConversationId(allConversations[0].id);
        } else {
          const newConversation = await database.createConversation();
          setCurrentConversationId(newConversation.id);
          setConversations([newConversation]);
        }
      }
    } catch (error) {
      console.error('Failed to initialize chat:', error);
    }
  };

  const loadConversationMessages = async (convId: string) => {
    try {
      console.log('Loading messages for conversation:', convId);
      const chatMessages = await database.getMessages(convId);
      console.log('Loaded chat messages from DB:', chatMessages.length);

      const convertedMessages: Message[] = chatMessages.map(msg => ({
        id: msg.id,
        text: msg.content,
        isUser: msg.role === 'user',
        timestamp: new Date(msg.timestamp),
        type: detectMessageType(msg.content)
      }));

      console.log('Converted messages:', convertedMessages.map(m => ({
        id: m.id,
        isUser: m.isUser,
        text: m.text.substring(0, 50) + '...'
      })));

      setStoredMessages(convertedMessages);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  const saveMessageToStorage = async (message: any, convId: string) => {
    try {
      // Extract text content from different possible formats
      let textContent = '';

      console.log('Processing message for storage:', {
        hasContent: !!message.content,
        hasParts: !!message.parts,
        partsLength: message.parts?.length,
        parts: message.parts
      });

      if (message.content) {
        textContent = message.content;
      } else if (message.parts && Array.isArray(message.parts)) {
        textContent = message.parts
          .filter((part: any) => part.type === 'text')
          .map((part: any) => part.text)
          .join('');
      } else if (typeof message === 'string') {
        textContent = message;
      }

      if (!textContent || textContent.trim() === '') {
        console.log('Skipping empty message - no content found. Raw message:', message);
        return;
      }

      console.log('Saving message to storage:', {
        role: message.role,
        content: textContent.substring(0, 100) + (textContent.length > 100 ? '...' : ''),
        contentLength: textContent.length,
        convId
      });

      const savedMessage = await database.saveMessage({
        conversationId: convId,
        role: message.role,
        content: textContent,
        timestamp: Date.now()
      });

      console.log('Message saved with ID:', savedMessage.id);

      // Refresh conversations list to update last message
      const updatedConversations = await database.getConversations();
      setConversations(updatedConversations);
    } catch (error) {
      console.error('Failed to save message:', error);
      console.error('Message that failed:', message);
    }
  };

  const sendMessage = useCallback(async (text: string) => {
    console.log('sendMessage called with:', text);
    let convId = currentConversationId;
    console.log('Current conversation ID:', convId);
    const messages: LanguageModelV2Prompt = [
      { role: "user", content: [{ type: "text", text: "I love red cars." }] },
    ];
    // await addMemories(messages, { user_id: "mohanad-123" });

    if (!convId) {
      // Create new conversation if none exists
      console.log('Creating new conversation...');
      const newConversation = await database.createConversation();
      convId = newConversation.id;
      setCurrentConversationId(convId);
      setConversations(prev => [newConversation, ...prev]);
      console.log('Created new conversation with ID:', convId);
    }

    // Send to AI first - this will add the user message to aiMessages immediately
    console.log('Sending message to AI...');
    aiSendMessage({ text });

    // Save user message to database in the background (don't block the UI)
    console.log('Saving user message in background...');
    saveMessageToStorage({ role: 'user', content: text }, convId).then(() => {
      console.log('User message saved to database');
    }).catch(error => {
      console.error('Failed to save user message:', error);
    });
  }, [currentConversationId, aiSendMessage]);

  const createNewConversation = useCallback(async (title?: string) => {
    try {
      const newConversation = await database.createConversation(title);
      setCurrentConversationId(newConversation.id);
      setConversations(prev => [newConversation, ...prev]);
      setStoredMessages([]);
      return newConversation.id;
    } catch (error) {
      console.error('Failed to create conversation:', error);
      return null;
    }
  }, []);

  const switchConversation = useCallback((convId: string) => {
    setCurrentConversationId(convId);
  }, []);

  const deleteConversation = useCallback(async (convId: string) => {
    try {
      await database.deleteConversation(convId);
      const updatedConversations = await database.getConversations();
      setConversations(updatedConversations);

      if (currentConversationId === convId) {
        if (updatedConversations.length > 0) {
          setCurrentConversationId(updatedConversations[0].id);
        } else {
          const newConversation = await database.createConversation();
          setCurrentConversationId(newConversation.id);
          setConversations([newConversation]);
        }
      }
    } catch (error) {
      console.error('Failed to delete conversation:', error);
    }
  }, [currentConversationId]);

  // Combine stored messages with current AI messages
  const currentAIMessages = aiMessages.map((msg) => {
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
  });

  console.log('Current AI messages:', currentAIMessages.length, currentAIMessages.map(m => ({
    id: m.id,
    isUser: m.isUser,
    text: m.text.substring(0, 30) + '...'
  })));
  console.log('Stored messages:', storedMessages.length, storedMessages.map(m => ({
    id: m.id,
    isUser: m.isUser,
    text: m.text.substring(0, 30) + '...'
  })));

  // Combine all messages - prioritize real-time messages from current session
  const allMessages: Message[] = [];

  // Add stored messages
  allMessages.push(...storedMessages);

  // Add current session messages that aren't already stored
  currentAIMessages.forEach(aiMsg => {
    const isDuplicate = storedMessages.some(storedMsg =>
      storedMsg.text.trim() === aiMsg.text.trim() && storedMsg.isUser === aiMsg.isUser
    );

    if (!isDuplicate) {
      console.log('Adding current message to display:', {
        id: aiMsg.id,
        isUser: aiMsg.isUser,
        text: aiMsg.text.substring(0, 50) + '...'
      });
      allMessages.push(aiMsg);
    }
  });

  // Sort by timestamp to maintain chronological order
  allMessages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

  console.log('Final combined messages:', allMessages.length, allMessages.map(m => ({
    id: m.id,
    isUser: m.isUser,
    text: m.text.substring(0, 30) + '...'
  })));

  // Add welcome message if no messages exist
  const messages: Message[] = allMessages.length === 0 ? [
    {
      id: 'welcome',
      text: "Hi! I'm your personal finance AI assistant. How can I help you manage your money today?",
      isUser: false,
      timestamp: new Date(),
      type: 'text'
    }
  ] : allMessages;

  const isLoading = status === 'streaming' || status === 'submitted';

  const saveCurrentAIMessages = useCallback(async () => {
    if (!currentConversationId) return;

    const assistantMessages = aiMessages.filter(msg => msg.role === 'assistant');
    for (const msg of assistantMessages) {
      await saveMessageToStorage(msg, currentConversationId);
    }
    await loadConversationMessages(currentConversationId);
  }, [aiMessages, currentConversationId]);

  const resetDatabase = useCallback(async () => {
    try {
      console.log('Resetting database...');
      await database.resetDatabase();

      // Reset all state
      setStoredMessages([]);
      setConversations([]);
      setCurrentConversationId(null);

      // Create a new conversation
      const newConversation = await database.createConversation('New Chat');
      setCurrentConversationId(newConversation.id);
      setConversations([newConversation]);

      console.log('Database reset complete, created new conversation');
    } catch (error) {
      console.error('Failed to reset database:', error);
    }
  }, []);

  return {
    messages,
    sendMessage,
    isLoading,
    conversations,
    currentConversationId,
    createNewConversation,
    switchConversation,
    deleteConversation,
    saveCurrentAIMessages, // Manual save function for debugging
    resetDatabase // Reset database function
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