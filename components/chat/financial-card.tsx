import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { IconSymbol } from '@/components/ui/icon-symbol';

interface FinancialCardProps {
  title: string;
  amount: string;
  trend?: 'up' | 'down' | 'neutral';
  percentage?: string;
  color?: string;
  onPress?: () => void;
}

export function FinancialCard({
  title,
  amount,
  trend = 'neutral',
  percentage,
  color = '#10B981',
  onPress
}: FinancialCardProps) {
  const getTrendIcon = () => {
    switch (trend) {
      case 'up':
        return 'arrow.up.right';
      case 'down':
        return 'arrow.down.right';
      default:
        return 'minus';
    }
  };

  const getTrendColor = () => {
    switch (trend) {
      case 'up':
        return '#10B981';
      case 'down':
        return '#EF4444';
      default:
        return '#64748B';
    }
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm"
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-finance-muted font-medium text-sm">{title}</Text>
        <View
          className="w-8 h-8 rounded-full items-center justify-center"
          style={{ backgroundColor: color + '20' }}
        >
          <IconSymbol name="dollarsign.circle.fill" size={16} color={color} />
        </View>
      </View>

      <Text className="text-finance-dark font-bold text-xl mb-1">{amount}</Text>

      {percentage && (
        <View className="flex-row items-center">
          <IconSymbol name={getTrendIcon()} size={12} color={getTrendColor()} />
          <Text
            className="font-medium text-sm ml-1"
            style={{ color: getTrendColor() }}
          >
            {percentage}
          </Text>
          <Text className="text-finance-muted text-sm ml-1">vs last month</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}