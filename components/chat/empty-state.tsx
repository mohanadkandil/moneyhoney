import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { IconSymbol } from '@/components/ui/icon-symbol';

const colors = {
  primary: '#a855f7', // purple-500
  primaryLight: '#d8b4fe', // purple-300
  white: '#ffffff',
  gray50: '#faf8ff', // purple-50 (background)
  gray100: '#efe1ff', // purple-100
  gray200: '#e9d5ff', // purple-200
  gray300: '#d8b4fe', // purple-300
  gray600: '#9a51d9', // purple-600
  gray700: '#8935d2', // purple-800
  gray900: '#2f025a', // purple-950
  expense: '#ef4444',
  expenseLight: '#fef2f2',
  budget: '#a855f7', // purple-500
  budgetLight: '#efe1ff', // purple-100
  investment: '#10b981',
  investmentLight: '#ecfdf5',
  savings: '#f59e0b',
  savingsLight: '#fffbeb',
};

interface EmptyStateProps {
  onSuggestionPress: (suggestion: string) => void;
}

export function EmptyState({ onSuggestionPress }: EmptyStateProps) {
  const suggestions = [
    {
      icon: 'minus.circle',
      label: 'Expenses',
      prompt: 'Help me track and categorize my daily expenses',
      color: '#efe1ff',
      lightColor: '#efe1ff'
    },
    {
      icon: 'chart.pie',
      label: 'Budget',
      prompt: 'Help me create a personalized monthly budget',
      color: '#efe1ff',
      lightColor: '#efe1ff'
    },
    {
      icon: 'chart.line.uptrend.xyaxis',
      label: 'Invest',
      prompt: 'Give me smart investment advice for my goals',
      color: '#efe1ff',
      lightColor: '#efe1ff'
    },
    {
      icon: 'banknote',
      label: 'Save',
      prompt: 'Help me set and track my savings goals',
      color: '#efe1ff',
      lightColor: '#efe1ff'
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.heroContainer}>
        <View style={styles.logoContainer}>
          <IconSymbol
            name="sparkles"
            size={16}
            color={colors.primary}
          />
        </View>
        <Text style={styles.subtitle}>What would you like to do?</Text>
      </View>

      <View style={styles.suggestionsContainer}>
        {suggestions.map((suggestion, index) => (
          <TouchableOpacity
            key={index}
            style={[styles.suggestionPill, { backgroundColor: suggestion.color }]}
            onPress={() => onSuggestionPress(suggestion.prompt)}
            activeOpacity={0.8}
          >
            <View style={styles.pillContent}>
              <IconSymbol
                name={suggestion.icon as any}
                size={18}
                color="#a855f7"
              />
              <Text style={[styles.pillText, { color: "#a855f7" }]}>{suggestion.label}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  heroContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logoContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.gray50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 18,
    color: '#8c52bd', // sidebar-text-muted
    fontWeight: '500',
  },
  suggestionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    maxWidth: 320,
  },
  suggestionPill: {
    borderRadius: 25,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  pillContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 8,
  },
  pillText: {
    fontSize: 15,
    color: colors.white,
    fontWeight: '600',
  },
});