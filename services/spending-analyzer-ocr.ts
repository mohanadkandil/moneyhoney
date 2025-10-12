import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { getCategoryColor } from '@/constants/Colors';

export interface SpendingCategory {
  category: string;
  amount: number;
  color: string;
  percentage: number;
}

export interface SpendingBreakdown {
  categories: SpendingCategory[];
  totalSpent: number;
  summary: string;
  insights?: string;
}

interface MonthlyData {
  month: string;
  totalSpent: number;
  budget: number;
  categories: SpendingCategory[];
}

// Store historical data for insights generation
const monthlyHistory: MonthlyData[] = [];

/**
 * Generate AI insights with historical context
 */
async function generateInsightsWithHistory(
  currentMonth: Date,
  currentData: MonthlyData
): Promise<string | undefined> {
  try {
    const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY || '';

    if (!OPENAI_API_KEY) {
      console.log('OpenAI API key not found, skipping insights generation');
      return undefined;
    }

    const openai = createOpenAI({
      apiKey: OPENAI_API_KEY,
    });

    console.log('🤖 Generating AI insights with historical context...');

    // Build historical data string
    const historicalData = monthlyHistory
      .map(data => {
        const categoryList = data.categories
          .map(cat => `  - ${cat.category}: €${cat.amount.toFixed(2)} (${cat.percentage.toFixed(1)}%)`)
          .join('\n');

        return `Month: ${data.month}
Total Spent: €${data.totalSpent.toFixed(2)}
Budget: €${data.budget}
Categories:
${categoryList}`;
      })
      .join('\n\n---\n\n');

    const monthName = currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' });

    const prompt = `
You are a high-energy, sharp-tongued financial analyst with a modern, emoji-friendly tone. You analyze spending with personality — confident, observant, and occasionally humorous, but not trying too hard to be funny. Use emojis naturally to emphasize points (up to 6 emojis if they genuinely add flair).

Output Style:
- **3 to 6 bullet points**
- Fast, sharp observations — like commentary, not paragraphs.
- Mix real financial insight with occasional playful attitude.
- Not every bullet needs humor, but energy should stay high.
- Only make jokes when they fit — no forced punchlines.
- Bullet points can include emojis anywhere if it boosts tone 😎💸

Content Requirements:
- Compare this month (${monthName}) to previous months using ${historicalData} to detect patterns or changes.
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
- Just bullet points. Clean. Energetic.

Input data:
${historicalData}

Output:
Only bullet points according to the rules above for month ${monthName}.
`;

    const result = await generateText({
      model: openai('gpt-4o-mini'),
      prompt: prompt,
    });

    console.log('✅ AI insights generated');
    return result.text;
  } catch (error) {
    console.error('Error generating AI insights:', error);
    return undefined;
  }
}

/**
 * Analyze extracted document text to categorize spending (local calculation)
 */
