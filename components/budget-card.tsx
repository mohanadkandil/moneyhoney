import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, { runOnJS } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, RadialGradient, Stop, G } from 'react-native-svg';
import type { SpendingCategory } from '@/services/spending-analyzer-ocr';
import { formatAmount, formatCurrencyNoDecimals, formatPercentage } from '@/utils/format';
import { Colors, getCategoryColor } from '@/constants/Colors';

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

  // Swipe gesture for month navigation
  const handleSwipeRight = () => {
    console.log('Swiped right - going to previous month');
    onPreviousMonth?.();
  };

  const handleSwipeLeft = () => {
    console.log('Swiped left - going to next month');
    onNextMonth?.();
  };

  const swipeGesture = Gesture.Pan()
    .activeOffsetX([-10, 10]) // Start gesture when moved 10px horizontally
    .failOffsetY([-20, 20]) // Cancel if moved more than 20px vertically
    .onEnd((event) => {
      'worklet';
      const SWIPE_THRESHOLD = 30; // Lower threshold for easier swipes

      // Swipe right (go to previous month)
      if (event.translationX > SWIPE_THRESHOLD && canGoPrevious && !isAnalyzing) {
        runOnJS(handleSwipeRight)();
      }
      // Swipe left (go to next month)
      else if (event.translationX < -SWIPE_THRESHOLD && canGoNext && !isAnalyzing) {
        runOnJS(handleSwipeLeft)();
      }
    });

  // Process categories: show top 5 and group rest as "Misc"
  const processedCategories = React.useMemo(() => {
    if (categories.length <= 5) {
      // Assign colors to each category based on category name
      return categories.map((cat) => ({
        ...cat,
        color: getCategoryColor(cat.category),
      }));
    }

    // Sort by amount (highest first), excluding any existing "Misc" category
    const nonMiscCategories = categories.filter(cat => cat.category !== 'Misc');
    const existingMisc = categories.find(cat => cat.category === 'Misc');
    const sorted = [...nonMiscCategories].sort((a, b) => b.amount - a.amount);

    // Take top 5 and assign colors based on category names
    const top5 = sorted.slice(0, 5).map((cat) => ({
      ...cat,
      color: getCategoryColor(cat.category),
    }));

    // Sum the rest into Misc (including any existing Misc from analyzer)
    const misc = sorted.slice(5);
    let miscAmount = misc.reduce((sum, cat) => sum + cat.amount, 0);
    let miscPercentage = misc.reduce((sum, cat) => sum + cat.percentage, 0);

    // Add existing Misc if present
    if (existingMisc) {
      miscAmount += existingMisc.amount;
      miscPercentage += existingMisc.percentage;
    }

    console.log('📊 Grouping categories:');
    console.log('Top 5:', top5.map(c => c.category).join(', '));
    console.log('Grouped into Misc:', misc.map(c => `${c.category} (€${c.amount.toFixed(0)})`).join(', '));
    console.log(`Total Misc: €${miscAmount.toFixed(2)} (${miscPercentage.toFixed(1)}%)`);

    // Only add Misc if there are items to group
    if (miscAmount > 0) {
      return [
        ...top5,
        {
          category: 'Misc',
          amount: miscAmount,
          color: getCategoryColor('Misc'),
          percentage: miscPercentage,
        }
      ];
    }

    return top5;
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

        {/* Donut Chart with Swipe Gesture - Full Width */}
        <GestureDetector gesture={swipeGesture}>
          <Animated.View style={styles.chartSwipeArea}>
            {/* Radial Gradient Background */}
            <View style={styles.chartGradientContainer}>
              <LinearGradient
                colors={['#FFFFFF', '#F5F3FF']}
                start={{ x: 0.5, y: 0.5 }}
                end={{ x: 1, y: 1 }}
                style={styles.chartGradient}
              />
              <DonutChart
                size={220} // Increased from 200 since arrows are removed
                remainingAmount={remainingBudget}
                spentAmount={spentAmount}
                totalBudget={totalBudget}
                remainingPercentage={remainingPercentage}
                categories={processedCategories}
                isDataReady={isDataReady}
              />
            </View>
            {/* Swipe Hint - Show subtle indicators */}
            {isDataReady && (
              <View style={styles.swipeHintContainer}>
                <Text style={styles.swipeHint}>
                  {canGoPrevious && '‹ '}Swipe to navigate{canGoNext && ' ›'}
                </Text>
              </View>
            )}
          </Animated.View>
        </GestureDetector>
      </View>

      {/* Categories Breakdown - Only show if data available */}
      {isDataReady && processedCategories.length > 0 && (
        <View style={styles.categoriesSection}>
          <Text style={styles.categoriesTitle}>Spending Breakdown</Text>
          <View style={styles.categoriesList}>
            {processedCategories.map((category, index) => (
                <View key={index} style={styles.categoryItem}>
                  <View style={styles.categoryHeader}>
                    <View style={styles.categoryNameContainer}>
                      <View style={[styles.categoryDot, { backgroundColor: category.color }]} />
                      <Text style={styles.categoryName}>{category.category}</Text>
                    </View>
                    <View style={styles.categoryAmountContainer}>
                      <Text style={styles.categoryPercentage}>{formatPercentage(category.percentage)}</Text>
                      <Text style={styles.categoryAmount}>{formatAmount(category.amount)}</Text>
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
      // Background circle for complete ring
      segments.push(
        <Circle
          key="background"
          cx={center}
          cy={center}
          r={radius}
          stroke={`${Colors.primary[400]}1A`} // Very subtle background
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
            opacity={1}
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
          stroke={`${Colors.primary[400]}26`} // 15% opacity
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
        <Defs>
          {/* Drop shadow filter */}
          <RadialGradient id="donutShadow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="rgba(124, 58, 237, 0.25)" stopOpacity="0" />
            <Stop offset="100%" stopColor="rgba(124, 58, 237, 0.25)" stopOpacity="1" />
          </RadialGradient>
        </Defs>
        <G>
          {generateSegments()}
        </G>
      </Svg>

      {/* Center content */}
      <View style={styles.donutCenter}>
        <Text style={styles.remainingAmount}>{spentAmount.toFixed(0)}€</Text>
        <Text style={styles.remainingLabel}>spent</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16, // Reduced from 20
    paddingVertical: 0, // Remove vertical padding
    gap: 16,
  },
  chartContainer: {
    backgroundColor: '#FBFAFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: 'rgba(17, 12, 34, 0.06)',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 4,
    alignItems: 'center',
  },
  chartTitle: {
    fontSize: 18, // Reduced from 20 for mobile
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: 20, // Reduced from 32
    letterSpacing: -0.5,
  },
  donutChartWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
    shadowColor: 'rgba(124, 58, 237, 0.25)',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  remainingAmount: {
    fontSize: 22,
    fontWeight: '700',
    color: '#231B32',
    marginBottom: 4,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  remainingLabel: {
    fontSize: 14,
    color: '#6B6480',
    fontWeight: '500',
    textTransform: 'lowercase',
    letterSpacing: 0.3,
  },
  categoriesSection: {
    backgroundColor: Colors.background.card,
    borderRadius: 20, // Reduced from 24
    padding: 20, // Reduced from 28 for mobile
    shadowColor: Colors.primary[600],
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  categoriesTitle: {
    fontSize: 18, // Reduced from 20 for mobile
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: 20, // Reduced from 28
    letterSpacing: -0.5,
  },
  categoriesList: {
    gap: 18, // Reduced from 24 for mobile
  },
  categoryItem: {
    gap: 10, // Reduced from 12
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
    color: Colors.text.primary,
  },
  categoryAmountContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  categoryPercentage: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary[600],
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  categoryAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text.primary,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  categoryBar: {
    height: 6,
    backgroundColor: `${Colors.primary[400]}26`, // 15% opacity
    borderRadius: 3,
    overflow: 'hidden',
  },
  categoryBarFill: {
    height: '100%',
    borderRadius: 3,
    shadowColor: `${Colors.primary[400]}80`, // 50% opacity
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  monthLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6B6480',
    marginBottom: 20,
    letterSpacing: 0.2,
  },
  chartSwipeArea: {
    width: '100%',
    minHeight: 280, // Ensure adequate swipe area
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  chartGradientContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartGradient: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    opacity: 0.8,
  },
  swipeHintContainer: {
    marginTop: 16,
    paddingHorizontal: 20,
  },
  swipeHint: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.text.muted,
    textAlign: 'center',
    opacity: 0.6,
    letterSpacing: 0.3,
  },
});
