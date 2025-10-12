import { GoogleGenerativeAI } from '@google/generative-ai';
import type { Story } from '@/components/story-bubbles';
import type { SpendingCategory } from './spending-analyzer-ocr';
import {
  saveStories as saveStoriesToDB,
  loadStories as loadStoriesFromDB,
  markStoryAsViewed as markStoryAsViewedInDB,
  clearStories as clearStoriesFromDB,
  shouldGenerateNewStories as shouldGenerateNewStoriesFromDB,
  setLastStoryGeneration,
} from './stories-db';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);


// Story templates with emojis and gradients
const STORY_TEMPLATES = [
  {
    type: 'spending_insight',
    emoji: '📊',
    gradient: ['#7C3AED', '#A78BFA'],
    titlePrefix: 'Spending',
  },
  {
    type: 'saving_tip',
    emoji: '💰',
    gradient: ['#10B981', '#34D399'],
    titlePrefix: 'Savings',
  },
  {
    type: 'budget_alert',
    emoji: '⚠️',
    gradient: ['#F59E0B', '#FBBF24'],
    titlePrefix: 'Alert',
  },
  {
    type: 'achievement',
    emoji: '🎉',
    gradient: ['#EC4899', '#F472B6'],
    titlePrefix: 'Win',
  },
  {
    type: 'category_breakdown',
    emoji: '🔍',
    gradient: ['#06B6D4', '#22D3EE'],
    titlePrefix: 'Analysis',
  },
];

/**
 * Generate AI-powered financial stories based on spending data
 */
export async function generateStories(
  categories: SpendingCategory[],
  totalSpent: number,
  totalBudget: number
): Promise<Story[]> {
  try {
    console.log('🤖 Generating AI stories from spending data...');

    if (!GEMINI_API_KEY) {
      console.warn('Gemini API key not configured');
      return [];
    }

    if (!categories || categories.length === 0) {
      console.log('No spending data available for story generation');
      return [];
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

    // Prepare spending summary for AI
    const spendingPercentage = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
    const remainingBudget = totalBudget - totalSpent;

    const categorySummary = categories
      .map(cat => `- ${cat.category}: €${cat.amount.toFixed(2)} (${cat.percentage.toFixed(1)}%)`)
      .join('\n');

    const prompt = `You are a personal finance advisor creating brief, engaging financial insights.

Current Financial Snapshot:
- Total Budget: €${totalBudget.toFixed(2)}
- Total Spent: €${totalSpent.toFixed(2)} (${spendingPercentage.toFixed(1)}%)
- Remaining: €${remainingBudget.toFixed(2)}

Spending by Category:
${categorySummary}

Generate exactly 5 unique financial insights/stories. Each story should be:
1. Brief and actionable (1-2 sentences max)
2. Specific to their actual spending patterns
3. Encouraging but realistic
4. Different types: insights, tips, alerts, achievements, or analysis

Return ONLY a JSON array of 5 objects with this exact structure:
[
  {
    "type": "spending_insight" | "saving_tip" | "budget_alert" | "achievement" | "category_breakdown",
    "title": "Short Title (2-3 words)",
    "summary": "Brief insight or tip (1-2 sentences, max 120 characters)"
  }
]

Focus on their highest spending categories. Be specific with amounts and percentages when relevant.

Rules:
- Return ONLY valid JSON array, no markdown, no explanations
- Summaries must be under 120 characters
- Titles must be 2-3 words max
- Make it personal and actionable`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    console.log('Raw AI response:', responseText.substring(0, 200));

    // Parse JSON response
    let aiStories;
    try {
      // Try to extract JSON from markdown code blocks
      const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/) ||
                       responseText.match(/\[[\s\S]*\]/);

      const jsonText = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : responseText;
      aiStories = JSON.parse(jsonText.trim());
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      console.log('Response text:', responseText);
      return [];
    }

    // Transform AI stories into Story objects
    const stories: Story[] = aiStories.map((aiStory: any, index: number) => {
      const template = STORY_TEMPLATES.find(t => t.type === aiStory.type) || STORY_TEMPLATES[0];

      return {
        id: `story_${Date.now()}_${index}`,
        title: aiStory.title,
        emoji: template.emoji,
        gradient: template.gradient,
        isNew: true,
        summary: aiStory.summary,
        timestamp: new Date(),
      };
    });

    console.log(`✅ Generated ${stories.length} AI stories`);

    // Save stories to SQLite
    await saveStoriesToDB(stories);

    // Update last generation timestamp
    await setLastStoryGeneration(new Date());

    return stories;
  } catch (error) {
    console.error('Error generating stories:', error);
    return [];
  }
}

/**
 * Load stories from SQLite
 */
export async function loadStories(): Promise<Story[]> {
  return loadStoriesFromDB();
}

/**
 * Mark a story as viewed
 */
export async function markStoryAsViewed(storyId: string): Promise<void> {
  return markStoryAsViewedInDB(storyId);
}

/**
 * Check if we should generate new stories (every 24 hours)
 */
export async function shouldGenerateNewStories(): Promise<boolean> {
  return shouldGenerateNewStoriesFromDB();
}

/**
 * Clear all stories from SQLite
 */
export async function clearStories(): Promise<void> {
  return clearStoriesFromDB();
}