export async function analyzeSpendingFromText(
  documentText: string,
  startDate?: Date,
  endDate?: Date,
  budget: number = 1500,
  generateInsights: boolean = false
): Promise<{ success: boolean; breakdown?: SpendingBreakdown; error?: string }> {
  try {
    console.log('=== Analyzing Spending Locally ===');
    if (startDate && endDate) {
      console.log('Date range:', startDate.toLocaleString(), 'to', endDate.toLocaleString());
    }

    // Format dates in local timezone (not UTC) to match transaction data
    const formatLocalDate = (date: Date): string => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };

    const startStr = startDate ? formatLocalDate(startDate) : '';
    const endStr = endDate ? formatLocalDate(endDate) : '';

    console.log('=== Processing Transactions ===');
    console.log('Start date:', startStr);
    console.log('End date:', endStr);

    const lines = documentText.split('\n');
    console.log('Total lines:', lines.length);

    // Parse transactions from Gemini output
    // Format: Date | Description | Amount | Balance | Suggested_Category
    const categoryTotals: { [category: string]: number } = {};
    let totalSpent = 0;
    let transactionsProcessed = 0;
    let transactionsSkipped = 0;

    for (const line of lines) {
      // Skip header row
      if (line.includes('Date | Description') || !line.trim()) {
        continue;
      }

      // Parse line
      const parts = line.split('|').map(p => p.trim());
      if (parts.length < 5) {
        continue; // Skip malformed lines
      }

      const dateStr = parts[0];
      const amount = parseFloat(parts[2]);
      const category = parts[4];

      // Filter by date range if provided
      if (startDate && endDate) {
        if (dateStr < startStr || dateStr > endStr) {
          transactionsSkipped++;
          continue;
        }
      }

      // Only count negative amounts (expenses)
      if (amount < 0) {
        const expenseAmount = Math.abs(amount);

        // Group by category
        if (!categoryTotals[category]) {
          categoryTotals[category] = 0;
        }
        categoryTotals[category] += expenseAmount;
        totalSpent += expenseAmount;
        transactionsProcessed++;
      }
    }

    console.log('Transactions processed:', transactionsProcessed);
    console.log('Transactions skipped (out of range):', transactionsSkipped);
    console.log('Total spent:', totalSpent.toFixed(2));
    console.log('Categories found:', Object.keys(categoryTotals).length);

    if (transactionsProcessed === 0) {
      return {
        success: false,
        error: 'No transactions found in the specified date range',
      };
    }

    // Sort categories by amount (highest first)
    const sortedCategories = Object.entries(categoryTotals)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    console.log('All categories sorted by amount:');
    sortedCategories.forEach(cat => {
      console.log(`  - ${cat.category}: ${cat.amount.toFixed(2)}`);
    });

    // Take top 5 and group the rest as Misc
    const top5 = sortedCategories.slice(0, 5);
    const rest = sortedCategories.slice(5);

    const miscAmount = rest.reduce((sum, cat) => sum + cat.amount, 0);

    console.log('📊 Grouping categories:');
    console.log('Top 5:', top5.map(c => c.category).join(', '));
    console.log('Grouped into Misc:', rest.map(c => `${c.category} ($${c.amount.toFixed(0)})`).join(', '));
    console.log(`Total Misc: $${miscAmount.toFixed(2)}`);

    // Build final categories array with percentages
    const categories: SpendingCategory[] = [];

    top5.forEach((cat) => {
      const percentage = (cat.amount / totalSpent) * 100;
      categories.push({
        category: cat.category,
        amount: cat.amount,
        color: getCategoryColor(cat.category),
        percentage: percentage,
      });
    });

    // Add Misc if there are more than 5 categories
    if (rest.length > 0) {
      const miscPercentage = (miscAmount / totalSpent) * 100;
      categories.push({
        category: 'Misc',
        amount: miscAmount,
        color: getCategoryColor('Misc'),
        percentage: miscPercentage,
      });
    }

    // Generate summary
    const topCategory = categories[0];
    const summary = categories.length > 1
      ? `Spent €${totalSpent.toFixed(2)} across ${categories.length} categories. Top spending: ${topCategory.category} (€${topCategory.amount.toFixed(2)}).`
      : `Spent €${totalSpent.toFixed(2)} on ${topCategory.category}.`;

    console.log('=== FINAL RESULT ===');
    console.log('Categories:', categories.length);
    console.log('Total spent:', totalSpent.toFixed(2));
    console.log('Category breakdown:');
    categories.forEach(cat => {
      console.log(`  - ${cat.category}: €${cat.amount.toFixed(2)} (${cat.percentage.toFixed(1)}%)`);
    });

    // Store current month's data in history
    if (startDate) {
      const monthName = startDate.toLocaleString('default', { month: 'long', year: 'numeric' });
      const monthData: MonthlyData = {
        month: monthName,
        totalSpent: totalSpent,
        budget: budget,
        categories: categories,
      };

      // Check if this month already exists in history
      const existingIndex = monthlyHistory.findIndex(m => m.month === monthName);
      if (existingIndex >= 0) {
        // Update existing entry
        monthlyHistory[existingIndex] = monthData;
      } else {
        // Add new entry in chronological order
        monthlyHistory.push(monthData);
        monthlyHistory.sort((a, b) => {
          const dateA = new Date(a.month);
          const dateB = new Date(b.month);
          return dateA.getTime() - dateB.getTime();
        });
      }

      console.log('📊 Historical data now contains', monthlyHistory.length, 'months');
    }

    // Generate insights if requested
    let insights: string | undefined = undefined;
    if (generateInsights && startDate) {
      insights = await generateInsightsWithHistory(startDate, {
        month: startDate.toLocaleString('default', { month: 'long', year: 'numeric' }),
        totalSpent: totalSpent,
        budget: budget,
        categories: categories,
      });
    }

    return {
      success: true,
      breakdown: {
        categories: categories,
        totalSpent: totalSpent,
        summary: summary,
        insights: insights,
      },
    };
  } catch (error) {
    console.error('Error analyzing spending:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
