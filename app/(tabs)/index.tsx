import { BudgetCard } from '@/components/budget-card';
import { FloatingActionButton } from '@/components/floating-action-button';
import { StoryBubbles, type Story } from '@/components/story-bubbles';
import { StoryViewer } from '@/components/story-viewer';
import { processDocument } from '@/services/document-processor';
import { analyzeSpendingFromText, type SpendingCategory } from '@/services/spending-analyzer-ocr';
import { generateStories, loadStories, markStoryAsViewed } from '@/services/story-generator';
import {
  saveMonthlySpending,
  getMonthlySpending,
  type MonthlySpendingData,
} from '@/services/monthly-spending-db';
import { formatCurrency, formatCurrencyParts } from '@/utils/format';
import { Colors } from '@/constants/Colors';
import { setGlobalOCRData } from '@/lib/ocr-store';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View, TouchableOpacity } from 'react-native';

export default function HomeScreen() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [spendingCategories, setSpendingCategories] = useState<SpendingCategory[]>([]);
  const [spendingSummary, setSpendingSummary] = useState<string>('');
  const [isDataReady, setIsDataReady] = useState(false);
  const [totalBudget] = useState(1500);
  const [totalSpent, setTotalSpent] = useState(0);
  const [remainingBudget, setRemainingBudget] = useState(1500);
  const [daysUntilPaycheck, setDaysUntilPaycheck] = useState(0);
  const [extractedText, setExtractedText] = useState<string>('');
  const [aiInsights, setAiInsights] = useState<{ [monthKey: string]: string }>({});

  // Month navigation state
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());
  const [availableMonths, setAvailableMonths] = useState<Date[]>([]);

  // Insights UI state
  const [isInsightsExpanded, setIsInsightsExpanded] = useState(false);

  // Stories state
  const [stories, setStories] = useState<Story[]>([]);
  const [selectedStoryIndex, setSelectedStoryIndex] = useState(0);
  const [isStoryViewerVisible, setIsStoryViewerVisible] = useState(false);

  // Calculate days until end of month (next paycheck)
  useEffect(() => {
    const calculateDaysUntilPaycheck = () => {
      const today = new Date();
      const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      const days = Math.ceil((lastDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      setDaysUntilPaycheck(days);
    };

    calculateDaysUntilPaycheck();
    // Update daily
    const interval = setInterval(calculateDaysUntilPaycheck, 1000 * 60 * 60 * 24);
    return () => clearInterval(interval);
  }, []);

  // Load stories on mount
  useEffect(() => {
    loadStories().then(setStories);
  }, []);

  // Generate stories when spending data is available
  useEffect(() => {
    if (isDataReady && spendingCategories.length > 0 && stories.length === 0) {
      generateStories(spendingCategories, totalSpent, totalBudget).then(setStories);
    }
  }, [isDataReady, spendingCategories, totalSpent, totalBudget, stories.length]);

  const handleConnectBank = () => {
    Alert.alert('Connect Bank', 'Bank connection feature coming soon!');
  };

  const handleStoryPress = (story: Story) => {
    const index = stories.findIndex(s => s.id === story.id);
    setSelectedStoryIndex(index);
    setIsStoryViewerVisible(true);
  };

  const handleStoryViewed = (storyId: string) => {
    markStoryAsViewed(storyId);
    setStories(prev => prev.map(s => s.id === storyId ? { ...s, isNew: false } : s));
  };

  // Analyze spending for a specific month
  const analyzeMonthSpending = async (month: Date, transactionText: string) => {
    try {
      setIsAnalyzing(true);

      // Calculate exact start and end of month in local timezone
      const year = month.getFullYear();
      const monthIndex = month.getMonth();

      // First day of month at 00:00:00 local time
      const startOfMonth = new Date(year, monthIndex, 1, 0, 0, 0, 0);

      // Last day of month at 23:59:59 local time
      const lastDay = new Date(year, monthIndex + 1, 0).getDate();
      const endOfMonth = new Date(year, monthIndex, lastDay, 23, 59, 59, 999);

      // Format dates as YYYY-MM-DD in local timezone (not UTC)
      const formatLocalDate = (date: Date): string => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      };

      const startDateStr = formatLocalDate(startOfMonth);
      const endDateStr = formatLocalDate(endOfMonth);

      console.log('Analyzing spending for month:', {
        start: startDateStr,
        end: endDateStr,
        startLocal: startOfMonth.toLocaleString(),
        endLocal: endOfMonth.toLocaleString(),
      });

      const analysisResult = await analyzeSpendingFromText(
        transactionText,
        startOfMonth,
        endOfMonth,
        totalBudget,
        true // generateInsights = true
      );

      setIsAnalyzing(false);

      if (analysisResult.success && analysisResult.breakdown) {
        const spent = analysisResult.breakdown.totalSpent;
        const remaining = totalBudget - spent;

        // Save to SQLite
        const monthlyData: MonthlySpendingData = {
          year: month.getFullYear(),
          month: month.getMonth(),
          totalSpent: spent,
          totalBudget: totalBudget,
          remainingBudget: remaining,
          summary: analysisResult.breakdown.summary,
          insights: analysisResult.breakdown.insights,
          categories: analysisResult.breakdown.categories,
        };

        await saveMonthlySpending(monthlyData);

        // Store insights in state for quick access
        if (analysisResult.breakdown?.insights) {
          const monthKey = `${month.getFullYear()}-${month.getMonth()}`;
          setAiInsights(prev => ({
            ...prev,
            [monthKey]: analysisResult.breakdown!.insights!,
          }));
        }

        // Only update display state if this is the selected month
        if (
          month.getFullYear() === selectedMonth.getFullYear() &&
          month.getMonth() === selectedMonth.getMonth()
        ) {
          setSpendingCategories(analysisResult.breakdown.categories);
          setSpendingSummary(analysisResult.breakdown.summary);
          setTotalSpent(spent);
          setRemainingBudget(remaining);
          setIsDataReady(true);
        }

        console.log('✅ Month analysis complete:', {
          month: month.toLocaleString('default', { month: 'long', year: 'numeric' }),
          spent: spent,
          categories: analysisResult.breakdown.categories.length,
        });
      } else {
        console.error('Analysis failed:', analysisResult.error);
      }
    } catch (error) {
      console.error('Error analyzing month:', error);
      setIsAnalyzing(false);
    }
  };

  // Navigate to previous month
  const goToPreviousMonth = () => {
    if (!canGoPrevious()) return;

    const newMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1, 1);
    setSelectedMonth(newMonth);

    // Update display with already calculated data
    updateDisplayForMonth(newMonth);
  };

  // Navigate to next month
  const goToNextMonth = () => {
    if (!canGoNext()) return;

    const newMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 1);
    setSelectedMonth(newMonth);

    // Update display with already calculated data
    updateDisplayForMonth(newMonth);
  };

  // Update display for a month (from SQLite)
  const updateDisplayForMonth = async (month: Date) => {
    try {
      console.log('Loading data from SQLite for:', month.toLocaleString('default', { month: 'long', year: 'numeric' }));

      const data = await getMonthlySpending(month.getFullYear(), month.getMonth());

      if (data) {
        setSpendingCategories(data.categories);
        setSpendingSummary(data.summary ?? '');
        setTotalSpent(data.totalSpent);
        setRemainingBudget(data.remainingBudget);

        // Load insights if available
        if (data.insights) {
          const monthKey = `${month.getFullYear()}-${month.getMonth()}`;
          setAiInsights(prev => ({
            ...prev,
            [monthKey]: data.insights!,
          }));
        }
      } else {
        console.warn('No data found in SQLite for:', month.toLocaleString('default', { month: 'long', year: 'numeric' }));
      }
    } catch (error) {
      console.error('Error loading month data from SQLite:', error);
    }
  };

  // Check if can navigate to previous month
  const canGoPrevious = (): boolean => {
    if (availableMonths.length === 0) return false;
    const firstMonth = availableMonths[0];
    return selectedMonth > firstMonth;
  };

  // Check if can navigate to next month
  const canGoNext = (): boolean => {
    if (availableMonths.length === 0) return false;
    const lastMonth = availableMonths[availableMonths.length - 1];
    return selectedMonth < lastMonth;
  };

  // Extract available months from transaction data
  const extractAvailableMonths = (transactionText: string): Date[] => {
    const months = new Set<string>();
    const lines = transactionText.split('\n');

    console.log('=== Extracting Available Months ===');
    console.log('Total lines to process:', lines.length);

    let matchedDates = 0;
    let skippedLines = 0;

    for (const line of lines) {
      // Skip header line
      if (line.includes('Date | Description')) {
        skippedLines++;
        continue;
      }

      // Extract date from line (format: YYYY-MM-DD | ...)
      const dateMatch = line.match(/^(\d{4}-\d{2}-\d{2})/);
      if (dateMatch) {
        const dateStr = dateMatch[1];
        const date = new Date(dateStr);
        const monthKey = `${date.getFullYear()}-${date.getMonth()}`;
        months.add(monthKey);
        matchedDates++;
      } else if (line.trim()) {
        skippedLines++;
      }
    }

    console.log('Dates matched:', matchedDates);
    console.log('Lines skipped:', skippedLines);
    console.log('Unique months found:', months.size);

    // Convert to Date objects (first day of each month)
    const monthDates = Array.from(months)
      .map((key) => {
        const [year, month] = key.split('-').map(Number);
        return new Date(year, month, 1);
      })
      .sort((a, b) => a.getTime() - b.getTime());

    console.log('Month dates:', monthDates.map(d =>
      d.toLocaleString('default', { month: 'long', year: 'numeric' })
    ));

    return monthDates;
  };

  // Get budget status color based on remaining balance
  const getBudgetStatusColor = (): string => {
    if (remainingBudget < 0) {
      return Colors.semantic.danger; // Red - overspent
    } else if (remainingBudget < totalBudget * 0.2) {
      return Colors.semantic.warning; // Yellow/Amber - low balance (less than 20%)
    } else {
      return Colors.semantic.success; // Green - good balance
    }
  };

  // Parse AI insights text into bullet points
  const parseInsightsBullets = (insightsText: string): string[] => {
    // Split by lines and filter for bullet points (starting with • or -)
    const lines = insightsText.split('\n').filter(line => line.trim());
    const bullets: string[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      // Match lines starting with bullets (•, -, *, or numbers like 1.)
      if (trimmed.match(/^[•\-*]/) || trimmed.match(/^\d+\./)) {
        // Remove the bullet marker and trim
        const cleaned = trimmed.replace(/^[•\-*]\s*/, '').replace(/^\d+\.\s*/, '').trim();
        if (cleaned) {
          bullets.push(cleaned);
        }
      } else if (trimmed && bullets.length === 0) {
        // If no bullets found yet and line has content, treat entire text as bullets by sentence
        bullets.push(trimmed);
      }
    }

    return bullets.length > 0 ? bullets : [insightsText.trim()];
  };

  const handleUploadDocument = async (file: any) => {
    try {
      console.log('Starting document processing with OCR...');
      setIsAnalyzing(true);

      // Step 1: Process document (OCR + Date extraction)
      const processResult = await processDocument(
        file.uri,
        file.name,
        file.mimeType
      );

      if (!processResult.success || !processResult.text) {
        setIsAnalyzing(false);
        Alert.alert(
          'Processing Failed',
          processResult.error || 'Failed to process document'
        );
        return;
      }

      console.log('=== Index.tsx: Document Processed Successfully ===');
      console.log('Extracted text length:', processResult.text.length);
      console.log('First 100 chars:', processResult.text.substring(0, 100));
      console.log('Last 100 chars:', processResult.text.substring(processResult.text.length - 100));

      // Count lines
      const textLines = processResult.text.split('\n');
      console.log('Total lines in processResult.text:', textLines.length);
      console.log('Last line:', textLines[textLines.length - 1]);

      // Store extracted text both locally and globally
      setExtractedText(processResult.text);
      setGlobalOCRData(processResult.text);

      // Verify text was stored correctly
      console.log('Text stored in state, length should be:', processResult.text.length);

      // Step 2: Extract available months from transactions
      const months = extractAvailableMonths(processResult.text);
      setAvailableMonths(months);

      console.log('Available months:', months.map(m =>
        m.toLocaleString('default', { month: 'long', year: 'numeric' })
      ));

      // Step 3: Analyze all months in chronological order (oldest first)
      // This builds up historical context for AI insights
      console.log('Analyzing all months chronologically for historical context...');

      for (const month of months) {
        console.log('Analyzing month:', month.toLocaleString('default', { month: 'long', year: 'numeric' }));
        await analyzeMonthSpending(month, processResult.text);
      }

      // Step 4: Display the most recent month
      const mostRecentMonth = months.length > 0 ? months[months.length - 1] : new Date();
      console.log('Displaying most recent month:', mostRecentMonth);

      setSelectedMonth(mostRecentMonth);
      setIsDataReady(true);

      // Update display with the most recent month's data
      updateDisplayForMonth(mostRecentMonth);

      Alert.alert(
        'Analysis Complete!',
        `Loaded ${months.length} months of data.\n\nCurrently showing: ${mostRecentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}\n\nUse the arrows to navigate between months.`
      );
    } catch (error: any) {
      console.error('Error in handleUploadDocument:', error);
      setIsAnalyzing(false);

      // Extract detailed error information
      let errorMessage = 'An unexpected error occurred while processing the document';

      if (error.message) {
        errorMessage = error.message;
      }

      Alert.alert(
        'Error',
        errorMessage,
        [
          { text: 'OK', style: 'default' },
          {
            text: 'View Console',
            onPress: () => console.log('Full error:', error),
            style: 'cancel'
          }
        ]
      );
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting */}
        <View style={styles.greetingContainer}>
          <Text style={styles.greetingText}>Hi Mohamed</Text>
          <Text style={styles.greetingSubtext}>Here's your financial overview</Text>
        </View>

        {/* Story Bubbles */}
        {stories.length > 0 && (
          <StoryBubbles stories={stories} onStoryPress={handleStoryPress} />
        )}

        {/* Budget Display with Progress Bar */}
        <LinearGradient
          colors={['#7C3AED', '#8B5CF6']} // 135deg gradient
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.budgetSection}
        >
          <View style={styles.budgetHeader}>
            <View style={styles.budgetInfo}>
              <Text style={styles.budgetLabel}>Available Balance</Text>
              <View style={styles.budgetAmountContainer}>
                <Text style={styles.budgetCurrencySymbol}>
                  {formatCurrencyParts(remainingBudget).symbol}
                </Text>
                <Text style={styles.budgetAmount}>
                  {formatCurrencyParts(remainingBudget).amount}
                </Text>
              </View>
              <Text style={styles.budgetSubtext}>of {formatCurrency(totalBudget)} monthly budget</Text>
            </View>
            <View style={styles.paycheckCounter}>
              <Text style={styles.paycheckText}>{daysUntilPaycheck}</Text>
              <Text style={styles.paycheckLabel}>till next paycheck</Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBarContainer}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${Math.min((totalSpent / totalBudget) * 100, 100)}%` }
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {formatCurrency(totalSpent)} spent this month
          </Text>
        </LinearGradient>

        {/* Spending Breakdown with Pie Chart */}
        <BudgetCard
          totalBudget={totalBudget}
          remainingBudget={remainingBudget}
          isDataReady={isDataReady}
          categories={spendingCategories}
          spendingSummary={spendingSummary}
          selectedMonth={selectedMonth}
          canGoPrevious={canGoPrevious()}
          canGoNext={canGoNext()}
          onPreviousMonth={goToPreviousMonth}
          onNextMonth={goToNextMonth}
          isAnalyzing={isAnalyzing}
        />

        {/* AI Insights */}
        {aiInsights[`${selectedMonth.getFullYear()}-${selectedMonth.getMonth()}`] && (() => {
          const insightsText = aiInsights[`${selectedMonth.getFullYear()}-${selectedMonth.getMonth()}`];
          const bullets = parseInsightsBullets(insightsText);
          const shouldShowToggle = bullets.length > 4;
          const displayBullets = isInsightsExpanded ? bullets : bullets.slice(0, 4);

          return (
            <View style={styles.insightsContainer}>
              {/* Title with icon */}
              <View style={styles.insightsHeader}>
                <Text style={styles.insightsIcon}>💡</Text>
                <Text style={styles.insightsTitle}>Spending Insights</Text>
              </View>

              {/* Bullet points */}
              <View style={styles.insightsList}>
                {displayBullets.map((bullet, index) => (
                  <View key={index} style={styles.insightBulletContainer}>
                    <Text style={styles.insightBullet}>•</Text>
                    <Text style={styles.insightText}>{bullet}</Text>
                  </View>
                ))}
              </View>

              {/* Show more/less toggle */}
              {shouldShowToggle && (
                <TouchableOpacity
                  style={styles.showMoreButton}
                  onPress={() => setIsInsightsExpanded(!isInsightsExpanded)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.showMoreText}>
                    {isInsightsExpanded ? 'Show less' : `Show ${bullets.length - 4} more`}
                  </Text>
                  <Text style={styles.showMoreIcon}>{isInsightsExpanded ? '↑' : '↓'}</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })()}

        {/* Loading Indicator */}
        {isAnalyzing && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary[500]} />
            <Text style={styles.loadingText}>Analyzing your spending...</Text>
          </View>
        )}
      </ScrollView>

      <FloatingActionButton
        onConnectBank={handleConnectBank}
        onUploadDocument={handleUploadDocument}
      />

      {/* Story Viewer Modal */}
      <StoryViewer
        visible={isStoryViewerVisible}
        stories={stories}
        initialStoryIndex={selectedStoryIndex}
        onClose={() => setIsStoryViewerVisible(false)}
        onStoryViewed={handleStoryViewed}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.main,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 50, // Reduced from 60
    paddingBottom: 100,
  },
  greetingContainer: {
    marginHorizontal: 16, // Reduced from 20
    marginBottom: 16, // Reduced from 20
  },
  greetingText: {
    fontSize: 28, // Reduced from 32 for mobile
    fontWeight: '800',
    color: Colors.text.primary,
    letterSpacing: -1,
    marginBottom: 4,
  },
  greetingSubtext: {
    fontSize: 14, // Reduced from 15
    fontWeight: '500',
    color: Colors.text.muted,
    letterSpacing: -0.2,
  },
  budgetSection: {
    marginHorizontal: 16, // Reduced from 20
    marginBottom: 16,
    padding: 20, // Reduced from 28 for mobile
    borderRadius: 20, // Reduced from 24
    shadowColor: Colors.primary[600],
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  budgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20, // Reduced from 28
  },
  budgetInfo: {
    flex: 1,
  },
  budgetLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '600',
    marginBottom: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  budgetAmountContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  budgetCurrencySymbol: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    marginRight: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.15)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  budgetAmount: {
    fontSize: 36,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.5,
    textShadowColor: 'rgba(0, 0, 0, 0.15)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
    fontVariant: ['tabular-nums'],
  },
  budgetSubtext: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: '500',
  },
  paycheckCounter: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: 'center',
    minWidth: 75,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  paycheckText: {
    fontSize: 24,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 2,
    fontVariant: ['tabular-nums'],
  },
  paycheckLabel: {
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  progressBarContainer: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 9999, // Fully rounded
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 9999, // Fully rounded
  },
  progressText: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
    textAlign: 'center',
  },
  loadingContainer: {
    padding: 24, // Reduced from 32
    alignItems: 'center',
    backgroundColor: Colors.background.card,
    margin: 16, // Reduced from 20
    borderRadius: 20, // Reduced from 24
    shadowColor: Colors.primary[600],
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  insightsContainer: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16, // Reduced from 20
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(124, 58, 237, 0.10)',
    shadowColor: 'rgba(17, 12, 34, 0.08)',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 8,
  },
  insightsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  insightsIcon: {
    fontSize: 18,
    lineHeight: 18,
  },
  insightsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text.primary,
    letterSpacing: -0.3,
  },
  insightsList: {
    gap: 12,
  },
  insightBulletContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  insightBullet: {
    fontSize: 15,
    lineHeight: 21.75, // 15px * 1.45
    color: Colors.primary[500],
    fontWeight: '600',
    marginTop: 1,
  },
  insightText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '400',
    color: Colors.text.primary,
    lineHeight: 21.75, // 15px * 1.45
    letterSpacing: -0.2,
  },
  showMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'center',
  },
  showMoreText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary[500],
    letterSpacing: -0.2,
  },
  showMoreIcon: {
    fontSize: 14,
    color: Colors.primary[500],
    fontWeight: '600',
  },
});
