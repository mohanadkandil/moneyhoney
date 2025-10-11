import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";

const colors = {
  primary: "#1E40AF",
  accent: "#10B981",
  white: "#FFFFFF",
  lightBlue: "#BFDBFE",
};

export function ChatHeader() {
  return (
    <View style={styles.container}>
      <View style={styles.headerContent}>
        <View style={styles.leftSection}>
          <View style={styles.avatarContainer}>
            <IconSymbol
              name="chart.line.uptrend.xyaxis"
              size={20}
              color="white"
            />
          </View>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>MoneyHoney</Text>
            <Text style={styles.subtitle}>Your personal financial advisor</Text>
          </View>
        </View>
        <View style={styles.statusContainer}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>Online</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatarContainer: {
    width: 40,
    height: 40,
    backgroundColor: colors.accent,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  titleContainer: {
    marginLeft: 4,
  },
  title: {
    color: colors.white,
    fontWeight: "600",
    fontSize: 18,
  },
  subtitle: {
    color: colors.lightBlue,
    fontSize: 14,
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusDot: {
    width: 8,
    height: 8,
    backgroundColor: colors.accent,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    color: colors.lightBlue,
    fontSize: 12,
  },
});
