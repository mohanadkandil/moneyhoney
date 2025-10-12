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
import { generateStories } from '@/services/story-generator';
import type { SpendingCategory } from '@/services/spending-analyzer-ocr';
import { getMonthlySpending } from '@/services/monthly-spending-db';
import { StoryBubbles, type Story } from '@/components/story-bubbles';
import { StoryViewer } from '@/components/story-viewer';

export default function DevStoriesScreen() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [stories, setStories] = useState<Story[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [spendingData, setSpendingData] = useState<{
    totalSpent: number;
    totalBudget: number;
    categories: SpendingCategory[];
  } | null>(null);
  const [selectedStoryIndex, setSelectedStoryIndex] = useState(0);
  const [isStoryViewerVisible, setIsStoryViewerVisible] = useState(false);

  // Date input fields
  const [yearInput, setYearInput] = useState(new Date().getFullYear().toString());
  const [monthInput, setMonthInput] = useState((new Date().getMonth() + 1).toString());

  const handleGenerateStories = async () => {
    try {
      const year = parseInt(yearInput);
      const month = parseInt(monthInput) - 1; // Convert to 0-indexed

      if (isNaN(year) || isNaN(month) || month < 0 || month > 11) {
        Alert.alert('Invalid Date', 'Please enter a valid year and month (1-12)');
        return;
      }

      setIsGenerating(true);
      setStories([]);
      setSpendingData(null);

      // Load spending data for the selected month
      console.log(`📅 Loading data for ${year}-${month}...`);
      const monthlyData = await getMonthlySpending(year, month);

      if (!monthlyData) {
        Alert.alert(
          'No Data',
          `No spending data found for ${new Date(year, month).toLocaleString('default', { month: 'long', year: 'numeric' })}`
        );
        setIsGenerating(false);
        return;
      }

      setSpendingData({
        totalSpent: monthlyData.totalSpent,
        totalBudget: monthlyData.totalBudget,
        categories: monthlyData.categories,
      });

      // Generate stories
      console.log('🤖 Generating stories...');
      const generatedStories = await generateStories(
        monthlyData.categories,
        monthlyData.totalSpent,
        monthlyData.totalBudget
      );

      setStories(generatedStories);
      setIsGenerating(false);

      if (generatedStories.length === 0) {
        Alert.alert('Generation Failed', 'No stories were generated. Check console logs.');
      }
    } catch (error) {
      console.error('Error generating stories:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Unknown error');
      setIsGenerating(false);
    }
  };

  const handleStoryPress = (story: Story) => {
    const index = stories.findIndex(s => s.id === story.id);
    setSelectedStoryIndex(index);
    setIsStoryViewerVisible(true);
  };

  const handleQuickMonth = (offset: number) => {
    const date = new Date();
    date.setMonth(date.getMonth() + offset);
    setYearInput(date.getFullYear().toString());
    setMonthInput((date.getMonth() + 1).toString());
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Story Generator Dev Tool</Text>
          <Text style={styles.subtitle}>Generate and preview AI stories for any month</Text>
        </View>

        {/* Date Picker */}
        <View style={styles.dateSection}>
          <Text style={styles.sectionTitle}>Select Month</Text>

          <View style={styles.dateInputRow}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Year</Text>
              <TextInput
                style={styles.input}
                value={yearInput}
                onChangeText={setYearInput}
                keyboardType="number-pad"
                placeholder="2025"
                placeholderTextColor={Colors.text.muted}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Month (1-12)</Text>
              <TextInput
                style={styles.input}
                value={monthInput}
                onChangeText={setMonthInput}
                keyboardType="number-pad"
                placeholder="10"
                placeholderTextColor={Colors.text.muted}
              />
            </View>
          </View>

          {/* Quick Select Buttons */}
          <View style={styles.quickSelectRow}>
            <TouchableOpacity
              style={styles.quickButton}
              onPress={() => handleQuickMonth(-1)}
              activeOpacity={0.7}
            >
              <Text style={styles.quickButtonText}>Last Month</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickButton, styles.quickButtonPrimary]}
              onPress={() => handleQuickMonth(0)}
              activeOpacity={0.7}
            >
              <Text style={[styles.quickButtonText, styles.quickButtonTextPrimary]}>
                This Month
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickButton}
              onPress={() => handleQuickMonth(1)}
              activeOpacity={0.7}
            >
              <Text style={styles.quickButtonText}>Next Month</Text>
            </TouchableOpacity>
          </View>

          {/* Generate Button */}
          <TouchableOpacity
            style={[styles.generateButton, isGenerating && styles.generateButtonDisabled]}
            onPress={handleGenerateStories}
            disabled={isGenerating}
            activeOpacity={0.7}
          >
            {isGenerating ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.generateButtonText}>Generate Stories</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Spending Data Preview */}
        {spendingData && (
          <View style={styles.dataSection}>
            <Text style={styles.sectionTitle}>Spending Data</Text>
            <View style={styles.dataCard}>
              <View style={styles.dataRow}>
                <Text style={styles.dataLabel}>Total Spent:</Text>
                <Text style={styles.dataValue}>€{spendingData.totalSpent.toFixed(2)}</Text>
              </View>
              <View style={styles.dataRow}>
                <Text style={styles.dataLabel}>Budget:</Text>
                <Text style={styles.dataValue}>€{spendingData.totalBudget.toFixed(2)}</Text>
              </View>
              <View style={styles.dataRow}>
                <Text style={styles.dataLabel}>Categories:</Text>
                <Text style={styles.dataValue}>{spendingData.categories.length}</Text>
              </View>
            </View>

            <View style={styles.categoriesList}>
              {spendingData.categories.map((cat, index) => (
                <View key={index} style={styles.categoryItem}>
                  <View style={[styles.categoryDot, { backgroundColor: cat.color }]} />
                  <Text style={styles.categoryName}>{cat.category}</Text>
                  <Text style={styles.categoryAmount}>
                    €{cat.amount.toFixed(0)} ({cat.percentage.toFixed(1)}%)
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Generated Stories */}
        {stories.length > 0 && (
          <View style={styles.storiesSection}>
            <Text style={styles.sectionTitle}>Generated Stories ({stories.length})</Text>

            <StoryBubbles stories={stories} onStoryPress={handleStoryPress} />

            {/* Story Details */}
            <View style={styles.storyDetailsList}>
              {stories.map((story, index) => (
                <TouchableOpacity
                  key={story.id}
                  style={styles.storyDetailCard}
                  onPress={() => handleStoryPress(story)}
                  activeOpacity={0.7}
                >
                  <View style={styles.storyDetailHeader}>
                    <Text style={styles.storyEmoji}>{story.emoji}</Text>
                    <Text style={styles.storyTitle}>{story.title}</Text>
                  </View>
                  <Text style={styles.storySummary}>{story.summary}</Text>
                  <View style={styles.storyMeta}>
                    <View style={styles.gradientPreview}>
                      {story.gradient.map((color, i) => (
                        <View
                          key={i}
                          style={[styles.gradientColor, { backgroundColor: color }]}
                        />
                      ))}
                    </View>
                    {story.isNew && (
                      <View style={styles.newBadge}>
                        <Text style={styles.newBadgeText}>NEW</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Instructions */}
        <View style={styles.instructionsSection}>
          <Text style={styles.instructionsTitle}>How to Use</Text>
          <Text style={styles.instructionsText}>
            1. Enter a year and month (or use quick select buttons){'\n'}
            2. Click "Generate Stories" to create AI stories{'\n'}
            3. Stories are generated from spending data in SQLite{'\n'}
            4. Tap a story to view it in full screen{'\n'}
            5. Use this to test different months and iterate on prompts
          </Text>
        </View>
      </ScrollView>

      {/* Story Viewer Modal */}
      <StoryViewer
        visible={isStoryViewerVisible}
        stories={stories}
        initialStoryIndex={selectedStoryIndex}
        onClose={() => setIsStoryViewerVisible(false)}
        onStoryViewed={() => {}}
      />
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
  dateSection: {
    backgroundColor: Colors.background.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  dateInputRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  inputGroup: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text.muted,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: '#F5F3FF',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  quickSelectRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  quickButton: {
    flex: 1,
    backgroundColor: '#F5F3FF',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  quickButtonPrimary: {
    backgroundColor: Colors.primary[500],
  },
  quickButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary[600],
  },
  quickButtonTextPrimary: {
    color: '#FFFFFF',
  },
  generateButton: {
    backgroundColor: Colors.primary[500],
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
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
  dataSection: {
    backgroundColor: Colors.background.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  dataCard: {
    backgroundColor: '#F5F3FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dataLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.muted,
  },
  dataValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  categoriesList: {
    gap: 10,
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  categoryName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  categoryAmount: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text.muted,
  },
  storiesSection: {
    marginBottom: 20,
  },
  storyDetailsList: {
    marginTop: 20,
    gap: 12,
  },
  storyDetailCard: {
    backgroundColor: Colors.background.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(124, 58, 237, 0.1)',
  },
  storyDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  storyEmoji: {
    fontSize: 24,
  },
  storyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text.primary,
    flex: 1,
  },
  storySummary: {
    fontSize: 14,
    fontWeight: '400',
    color: Colors.text.primary,
    lineHeight: 20,
    marginBottom: 12,
  },
  storyMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gradientPreview: {
    flexDirection: 'row',
    gap: 4,
  },
  gradientColor: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  newBadge: {
    backgroundColor: Colors.primary[500],
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  newBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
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
