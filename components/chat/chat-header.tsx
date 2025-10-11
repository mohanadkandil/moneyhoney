import React from "react";
import { View, Text } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";

export function ChatHeader() {
  return (
    <View className="bg-finance-primary px-4 py-3 shadow-sm">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center">
          <View className="w-10 h-10 bg-finance-accent rounded-full items-center justify-center mr-3">
            <IconSymbol
              name="chart.line.uptrend.xyaxis"
              size={20}
              color="white"
            />
          </View>
          <View className="ml-1">
            <Text className="text-white font-semibold text-lg">MoneyHoney</Text>
            <Text className="text-blue-200 text-sm">Your personal financial advisor</Text>
          </View>
        </View>
        <View className="flex-row items-center">
          <View className="w-2 h-2 bg-finance-accent rounded-full mr-2" />
          <Text className="text-blue-200 text-xs">Online</Text>
        </View>
      </View>
    </View>
  );
}
