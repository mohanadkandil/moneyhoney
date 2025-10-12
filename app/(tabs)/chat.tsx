import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TouchableOpacity,
  Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChatHeader } from "@/components/chat/chat-header";
import { MessageList } from "@/components/chat/message-list";
import { MessageInput } from "@/components/chat/message-input";
import { useChat } from "@/hooks/use-chat";

export interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
  type?: "text" | "expense" | "budget" | "investment";
}

export default function ChatScreen() {
  const {
    messages,
    sendMessage,
    isLoading,
    saveCurrentAIMessages,
    resetDatabase,
  } = useChat();

  const handleSuggestionPress = (suggestion: string) => {
    sendMessage(suggestion);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* <ChatHeader /> */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <MessageList
          messages={messages}
          isLoading={isLoading}
          onSuggestionPress={handleSuggestionPress}
        />
        {/* <TouchableOpacity
          style={styles.debugButton}
          onPress={saveCurrentAIMessages}
        >
          <Text style={styles.debugButtonText}>Save AI Messages (Debug)</Text>
        </TouchableOpacity> */}
        {/* <TouchableOpacity
          style={[styles.debugButton, { backgroundColor: "#9333EA" }]}
          onPress={resetDatabase}
        >
          <Text style={styles.debugButtonText}>Reset Database</Text>
        </TouchableOpacity> */}
        <MessageInput
          onSendMessage={sendMessage}
          isLoading={isLoading}
          hasMessages={messages.length > 0}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#faf8ff", // purple-50 background
  },
  keyboardView: {
    flex: 1,
  },
  debugButton: {
    backgroundColor: "#FF6B6B",
    padding: 12,
    margin: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  debugButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
});
