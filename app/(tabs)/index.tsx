import { useState, useEffect } from 'react';
import { StyleSheet, View, Alert, ScrollView, Text, ActivityIndicator, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FloatingActionButton } from '@/components/floating-action-button';
import { processDocument } from '@/services/document-processor';
import { BudgetCard } from '@/components/budget-card';
import { analyzeSpendingFromText, type SpendingCategory } from '@/services/spending-analyzer-ocr';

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

  // Month navigation state
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());
  const [availableMonths, setAvailableMonths] = useState<Date[]>([]);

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

  const handleConnectBank = () => {
    Alert.alert('Connect Bank', 'Bank connection feature coming soon!');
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
        endOfMonth
      );

      setIsAnalyzing(false);

      if (analysisResult.success && analysisResult.breakdown) {
        const spent = analysisResult.breakdown.totalSpent;
        const remaining = totalBudget - spent;

        setSpendingCategories(analysisResult.breakdown.categories);
        setSpendingSummary(analysisResult.breakdown.summary);
        setTotalSpent(spent);
        setRemainingBudget(remaining);
        setIsDataReady(true);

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
    if (extractedText) {
      analyzeMonthSpending(newMonth, extractedText);
    }
  };

  // Navigate to next month
  const goToNextMonth = () => {
    if (!canGoNext()) return;

    const newMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 1);
    setSelectedMonth(newMonth);
    if (extractedText) {
      analyzeMonthSpending(newMonth, extractedText);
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

      // Store extracted text
      setExtractedText(processResult.text);

      // Verify text was stored correctly
      console.log('Text stored in state, length should be:', processResult.text.length);

      // Step 2: Extract available months from transactions
      const months = extractAvailableMonths(processResult.text);
      setAvailableMonths(months);

      console.log('Available months:', months.map(m =>
        m.toLocaleString('default', { month: 'long', year: 'numeric' })
      ));

      // Step 3: Start with the most recent month from the extracted data
      const monthToAnalyze = months.length > 0 ? months[months.length - 1] : new Date();
      console.log('Starting with most recent month:', monthToAnalyze);

      setSelectedMonth(monthToAnalyze);

      // Step 4: Analyze spending for the selected month
      console.log('Analyzing spending for selected month with ChatGPT...');
      await analyzeMonthSpending(monthToAnalyze, processResult.text);

      Alert.alert(
        'Analysis Complete!',
        `Loaded ${months.length} months of data.\n\nCurrently showing: ${monthToAnalyze.toLocaleString('default', { month: 'long', year: 'numeric' })}\n\nUse the arrows to navigate between months.`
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

        {/* Budget Display with Progress Bar */}
        <LinearGradient
          colors={['#6B46C1', '#805AD5', '#9F7AEA']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.budgetSection}
        >
          <View style={styles.budgetHeader}>
            <View style={styles.budgetInfo}>
              <Text style={styles.budgetLabel}>Available Balance</Text>
              <Text style={styles.budgetAmount}>${remainingBudget.toFixed(2)}</Text>
              <Text style={styles.budgetSubtext}>of ${totalBudget.toFixed(2)} monthly budget</Text>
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
                { width: `${(totalSpent / totalBudget) * 100}%` }
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            ${totalSpent.toFixed(2)} spent this month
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

        {/* OCR Debug Data */}
        {extractedText && (
          <View style={styles.debugContainer}>
            <Text style={styles.debugTitle}>Extracted Transactions</Text>
            <Text style={styles.debugHelper}>
              Format: Date | Description | Amount | Balance
            </Text>
            <ScrollView
              style={styles.debugContent}
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={true}
            >
              <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                <Text style={styles.debugText}>
                  {extractedText}
                </Text>
              </ScrollView>
            </ScrollView>
          </View>
        )}

        {/* Loading Indicator */}
        {isAnalyzing && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#805AD5" />
            <Text style={styles.loadingText}>Analyzing your spending...</Text>
          </View>
        )}
      </ScrollView>

      <FloatingActionButton
        onConnectBank={handleConnectBank}
        onUploadDocument={handleUploadDocument}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9F7FF',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 60,
    paddingBottom: 100,
  },
  greetingContainer: {
    marginHorizontal: 20,
    marginBottom: 20,
  },
  greetingText: {
    fontSize: 32,
    fontWeight: '800',
    color: '#1A1A1A',
    letterSpacing: -1,
    marginBottom: 4,
  },
  greetingSubtext: {
    fontSize: 15,
    fontWeight: '500',
    color: '#6B7280',
    letterSpacing: -0.2,
  },
  budgetSection: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 28,
    borderRadius: 24,
    shadowColor: '#6B46C1',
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
    marginBottom: 28,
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
  budgetAmount: {
    fontSize: 56,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
    letterSpacing: -2,
    textShadowColor: 'rgba(0, 0, 0, 0.15)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  budgetSubtext: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: '500',
  },
  paycheckCounter: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    minWidth: 75,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  paycheckText: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  paycheckLabel: {
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '700',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  progressBarContainer: {
    width: '100%',
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
    shadowColor: '#FFFFFF',
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  progressText: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
    textAlign: 'center',
  },
  loadingContainer: {
    padding: 32,
    alignItems: 'center',
    backgroundColor: 'rgba(249, 247, 255, 0.6)',
    margin: 20,
    borderRadius: 24,
    shadowColor: '#6B46C1',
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
    color: '#1A1A1A',
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  debugContainer: {
    backgroundColor: 'rgba(249, 247, 255, 0.6)',
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 20,
    borderRadius: 24,
    shadowColor: '#6B46C1',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  debugTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  debugSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  debugHelper: {
    fontSize: 11,
    fontWeight: '500',
    color: '#999',
    fontStyle: 'italic',
    marginBottom: 12,
  },
  debugContent: {
    maxHeight: 400,
    minHeight: 200,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#FAFAFA',
  },
  debugText: {
    fontSize: 11,
    color: '#2A2A2A',
    fontFamily: 'monospace',
    lineHeight: 20,
  },
});
