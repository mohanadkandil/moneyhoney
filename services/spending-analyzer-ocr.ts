import { createOpenAI } from '@ai-sdk/openai';
import { generateObject } from 'ai';
import { z } from 'zod';

const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY || '';

if (!OPENAI_API_KEY) {
  console.warn('OpenAI API key not found. Please set EXPO_PUBLIC_OPENAI_API_KEY in .env');
}

// Initialize OpenAI
const openai = createOpenAI({
  apiKey: OPENAI_API_KEY,
});

// Define the schema for spending categories
const SpendingCategorySchema = z.object({
  category: z.string().describe('The spending category name (e.g., Food, Transportation, Entertainment)'),
  amount: z.number().describe('The total amount spent in this category'),
  color: z.string().describe('Hex color code for this category'),
  percentage: z.number().describe('Percentage of total spending'),
});

const SpendingBreakdownSchema = z.object({
  categories: z.array(SpendingCategorySchema).describe('Array of spending categories with amounts'),
  totalSpent: z.number().describe('Total amount spent across all categories'),
  summary: z.string().describe('Brief summary of spending patterns'),
});

export type SpendingCategory = z.infer<typeof SpendingCategorySchema>;
export type SpendingBreakdown = z.infer<typeof SpendingBreakdownSchema>;

/**
 * Analyze extracted document text to categorize spending
 */
