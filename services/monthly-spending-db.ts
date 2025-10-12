import { getDatabase } from './database';
import type { SpendingCategory } from './spending-analyzer-ocr';

export interface MonthlySpendingData {
  id?: number;
  year: number;
  month: number;
  totalSpent: number;
  totalBudget: number;
  remainingBudget: number;
  summary?: string;
  insights?: string;
  categories: SpendingCategory[];
}

/**
 * Save or update monthly spending data
 */
export async function saveMonthlySpending(data: MonthlySpendingData): Promise<number> {
  const db = getDatabase();

  try {
    console.log(`💾 Saving monthly spending for ${data.year}-${data.month}...`);

    let monthlySpendingId = 0;

    await db.withTransactionAsync(async () => {
      // Insert or update monthly spending record
      const result = await db.runAsync(
        `INSERT OR REPLACE INTO monthly_spending
         (year, month, total_spent, total_budget, remaining_budget, summary, insights, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          data.year,
          data.month,
          data.totalSpent,
          data.totalBudget,
          data.remainingBudget,
          data.summary ?? null,
          data.insights ?? null,
        ]
      );

      // Get the ID of the inserted/updated record
      const idResult = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM monthly_spending WHERE year = ? AND month = ?',
        [data.year, data.month]
      );

      if (idResult) {
        monthlySpendingId = idResult.id;
      }

      // Delete existing categories for this month
      await db.runAsync('DELETE FROM spending_categories WHERE monthly_spending_id = ?', [
        monthlySpendingId,
      ]);

      // Insert categories
      for (const category of data.categories) {
        await db.runAsync(
          `INSERT INTO spending_categories
           (monthly_spending_id, category, amount, color, percentage)
           VALUES (?, ?, ?, ?, ?)`,
          [monthlySpendingId, category.category, category.amount, category.color, category.percentage]
        );
      }
    });

    console.log(`✅ Monthly spending saved with ID: ${monthlySpendingId}`);
    return monthlySpendingId;
  } catch (error) {
    console.error('Error saving monthly spending:', error);
    throw error;
  }
}

/**
 * Get monthly spending data for a specific month
 */
export async function getMonthlySpending(
  year: number,
  month: number
): Promise<MonthlySpendingData | null> {
  const db = getDatabase();

  try {
    console.log(`📊 Loading monthly spending for ${year}-${month}...`);

    // Get monthly spending record
    const monthlyRow = await db.getFirstAsync<{
      id: number;
      year: number;
      month: number;
      total_spent: number;
      total_budget: number;
      remaining_budget: number;
      summary: string | null;
      insights: string | null;
    }>('SELECT * FROM monthly_spending WHERE year = ? AND month = ?', [year, month]);

    if (!monthlyRow) {
      console.log('No data found for this month');
      return null;
    }

    // Get categories for this month
    const categoryRows = await db.getAllAsync<{
      category: string;
      amount: number;
      color: string;
      percentage: number;
    }>('SELECT category, amount, color, percentage FROM spending_categories WHERE monthly_spending_id = ?', [
      monthlyRow.id,
    ]);

    const categories: SpendingCategory[] = categoryRows.map((row) => ({
      category: row.category,
      amount: row.amount,
      color: row.color,
      percentage: row.percentage,
    }));

    console.log(`✅ Loaded monthly spending with ${categories.length} categories`);

    return {
      id: monthlyRow.id,
      year: monthlyRow.year,
      month: monthlyRow.month,
      totalSpent: monthlyRow.total_spent,
      totalBudget: monthlyRow.total_budget,
      remainingBudget: monthlyRow.remaining_budget,
      summary: monthlyRow.summary ?? undefined,
      insights: monthlyRow.insights ?? undefined,
      categories,
    };
  } catch (error) {
    console.error('Error getting monthly spending:', error);
    return null;
  }
}

/**
 * Get all monthly spending records (for historical analysis)
 */
export async function getAllMonthlySpending(): Promise<MonthlySpendingData[]> {
  const db = getDatabase();

  try {
    console.log('📊 Loading all monthly spending records...');

    const monthlyRows = await db.getAllAsync<{
      id: number;
      year: number;
      month: number;
      total_spent: number;
      total_budget: number;
      remaining_budget: number;
      summary: string | null;
      insights: string | null;
    }>('SELECT * FROM monthly_spending ORDER BY year ASC, month ASC');

    const results: MonthlySpendingData[] = [];

    for (const monthlyRow of monthlyRows) {
      // Get categories for this month
      const categoryRows = await db.getAllAsync<{
        category: string;
        amount: number;
        color: string;
        percentage: number;
      }>('SELECT category, amount, color, percentage FROM spending_categories WHERE monthly_spending_id = ?', [
        monthlyRow.id,
      ]);

      const categories: SpendingCategory[] = categoryRows.map((row) => ({
        category: row.category,
        amount: row.amount,
        color: row.color,
        percentage: row.percentage,
      }));

      results.push({
        id: monthlyRow.id,
        year: monthlyRow.year,
        month: monthlyRow.month,
        totalSpent: monthlyRow.total_spent,
        totalBudget: monthlyRow.total_budget,
        remainingBudget: monthlyRow.remaining_budget,
        summary: monthlyRow.summary ?? undefined,
        insights: monthlyRow.insights ?? undefined,
        categories,
      });
    }

    console.log(`✅ Loaded ${results.length} monthly spending records`);
    return results;
  } catch (error) {
    console.error('Error getting all monthly spending:', error);
    return [];
  }
}

/**
 * Get available months with spending data
 */
export async function getAvailableMonthsWithSpending(): Promise<Date[]> {
  const db = getDatabase();

  try {
    const rows = await db.getAllAsync<{ year: number; month: number }>(
      'SELECT year, month FROM monthly_spending ORDER BY year ASC, month ASC'
    );

    return rows.map((row) => new Date(row.year, row.month, 1));
  } catch (error) {
    console.error('Error getting available months:', error);
    return [];
  }
}

/**
 * Update insights for a specific month
 */
export async function updateMonthlyInsights(
  year: number,
  month: number,
  insights: string
): Promise<void> {
  const db = getDatabase();

  try {
    await db.runAsync(
      'UPDATE monthly_spending SET insights = ?, updated_at = CURRENT_TIMESTAMP WHERE year = ? AND month = ?',
      [insights, year, month]
    );
    console.log(`✅ Insights updated for ${year}-${month}`);
  } catch (error) {
    console.error('Error updating insights:', error);
    throw error;
  }
}

/**
 * Delete monthly spending data for a specific month
 */
export async function deleteMonthlySpending(year: number, month: number): Promise<void> {
  const db = getDatabase();

  try {
    await db.runAsync('DELETE FROM monthly_spending WHERE year = ? AND month = ?', [year, month]);
    console.log(`✅ Monthly spending deleted for ${year}-${month}`);
  } catch (error) {
    console.error('Error deleting monthly spending:', error);
    throw error;
  }
}

/**
 * Clear all monthly spending data
 */
export async function clearAllMonthlySpending(): Promise<void> {
  const db = getDatabase();

  try {
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM spending_categories');
      await db.runAsync('DELETE FROM monthly_spending');
    });
    console.log('✅ All monthly spending data cleared');
  } catch (error) {
    console.error('Error clearing monthly spending:', error);
    throw error;
  }
}

/**
 * Get spending trends (comparing months)
 */
export async function getSpendingTrends(limit: number = 6): Promise<{
  month: string;
  totalSpent: number;
  totalBudget: number;
}[]> {
  const db = getDatabase();

  try {
    const rows = await db.getAllAsync<{
      year: number;
      month: number;
      total_spent: number;
      total_budget: number;
    }>(
      `SELECT year, month, total_spent, total_budget
       FROM monthly_spending
       ORDER BY year DESC, month DESC
       LIMIT ?`,
      [limit]
    );

    return rows
      .reverse()
      .map((row) => ({
        month: new Date(row.year, row.month, 1).toLocaleString('default', {
          month: 'short',
          year: 'numeric',
        }),
        totalSpent: row.total_spent,
        totalBudget: row.total_budget,
      }));
  } catch (error) {
    console.error('Error getting spending trends:', error);
    return [];
  }
}
