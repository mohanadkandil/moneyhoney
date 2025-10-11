import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Response } from "@/components/ai-elements/response";
import { Message } from "@/app/(tabs)/chat";

const colors = {
  primary: "#1E40AF",
  accent: "#10B981",
  white: "#FFFFFF",
  gray100: "#F3F4F6",
  gray600: "#4B5563",
  dark: "#0F172A",
  muted: "#64748B",
};

interface MessageBubbleProps {
  message: Message;
  isFirst: boolean;
  isLast: boolean;
}

export function MessageBubble({
  message,
  isFirst,
  isLast,
}: MessageBubbleProps) {
  const getMessageIcon = () => {
    switch (message.type) {
      case "expense":
        return "minus.circle.fill";
      case "budget":
        return "chart.pie.fill";
      case "investment":
        return "chart.line.uptrend.xyaxis";
      default:
        return null;
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  if (message.isUser) {
    return (
      <View style={[styles.userContainer, isLast && styles.lastMessage]}>
        <View style={styles.userMessageWrapper}>
          <View style={styles.userBubble}>
            <Text style={styles.userText}>{message.text}</Text>
          </View>
          {isLast && (
            <Text style={styles.userTimestamp}>
              {formatTime(message.timestamp)}
            </Text>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.aiContainer, isLast && styles.lastMessage]}>
      {isFirst && (
        <View style={styles.aiAvatar}>
          <IconSymbol
            name="chart.line.uptrend.xyaxis"
            size={16}
            color="white"
          />
        </View>
      )}
      {!isFirst && <View style={styles.avatarSpacer} />}
      <View style={styles.aiMessageWrapper}>
        <View style={styles.aiBubble}>
          {getMessageIcon() && (
            <View style={styles.messageTypeHeader}>
              <IconSymbol
                name={getMessageIcon()!}
                size={16}
                color={colors.accent}
              />
              <Text style={styles.messageTypeText}>
                {message.type
                  ? message.type.charAt(0).toUpperCase() + message.type.slice(1)
                  : ""}
              </Text>
            </View>
          )}
          <Response>{message.text}</Response>
        </View>
        {isLast && (
          <Text style={styles.aiTimestamp}>
            {formatTime(message.timestamp)}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  userContainer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 8,
  },
  aiContainer: {
    flexDirection: "row",
    justifyContent: "flex-start",
    marginBottom: 8,
  },
  lastMessage: {
    marginBottom: 16,
  },
  userMessageWrapper: {
    maxWidth: "80%",
  },
  aiMessageWrapper: {
    maxWidth: "80%",
  },
  userBubble: {
    backgroundColor: colors.primary,
    borderRadius: 16,
    borderBottomRightRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  aiBubble: {
    backgroundColor: colors.gray100,
    borderRadius: 16,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  userText: {
    color: colors.white,
    fontWeight: "500",
    fontSize: 16,
    lineHeight: 20,
  },
  aiText: {
    color: colors.dark,
    fontWeight: "500",
    fontSize: 16,
    lineHeight: 20,
  },
  userTimestamp: {
    color: colors.muted,
    fontSize: 12,
    textAlign: "right",
    marginTop: 4,
  },
  aiTimestamp: {
    color: colors.muted,
    fontSize: 12,
    marginLeft: 8,
    marginTop: 4,
  },
  aiAvatar: {
    width: 32,
    height: 32,
    backgroundColor: colors.accent,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    marginTop: 4,
  },
  avatarSpacer: {
    width: 40,
  },
  messageTypeHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  messageTypeText: {
    color: colors.accent,
    fontWeight: "500",
    marginLeft: 8,
    fontSize: 14,
  },
});