export async function analyzeSpendingFromText(
  documentText: string,
  startDate?: Date,
  endDate?: Date
): Promise<{ success: boolean; breakdown?: SpendingBreakdown; error?: string }> {
  try {
    console.log('=== Analyzing Spending with AI ===');
    if (startDate && endDate) {
      console.log('Date range:', startDate.toISOString(), 'to', endDate.toISOString());
    }

    if (!OPENAI_API_KEY) {
      throw new Error('OpenAI API key is not configured');
    }

    // Build AI prompt with date filtering if provided
    let aiPrompt = `You are analyzing financial transactions. Follow these steps:

STEP 1 - IDENTIFY EXPENSES:
- Look at each transaction line
- Only count NEGATIVE amounts as expenses (positive = income, ignore these)
- Convert negative amounts to positive numbers (e.g., "-30.93" becomes 30.93)
- Sum ALL expense amounts to get totalSpent

STEP 2 - CATEGORIZE:
- Group expenses into categories: Housing, Food & Dining, Transportation, Shopping, Entertainment, Subscriptions, Insurance, Healthcare, Utilities, etc.
- Sum the amounts for each category
- Verify: sum of all category amounts MUST equal totalSpent

STEP 3 - CALCULATE PERCENTAGES:
- For each category: percentage = (category amount / totalSpent) × 100
- Verify: percentages must sum to 100%

STEP 4 - ASSIGN COLORS:
- Use ONLY these colors (one per category, all different): #9F7AEA, #8B5CF6, #7C3AED, #6D28D9, #805AD5, #6B46C1, #667EEA, #5B7CD1, #8FA9D6, #A78BFA, #C4B5FD, #DDD6FE

STEP 5 - WRITE SUMMARY:
- Brief 1-2 sentence summary of spending patterns

Transaction data format:
Date | Description | Amount | Balance

IMPORTANT: Return actual data values, not a schema definition.`;

    if (startDate && endDate) {
      // Format dates in local timezone (not UTC) to match transaction data
      const formatLocalDate = (date: Date): string => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      };

      const startStr = formatLocalDate(startDate);
      const endStr = formatLocalDate(endDate);

      console.log('=== Date Range for ChatGPT ===');
      console.log('Start date:', startStr, '(first day of month at 00:00:00)');
      console.log('End date:', endStr, '(last day of month at 23:59:59)');
      console.log('Start date (Local):', startDate.toLocaleString());
      console.log('End date (Local):', endDate.toLocaleString());

      aiPrompt += `\n\nCRITICAL INSTRUCTION: Only analyze transactions with dates from ${startStr} to ${endStr} (INCLUSIVE on both ends). Completely ignore and exclude any transactions with dates outside this date range. Check the date of each transaction carefully and filter out any that don't fall within this period.`;
    }

    aiPrompt += `

Transaction data:
${documentText}`;

    // Log what we're sending to ChatGPT
    console.log('=== Data Being Sent to ChatGPT ===');
    console.log('Total text length:', documentText.length, 'characters');
    const lines = documentText.split('\n');
    console.log('Total lines:', lines.length);
    console.log('First 5 lines:');
    lines.slice(0, 5).forEach((line, idx) => console.log(`  ${idx}: ${line}`));
    console.log('Last 5 lines:');
    lines.slice(-5).forEach((line, idx) => console.log(`  ${lines.length - 5 + idx}: ${line}`));

    // Count transactions by month and check if date range has data
    const monthCounts: { [key: string]: number } = {};
    let transactionsInRange = 0;

    for (const line of lines) {
      const dateMatch = line.match(/^(\d{4}-\d{2}-\d{2})/);
      if (dateMatch) {
        const dateStr = dateMatch[1];
        const yearMonth = dateStr.substring(0, 7);
        monthCounts[yearMonth] = (monthCounts[yearMonth] || 0) + 1;

        // Check if this transaction is in the requested date range
        if (startDate && endDate) {
          const formatLocalDate = (date: Date): string => {
            const y = date.getFullYear();
            const m = String(date.getMonth() + 1).padStart(2, '0');
            const d = String(date.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
          };
          const startStr = formatLocalDate(startDate);
          const endStr = formatLocalDate(endDate);

          if (dateStr >= startStr && dateStr <= endStr) {
            transactionsInRange++;
          }
        }
      }
    }

    console.log('Transactions by month:', monthCounts);

    if (startDate && endDate) {
      console.log(`⚠️ Transactions in requested date range: ${transactionsInRange}`);

      if (transactionsInRange === 0) {
        console.error('❌ NO TRANSACTIONS found in the requested date range!');
        console.error('Available months:', Object.keys(monthCounts).join(', '));
        return {
          success: false,
          error: `No transactions found in the requested date range. Available months: ${Object.keys(monthCounts).join(', ')}`,
        };
      }
    }

    aiPrompt += `

Important:
- Use common spending categories
- ONLY use colors from this gradient palette (desaturated purple/blue tones):
  * #9F7AEA (light purple)
  * #8B5CF6 (medium purple)
  * #7C3AED (vivid purple)
  * #6D28D9 (deep purple)
  * #805AD5 (purple)
  * #6B46C1 (dark purple)
  * #667EEA (periwinkle)
  * #5B7CD1 (blue-purple)
  * #8FA9D6 (soft blue)
  * #A78BFA (lavender)
  * #C4B5FD (pale lavender)
  * #DDD6FE (very pale lavender)
- Each category should have a DIFFERENT color from the palette
- Percentages should add up to 100%
- Be specific about the spending patterns in the summary
- Focus on negative amounts as expenses
- Ignore positive amounts unless they are refunds
- Use the absolute value of negative amounts for spending calculations`;

    // Use OpenAI to analyze the text and extract spending categories
    try {
      console.log('🤖 Calling GPT-4o model...');

      const result = await generateObject({
        model: openai('gpt-4o'),
        schema: SpendingBreakdownSchema,
        prompt: aiPrompt,
      });

      console.log('✅ Analysis complete');

      // Log the model's reasoning process if available
      if (result.response) {
        console.log('=== MODEL REASONING PROCESS ===');

        // Log usage information
        if (result.usage) {
          console.log('Token usage:', result.usage);
        }

        // Try to access reasoning tokens (o1 models provide this)
        const response = result.response as any;
        if (response.messages) {
          console.log('Messages:', response.messages);
        }

        // Log raw response data
        console.log('Raw response data:', JSON.stringify(result.response, null, 2));
      }

      console.log('=== FINAL RESULT ===');
      console.log('Categories found:', result.object.categories.length);
      console.log('Total spent:', result.object.totalSpent);

      // Log each category breakdown
      console.log('Category breakdown:');
      result.object.categories.forEach(cat => {
        console.log(`  - ${cat.category}: €${cat.amount.toFixed(2)} (${cat.percentage.toFixed(2)}%)`);
      });

      // Verify totals
      const sumOfCategories = result.object.categories.reduce((sum, cat) => sum + cat.amount, 0);
      const sumOfPercentages = result.object.categories.reduce((sum, cat) => sum + cat.percentage, 0);
      console.log('Verification:');
      console.log(`  - Sum of category amounts: €${sumOfCategories.toFixed(2)}`);
      console.log(`  - Reported totalSpent: €${result.object.totalSpent.toFixed(2)}`);
      console.log(`  - Difference: €${Math.abs(sumOfCategories - result.object.totalSpent).toFixed(2)}`);
      console.log(`  - Sum of percentages: ${sumOfPercentages.toFixed(2)}%`);

      // Verify the result is valid
      if (!result.object.categories || !Array.isArray(result.object.categories)) {
        throw new Error('Invalid response: categories is not an array');
      }

      if (typeof result.object.totalSpent !== 'number') {
        throw new Error('Invalid response: totalSpent is not a number');
      }

      return {
        success: true,
        breakdown: result.object,
      };
    } catch (apiError: any) {
      console.error('GPT-4o API error:', apiError);
      console.error('Error details:', apiError.message);

      // Return a more helpful error message
      return {
        success: false,
        error: `AI analysis failed: ${apiError.message}. This might be due to API rate limits or data format issues.`,
      };
    }
  } catch (error) {
    console.error('Error analyzing spending:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
