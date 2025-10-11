import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { SpendingCategory } from '@/services/spending-analyzer-ocr';

interface BudgetCardProps {
  totalBudget?: number;
  remainingBudget?: number;
  isDataReady?: boolean;
  categories?: SpendingCategory[];
  spendingSummary?: string;
  selectedMonth?: Date;
  canGoPrevious?: boolean;
  canGoNext?: boolean;
  onPreviousMonth?: () => void;
  onNextMonth?: () => void;
  isAnalyzing?: boolean;
}

export function BudgetCard({
  totalBudget = 1500,
  remainingBudget = 1500,
  isDataReady = false,
  categories = [],
  spendingSummary,
  selectedMonth,
  canGoPrevious = false,
  canGoNext = false,
  onPreviousMonth,
  onNextMonth,
  isAnalyzing = false,
}: BudgetCardProps) {
  const spentAmount = totalBudget - remainingBudget;
  const remainingPercentage = totalBudget > 0 ? (remainingBudget / totalBudget) * 100 : 100;
  const spentPercentage = totalBudget > 0 ? (spentAmount / totalBudget) * 100 : 0;

  // Process categories: show top 5 and group rest as "Misc"
  const processedCategories = React.useMemo(() => {
    // Vibrant color palette for top 5 categories
    const categoryColors = [
      '#8B5CF6', // Vibrant purple
      '#3B82F6', // Bright blue
      '#10B981', // Emerald green
      '#F59E0B', // Amber orange
      '#EF4444', // Coral red
    ];

    if (categories.length <= 5) {
      // Assign colors to each category
      return categories.map((cat, index) => ({
        ...cat,
        color: categoryColors[index] || cat.color,
      }));
    }

    // Sort by amount (highest first)
    const sorted = [...categories].sort((a, b) => b.amount - a.amount);

    // Take top 5 and assign distinct colors
    const top5 = sorted.slice(0, 5).map((cat, index) => ({
      ...cat,
      color: categoryColors[index],
    }));

    // Sum the rest into Misc
    const misc = sorted.slice(5);
    const miscAmount = misc.reduce((sum, cat) => sum + cat.amount, 0);
    const miscPercentage = misc.reduce((sum, cat) => sum + cat.percentage, 0);

    console.log('📊 Grouping categories:');
    console.log('Top 5:', top5.map(c => c.category).join(', '));
    console.log('Grouped into Misc:', misc.map(c => `${c.category} ($${c.amount.toFixed(0)})`).join(', '));
    console.log(`Total Misc: $${miscAmount.toFixed(2)} (${miscPercentage.toFixed(1)}%)`);

    // Add Misc category with gray color
    return [
      ...top5,
      {
        category: 'Misc',
        amount: miscAmount,
        color: '#9CA3AF', // Neutral gray
        percentage: miscPercentage,
      }
    ];
  }, [categories]);

  return (
    <View style={styles.container}>
      {/* Donut Chart */}
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>Budget Overview</Text>
        {selectedMonth && (
          <Text style={styles.monthLabel}>
            {selectedMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
          </Text>
        )}
        <View style={styles.chartWithArrows}>
          {/* Left Arrow */}
          <TouchableOpacity
            onPress={onPreviousMonth}
            style={[
              styles.arrowButton,
              (!canGoPrevious || isAnalyzing) && styles.arrowButtonDisabled
            ]}
            disabled={!canGoPrevious || isAnalyzing}
          >
            <Text style={[
              styles.arrowText,
              (!canGoPrevious || isAnalyzing) && styles.arrowTextDisabled
            ]}>←</Text>
          </TouchableOpacity>

          {/* Donut Chart */}
          <DonutChart
            size={240}
            remainingAmount={remainingBudget}
            spentAmount={spentAmount}
            totalBudget={totalBudget}
            remainingPercentage={remainingPercentage}
            categories={processedCategories}
            isDataReady={isDataReady}
          />

          {/* Right Arrow */}
          <TouchableOpacity
            onPress={onNextMonth}
            style={[
              styles.arrowButton,
              (!canGoNext || isAnalyzing) && styles.arrowButtonDisabled
            ]}
            disabled={!canGoNext || isAnalyzing}
          >
            <Text style={[
              styles.arrowText,
              (!canGoNext || isAnalyzing) && styles.arrowTextDisabled
            ]}>→</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Categories Breakdown - Only show if data available */}
      {isDataReady && processedCategories.length > 0 && (
        <View style={styles.categoriesSection}>
          <Text style={styles.categoriesTitle}>Spending Criteria</Text>
          <View style={styles.categoriesList}>
            {processedCategories.map((category, index) => (
                <View key={index} style={styles.categoryItem}>
                  <View style={styles.categoryHeader}>
                    <View style={styles.categoryNameContainer}>
                      <View style={[styles.categoryDot, { backgroundColor: category.color }]} />
                      <Text style={styles.categoryName}>{category.category}</Text>
                    </View>
                    <View style={styles.categoryAmountContainer}>
                      <Text style={styles.categoryPercentage}>{category.percentage.toFixed(1)}%</Text>
                      <Text style={styles.categoryAmount}>${category.amount.toFixed(0)}</Text>
                    </View>
                  </View>
                  <View style={styles.categoryBar}>
                    <View
                      style={[
                        styles.categoryBarFill,
                        {
                          width: `${category.percentage}%`,
                          backgroundColor: category.color
                        }
                      ]}
                    />
                  </View>
                </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

interface DonutChartProps {
  size: number;
  remainingAmount: number;
  spentAmount: number;
  totalBudget: number;
  remainingPercentage: number;
  categories: SpendingCategory[];
  isDataReady: boolean;
}

function DonutChart({
  size,
  remainingAmount,
  spentAmount,
  totalBudget,
  remainingPercentage,
  categories,
  isDataReady,
}: DonutChartProps) {
  const center = size / 2;
  const strokeWidth = 24; // Reduced for sleeker look
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Generate segments based on spending categories
  const generateSegments = () => {
    const segments = [];

    if (isDataReady && categories.length > 0 && spentAmount > 0) {
      // Background glow layer (subtle purple aura)
      segments.push(
        <Circle
          key="glow-bg"
          cx={center}
          cy={center}
          r={radius + 6}
          stroke="rgba(139, 92, 246, 0.1)"
          strokeWidth={strokeWidth + 8}
          fill="none"
          opacity={0.5}
        />
      );

      // Background circle for complete ring
      segments.push(
        <Circle
          key="background"
          cx={center}
          cy={center}
          r={radius}
          stroke="rgba(159, 122, 234, 0.2)"
          strokeWidth={strokeWidth}
          fill="none"
        />
      );

      // Draw each category as a segment
      let cumulativeOffset = 0;

      categories.forEach((category, index) => {
        const segmentLength = (category.percentage / 100) * circumference;

        // Main category segment
        segments.push(
          <Circle
            key={`category-${index}`}
            cx={center}
            cy={center}
            r={radius}
            stroke={category.color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
            strokeDashoffset={circumference / 4 - cumulativeOffset}
            strokeLinecap="butt"
            opacity={0.9}
            rotation="-90"
            origin={`${center}, ${center}`}
          />
        );

        // Glow effect for each segment
        segments.push(
          <Circle
            key={`category-glow-${index}`}
            cx={center}
            cy={center}
            r={radius + 3}
            stroke={category.color}
            strokeWidth={8}
            fill="none"
            strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
            strokeDashoffset={circumference / 4 - cumulativeOffset}
            strokeLinecap="butt"
            opacity={0.2}
            rotation="-90"
            origin={`${center}, ${center}`}
          />
        );

        cumulativeOffset += segmentLength;
      });
    } else {
      // No data - minimal grey placeholder
      segments.push(
        <Circle
          key="no-data"
          cx={center}
          cy={center}
          r={radius}
          stroke="rgba(139, 92, 246, 0.15)"
          strokeWidth={strokeWidth}
          fill="none"
          opacity={0.5}
        />
      );
    }

    return segments;
  };

  return (
    <View style={styles.donutChartWrapper}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {generateSegments()}
      </Svg>

      {/* Center content */}
      <View style={styles.donutCenter}>
        <Text style={styles.remainingAmount}>${spentAmount.toFixed(0)}</Text>
        <Text style={styles.remainingLabel}>spent</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    gap: 16,
  },
  chartContainer: {
    backgroundColor: 'rgba(249, 247, 255, 0.6)',
    borderRadius: 24,
    padding: 28,
    shadowColor: '#6B46C1',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
    alignItems: 'center',
  },
  chartTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 32,
    letterSpacing: -0.5,
  },
  donutChartWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  remainingAmount: {
    fontSize: 42,
    fontWeight: '800',
    color: '#1A1A1A',
    marginBottom: 2,
    letterSpacing: -1.8,
  },
  remainingLabel: {
    fontSize: 13,
    color: '#8E8E93',
    fontWeight: '600',
    textTransform: 'lowercase',
    letterSpacing: 0.3,
  },
  categoriesSection: {
    backgroundColor: 'rgba(249, 247, 255, 0.6)',
    borderRadius: 24,
    padding: 28,
    shadowColor: '#6B46C1',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  categoriesTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 28,
    letterSpacing: -0.5,
  },
  categoriesList: {
    gap: 24,
  },
  categoryItem: {
    gap: 12,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  categoryDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  categoryName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  categoryAmountContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  categoryPercentage: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6B46C1',
    letterSpacing: -0.3,
  },
  categoryAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1A1A1A',
    letterSpacing: -0.8,
  },
  categoryBar: {
    height: 6,
    backgroundColor: 'rgba(159, 122, 234, 0.15)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  categoryBarFill: {
    height: '100%',
    borderRadius: 3,
    shadowColor: 'rgba(139, 92, 246, 0.5)',
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  monthLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#9CA3AF',
    marginBottom: 16,
    letterSpacing: 0.2,
  },
  chartWithArrows: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 8,
  },
  arrowButton: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
  },
  arrowButtonDisabled: {
    backgroundColor: 'rgba(156, 163, 175, 0.05)',
  },
  arrowText: {
    fontSize: 24,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  arrowTextDisabled: {
    color: '#D1D5DB',
  },
});
