import React from 'react';
import { View, Text } from 'react-native';

interface BudgetItem {
  category: string;
  amount: number;
  percentage: number;
  color: string;
}

interface BudgetBreakdownProps {
  items: BudgetItem[];
  totalBudget: number;
}

export function BudgetBreakdown({ items, totalBudget }: BudgetBreakdownProps) {
  return (
    <View className="bg-gray-50 rounded-xl p-4 my-2">
      <Text className="text-finance-dark font-bold text-lg mb-3">Budget Breakdown</Text>

      <View className="flex-row h-3 rounded-full overflow-hidden mb-4">
        {items.map((item, index) => (
          <View
            key={index}
            style={{
              backgroundColor: item.color,
              width: `${item.percentage}%`,
            }}
          />
        ))}
      </View>

      {items.map((item, index) => (
        <View key={index} className="flex-row items-center justify-between py-2">
          <View className="flex-row items-center">
            <View
              className="w-3 h-3 rounded-full mr-3"
              style={{ backgroundColor: item.color }}
            />
            <Text className="text-finance-dark font-medium">{item.category}</Text>
          </View>
          <View className="flex-row items-center">
            <Text className="text-finance-dark font-bold mr-2">
              ${item.amount.toLocaleString()}
            </Text>
            <Text className="text-finance-muted text-sm w-12 text-right">
              {item.percentage.toFixed(0)}%
            </Text>
          </View>
        </View>
      ))}

      <View className="border-t border-gray-200 pt-3 mt-2">
        <View className="flex-row justify-between items-center">
          <Text className="text-finance-dark font-bold">Total Budget</Text>
          <Text className="text-finance-primary font-bold text-lg">
            ${totalBudget.toLocaleString()}
          </Text>
        </View>
      </View>
    </View>
  );
}