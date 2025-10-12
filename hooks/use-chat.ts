import { useChat as useAIChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';
import { generateAPIUrl } from '@/utils';
import { Message } from '@/app/(tabs)/chat';
import { useState, useEffect, useCallback, useRef } from 'react';
import { database, ChatMessage, Conversation } from '@/lib/database';
import { addMemories } from '@mem0/vercel-ai-provider';
import { LanguageModelV2Prompt } from "@ai-sdk/provider";
import { useGoalsStore } from '@/lib/store/goalsStore';
import { getGlobalOCRData } from '@/lib/ocr-store';

export function useChat(conversationId?: string) {
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(conversationId || null);
  const [storedMessages, setStoredMessages] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const currentConversationIdRef = useRef<string | null>(null);
  const addGoalToStore = useGoalsStore(state => state.addGoal);
  const existingGoals = useGoalsStore(state => state.goals);

  // Keep ref in sync with state
  useEffect(() => {
    currentConversationIdRef.current = currentConversationId;
  }, [currentConversationId]);

  const { messages: aiMessages, sendMessage: aiSendMessage, status } = useAIChat({
    transport: new DefaultChatTransport({
      fetch: async (url, options) => {
        // Intercept the fetch to add OCR data dynamically
        const body = JSON.parse(options?.body as string || '{}');
        body.accountStatementData = getGlobalOCRData();

        const modifiedOptions = {
          ...options,
          body: JSON.stringify(body)
        };

        return expoFetch(url, modifiedOptions) as unknown as Response;
      },
      api: generateAPIUrl('/api/chat'),
    }),
    onError: error => console.error(error, 'ERROR'),
    onFinish: async (result) => {
      const convId = currentConversationIdRef.current;
      const message = result.message;


      if (result.messages) {
        result.messages.forEach((msg: any) => {
          if (msg.role === 'assistant' && msg.parts) {
            const toolParts = msg.parts.filter((part: any) =>
              part.type === 'dynamic-tool' && part.toolName === 'addGoal'
            );

            toolParts.forEach((toolPart: any) => {
              try {
                if (toolPart.output?.status === 'ok' && toolPart.output?.goal) {
                  const goalData = toolPart.output.goal;

                  // Check if this goal already exists in the store (by title)
                  const goalExists = existingGoals?.some(existingGoal =>
                    existingGoal.title.toLowerCase() === goalData.title.toLowerCase()
                  ) || false;

                  if (goalExists) {
                    return;
                  }

                  console.warn('🎯 Adding new goal to store:', goalData.title);
                  addGoalToStore({
                    title: goalData.title,
                    notes: goalData.notes,
                    dueDate: goalData.dueDate,
                    priority: goalData.priority,
                    targetAmount: goalData.targetAmount,
                    currentAmount: goalData.currentAmount,
                    category: goalData.category
                  });

                  console.warn('✅ Goal added successfully!');
                }
              } catch (error) {
                console.error('Error processing goal:', error);
                // Fallback: add goal anyway if duplicate check fails
                if (toolPart.output?.status === 'ok' && toolPart.output?.goal) {
                  const goalData = toolPart.output.goal;
                  console.warn('🎯 Adding goal (fallback):', goalData.title);
                  addGoalToStore({
                    title: goalData.title,
                    notes: goalData.notes,
                    dueDate: goalData.dueDate,
                    priority: goalData.priority,
                    targetAmount: goalData.targetAmount,
                    currentAmount: goalData.currentAmount,
                    category: goalData.category
                  });
                }
              }
            });
          }
        });
      }

      if (convId && message && message.role === 'assistant') {
        try {
          await saveMessageToStorage(message, convId);
        } catch (error) {
          console.error('Failed to save AI response from onFinish:', error);
        }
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
      const chatMessages = await database.getMessages(convId);

      const convertedMessages: Message[] = chatMessages.map(msg => ({
        id: msg.id,
        text: msg.content,
        isUser: msg.role === 'user',
        timestamp: new Date(msg.timestamp),
        type: detectMessageType(msg.content)
      }));

      setStoredMessages(convertedMessages);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  const saveMessageToStorage = async (message: any, convId: string) => {
    try {
      // Extract text content from different possible formats
      let textContent = '';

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
        return;
      }

      const savedMessage = await database.saveMessage({
        conversationId: convId,
        role: message.role,
        content: textContent,
        timestamp: Date.now()
      });

      // Refresh conversations list to update last message
      const updatedConversations = await database.getConversations();
      setConversations(updatedConversations);
    } catch (error) {
      console.error('Failed to save message:', error);
      console.error('Message that failed:', message);
    }
  };

  const sendMessage = useCallback(async (text: string) => {
    let convId = currentConversationId;
    console.log('Current conversation ID:', convId);
    const messages: LanguageModelV2Prompt = [
      { role: "user", content: [{ type: "text", text }] },
    ];

    if (!convId) {
      // Create new conversation if none exists
      const newConversation = await database.createConversation();
      convId = newConversation.id;
      setCurrentConversationId(convId);
      setConversations(prev => [newConversation, ...prev]);
    }

    // Send to AI first - this will add the user message to aiMessages immediately
    aiSendMessage({ text });

    // Save user message to database in the background (don't block the UI)
    saveMessageToStorage({ role: 'user', content: text }, convId).catch(error => {
      console.error('Failed to save user message:', error);
    });

    // Add memories for context
    try {
      await addMemories(messages, { user_id: "mohanad-123", mem0ApiKey: "m0-64oGK82vUykymK6JBbezT67rIfB75GFy3sHy6lbc" });
    } catch (error) {
      console.error('Failed to add memories:', error);
    }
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
    let textContent = '';

    if (msg.content) {
      textContent = msg.content;
    } else if (msg.parts && Array.isArray(msg.parts)) {
      textContent = msg.parts
        .filter(part => part.type === 'text')
        .map(part => part.text)
        .join('');
    }

    return {
      id: msg.id,
      text: textContent,
      isUser: msg.role === 'user',
      timestamp: new Date(),
      type: detectMessageType(textContent)
    };
  });


  // Combine all messages - prioritize real-time messages from current session
  const allMessages: Message[] = [];

  // Add stored messages
  allMessages.push(...storedMessages);

  // Add current session messages that aren't already stored
  currentAIMessages.forEach(aiMsg => {
    // Skip empty messages
    if (!aiMsg.text || aiMsg.text.trim() === '') {
      return;
    }

    const isDuplicate = storedMessages.some(storedMsg => {
      const contentMatch = storedMsg.text.trim() === aiMsg.text.trim();
      const roleMatch = storedMsg.isUser === aiMsg.isUser;

      if (aiMsg.isUser) {
        const timeDiff = Math.abs(aiMsg.timestamp.getTime() - storedMsg.timestamp.getTime());
        const isRecent = timeDiff < 5000; // 5 seconds
        return contentMatch && roleMatch && isRecent;
      }

      return contentMatch && roleMatch;
    });

    if (!isDuplicate) {
      allMessages.push(aiMsg);
    }
  });

  // Sort by timestamp to maintain chronological order
  allMessages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());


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
      await database.resetDatabase();

      // Reset all state
      setStoredMessages([]);
      setConversations([]);
      setCurrentConversationId(null);

      // Create a new conversation
      const newConversation = await database.createConversation('New Chat');
      setCurrentConversationId(newConversation.id);
      setConversations([newConversation]);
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