import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/Colors';
import { getAllMonthlySpending } from '@/services/monthly-spending-db';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';

export default function DevInsightsScreen() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [insights, setInsights] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [customPrompt, setCustomPrompt] = useState(`You are a high-energy, sharp-tongued financial analyst with a modern, emoji-friendly tone. You analyze spending with personality — confident, observant, and occasionally humorous, but not trying too hard to be funny. Use emojis naturally to emphasize points (up to 6 emojis if they genuinely add flair).

Output Style:
- **3 to 6 bullet points**
- Fast, sharp observations — like commentary, not paragraphs.
- Mix real financial insight with occasional playful attitude.
- Not every bullet needs humor, but energy should stay high.
- Only make jokes when they fit — no forced punchlines.
- Bullet points can include emojis anywhere if it boosts tone 😎💸

Content Requirements:
- Compare this month to previous months to detect patterns or changes.
- Mention biggest spending area and whether it's consistent or spiking.
- Call out any repeating habits (e.g., endless micro-transactions, recurring merchants like Amazon, coffee, Klarna, etc.).
- Highlight one or two smart behaviors or improvements if they exist.
- Give 1 quick actionable nudge if needed (but keep it light, not lecture-y).

Tone:
- Modern, confident, hype energy.
- Examples of allowed style:
  • "Transport costs dropped — staying in is the new self-care 🚪"
  • "Amazon hits again... at this point it's basically rent."
  • "Food spending steady — carbs remain undefeated 🍞"
- Absolutely no intros like "Here is your analysis" and no conclusions like "Hope this helps."
- Just bullet points. Clean. Energetic.`);

  React.useEffect(() => {
    loadAvailableMonths();
  }, []);

  const loadAvailableMonths = async () => {
    try {
      const allData = await getAllMonthlySpending();
      const months = allData.map(
        (data) =>
          `${new Date(data.year, data.month).toLocaleString('default', { month: 'long', year: 'numeric' })}|${data.year}-${data.month}`
      );
      setAvailableMonths(months);
      if (months.length > 0) {
        setSelectedMonth(months[0]);
      }
    } catch (error) {
      console.error('Error loading months:', error);
    }
  };

  const handleGenerateInsights = async () => {
    if (!selectedMonth) {
      Alert.alert('Error', 'Please select a month');
      return;
    }

    try {
      setIsGenerating(true);
      setInsights('');

      // Load all historical data
      const allData = await getAllMonthlySpending();

      if (allData.length === 0) {
        Alert.alert('No Data', 'No spending data available');
        setIsGenerating(false);
        return;
      }

      // Get selected month data
      const [_, monthKey] = selectedMonth.split('|');
      const [year, month] = monthKey.split('-').map(Number);
      const currentData = allData.find((d) => d.year === year && d.month === month);

      if (!currentData) {
        Alert.alert('Error', 'Selected month data not found');
        setIsGenerating(false);
        return;
      }

      // Build historical context
      const historicalData = allData
        .map((data) => {
          const categoryList = data.categories
            .map((cat) => `  - ${cat.category}: €${cat.amount.toFixed(2)} (${cat.percentage.toFixed(1)}%)`)
            .join('\n');

          const monthName = new Date(data.year, data.month).toLocaleString('default', {
            month: 'long',
            year: 'numeric',
          });

          return `Month: ${monthName}
Total Spent: €${data.totalSpent.toFixed(2)}
Budget: €${data.totalBudget}
Categories:
${categoryList}`;
        })
        .join('\n\n---\n\n');

      const monthName = new Date(year, month).toLocaleString('default', {
        month: 'long',
        year: 'numeric',
      });

      // Use custom prompt with variables
      const finalPrompt = customPrompt
        .replace(/\$\{monthName\}/g, monthName)
        .replace(/\$\{historicalData\}/g, historicalData);

      console.log('📝 Generating insights with custom prompt...');
      console.log('Historical data length:', historicalData.length);

      const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY || '';
      if (!OPENAI_API_KEY) {
        Alert.alert('Error', 'OpenAI API key not found in environment');
        setIsGenerating(false);
        return;
      }

      const openai = createOpenAI({
        apiKey: OPENAI_API_KEY,
      });

      const result = await generateText({
        model: openai('gpt-4o-mini'),
        prompt: finalPrompt,
      });

      setInsights(result.text);
      setIsGenerating(false);
    } catch (error) {
      console.error('Error generating insights:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Unknown error');
      setIsGenerating(false);
    }
  };

  const handleResetPrompt = () => {
    Alert.alert('Reset Prompt', 'Reset to default prompt?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: () => {
          setCustomPrompt(`You are a high-energy, sharp-tongued financial analyst with a modern, emoji-friendly tone. You analyze spending with personality — confident, observant, and occasionally humorous, but not trying too hard to be funny. Use emojis naturally to emphasize points (up to 6 emojis if they genuinely add flair).

Output Style:
- **3 to 6 bullet points**
- Fast, sharp observations — like commentary, not paragraphs.
- Mix real financial insight with occasional playful attitude.
- Not every bullet needs humor, but energy should stay high.
- Only make jokes when they fit — no forced punchlines.
- Bullet points can include emojis anywhere if it boosts tone 😎💸

Content Requirements:
- Compare this month to previous months to detect patterns or changes.
- Mention biggest spending area and whether it's consistent or spiking.
- Call out any repeating habits (e.g., endless micro-transactions, recurring merchants like Amazon, coffee, Klarna, etc.).
- Highlight one or two smart behaviors or improvements if they exist.
- Give 1 quick actionable nudge if needed (but keep it light, not lecture-y).

Tone:
- Modern, confident, hype energy.
- Examples of allowed style:
  • "Transport costs dropped — staying in is the new self-care 🚪"
  • "Amazon hits again... at this point it's basically rent."
  • "Food spending steady — carbs remain undefeated 🍞"
- Absolutely no intros like "Here is your analysis" and no conclusions like "Hope this helps."
- Just bullet points. Clean. Energetic.`);
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>AI Insights Dev Tool</Text>
          <Text style={styles.subtitle}>Test and iterate on AI prompt for spending insights</Text>
        </View>

        {/* Month Selector */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Month</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.monthScroll}>
            {availableMonths.map((month) => {
              const [display, _] = month.split('|');
              return (
                <TouchableOpacity
                  key={month}
                  style={[styles.monthChip, selectedMonth === month && styles.monthChipSelected]}
                  onPress={() => setSelectedMonth(month)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.monthChipText,
                      selectedMonth === month && styles.monthChipTextSelected,
                    ]}
                  >
                    {display}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Prompt Editor */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Custom Prompt</Text>
            <TouchableOpacity onPress={handleResetPrompt} activeOpacity={0.7}>
              <Text style={styles.resetButton}>Reset</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.helperText}>
            Use {'${monthName}'} and {'${historicalData}'} as placeholders
          </Text>
          <TextInput
            style={styles.promptInput}
            value={customPrompt}
            onChangeText={setCustomPrompt}
            multiline
            numberOfLines={15}
            textAlignVertical="top"
            placeholder="Enter your custom prompt..."
            placeholderTextColor={Colors.text.muted}
          />
        </View>

        {/* Generate Button */}
        <TouchableOpacity
          style={[styles.generateButton, isGenerating && styles.generateButtonDisabled]}
          onPress={handleGenerateInsights}
          disabled={isGenerating}
          activeOpacity={0.7}
        >
          {isGenerating ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.generateButtonText}>Generate AI Insights</Text>
          )}
        </TouchableOpacity>

        {/* Generated Insights */}
        {insights && (
          <View style={styles.insightsSection}>
            <Text style={styles.sectionTitle}>Generated Insights</Text>
            <View style={styles.insightsCard}>
              <Text style={styles.insightsText}>{insights}</Text>
            </View>
          </View>
        )}

        {/* Instructions */}
        <View style={styles.instructionsSection}>
          <Text style={styles.instructionsTitle}>How to Use</Text>
          <Text style={styles.instructionsText}>
            1. Select a month with spending data{'\n'}
            2. Edit the prompt to test different styles and tones{'\n'}
            3. Use {'${monthName}'} for current month name{'\n'}
            4. Use {'${historicalData}'} for all historical data{'\n'}
            5. Click "Generate AI Insights" to see results{'\n'}
            6. Iterate until you find the perfect prompt!
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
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
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.text.primary,
    marginBottom: 8,
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.text.muted,
    fontWeight: '500',
  },
  section: {
    backgroundColor: Colors.background.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: 12,
    letterSpacing: -0.5,
  },
  resetButton: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary[500],
  },
  helperText: {
    fontSize: 12,
    color: Colors.text.muted,
    marginBottom: 12,
    fontStyle: 'italic',
  },
  monthScroll: {
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  monthChip: {
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 8,
  },
  monthChipSelected: {
    backgroundColor: Colors.primary[500],
  },
  monthChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary[600],
  },
  monthChipTextSelected: {
    color: '#FFFFFF',
  },
  promptInput: {
    backgroundColor: '#F5F3FF',
    borderRadius: 12,
    padding: 16,
    fontSize: 13,
    fontFamily: 'monospace',
    color: Colors.text.primary,
    minHeight: 300,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  generateButton: {
    backgroundColor: Colors.primary[500],
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: Colors.primary[600],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  generateButtonDisabled: {
    opacity: 0.6,
  },
  generateButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  insightsSection: {
    marginBottom: 20,
  },
  insightsCard: {
    backgroundColor: Colors.background.card,
    borderRadius: 12,
    padding: 20,
    borderWidth: 2,
    borderColor: Colors.primary[200],
  },
  insightsText: {
    fontSize: 15,
    fontWeight: '400',
    color: Colors.text.primary,
    lineHeight: 24,
  },
  instructionsSection: {
    backgroundColor: '#FFF9E6',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FFD666',
  },
  instructionsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#8B6914',
    marginBottom: 8,
  },
  instructionsText: {
    fontSize: 13,
    fontWeight: '400',
    color: '#8B6914',
    lineHeight: 20,
  },
});
