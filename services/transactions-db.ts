import { getDatabase } from './database';

export interface Transaction {
  id?: number;
  date: string;
  description: string;
  amount: number;
  balance?: number;
  category: string;
  documentId?: string;
}

/**
 * Save transactions to SQLite (batch insert with conflict resolution)
 */
export async function saveTransactions(
  transactions: Transaction[],
  documentId?: string
): Promise<void> {
  const db = getDatabase();

  try {
    console.log(`💾 Saving ${transactions.length} transactions to SQLite...`);

    let insertedCount = 0;
    let duplicateCount = 0;

    await db.withTransactionAsync(async () => {
      for (const transaction of transactions) {
        try {
          await db.runAsync(
            `INSERT OR IGNORE INTO transactions (date, description, amount, balance, category, document_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              transaction.date,
              transaction.description,
              transaction.amount,
              transaction.balance ?? null,
              transaction.category,
              documentId ?? null,
            ]
          );
          insertedCount++;
        } catch (error) {
          duplicateCount++;
          // Continue on duplicate - already exists
        }
      }
    });

    console.log(`✅ Saved ${insertedCount} transactions (${duplicateCount} duplicates skipped)`);
  } catch (error) {
    console.error('Error saving transactions:', error);
    throw error;
  }
}

/**
 * Get all transactions
 */
export async function getAllTransactions(): Promise<Transaction[]> {
  const db = getDatabase();

  try {
    const rows = await db.getAllAsync<{
      id: number;
      date: string;
      description: string;
      amount: number;
      balance: number | null;
      category: string;
      document_id: string | null;
    }>('SELECT * FROM transactions ORDER BY date DESC');

    return rows.map((row) => ({
      id: row.id,
      date: row.date,
      description: row.description,
      amount: row.amount,
      balance: row.balance ?? undefined,
      category: row.category,
      documentId: row.document_id ?? undefined,
    }));
  } catch (error) {
    console.error('Error getting transactions:', error);
    return [];
  }
}

/**
 * Get transactions by date range
 */
export async function getTransactionsByDateRange(
  startDate: string,
  endDate: string
): Promise<Transaction[]> {
  const db = getDatabase();

  try {
    console.log(`📊 Querying transactions from ${startDate} to ${endDate}...`);

    const rows = await db.getAllAsync<{
      id: number;
      date: string;
      description: string;
      amount: number;
      balance: number | null;
      category: string;
      document_id: string | null;
    }>(
      'SELECT * FROM transactions WHERE date >= ? AND date <= ? ORDER BY date ASC',
      [startDate, endDate]
    );

    console.log(`✅ Found ${rows.length} transactions in date range`);

    return rows.map((row) => ({
      id: row.id,
      date: row.date,
      description: row.description,
      amount: row.amount,
      balance: row.balance ?? undefined,
      category: row.category,
      documentId: row.document_id ?? undefined,
    }));
  } catch (error) {
    console.error('Error getting transactions by date range:', error);
    return [];
  }
}

/**
 * Get transactions by category
 */
export async function getTransactionsByCategory(category: string): Promise<Transaction[]> {
  const db = getDatabase();

  try {
    const rows = await db.getAllAsync<{
      id: number;
      date: string;
      description: string;
      amount: number;
      balance: number | null;
      category: string;
      document_id: string | null;
    }>('SELECT * FROM transactions WHERE category = ? ORDER BY date DESC', [category]);

    return rows.map((row) => ({
      id: row.id,
      date: row.date,
      description: row.description,
      amount: row.amount,
      balance: row.balance ?? undefined,
      category: row.category,
      documentId: row.document_id ?? undefined,
    }));
  } catch (error) {
    console.error('Error getting transactions by category:', error);
    return [];
  }
}

/**
 * Get available months from transactions
 */
export async function getAvailableMonths(): Promise<Date[]> {
  const db = getDatabase();

  try {
    console.log('📅 Querying available months from transactions...');

    const rows = await db.getAllAsync<{ year: number; month: number }>(
      `SELECT DISTINCT
        CAST(strftime('%Y', date) AS INTEGER) as year,
        CAST(strftime('%m', date) AS INTEGER) as month
       FROM transactions
       ORDER BY year ASC, month ASC`
    );

    const months = rows.map((row) => new Date(row.year, row.month - 1, 1));

    console.log(`✅ Found ${months.length} available months`);
    return months;
  } catch (error) {
    console.error('Error getting available months:', error);
    return [];
  }
}

/**
 * Get total transactions count
 */
export async function getTransactionsCount(): Promise<number> {
  const db = getDatabase();

  try {
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM transactions'
    );
    return result?.count || 0;
  } catch (error) {
    console.error('Error getting transactions count:', error);
    return 0;
  }
}

/**
 * Delete transactions by document ID
 */
export async function deleteTransactionsByDocument(documentId: string): Promise<void> {
  const db = getDatabase();

  try {
    await db.runAsync('DELETE FROM transactions WHERE document_id = ?', [documentId]);
    console.log(`✅ Deleted transactions for document ${documentId}`);
  } catch (error) {
    console.error('Error deleting transactions:', error);
    throw error;
  }
}

/**
 * Clear all transactions
 */
export async function clearAllTransactions(): Promise<void> {
  const db = getDatabase();

  try {
    await db.runAsync('DELETE FROM transactions');
    console.log('✅ All transactions cleared');
  } catch (error) {
    console.error('Error clearing transactions:', error);
    throw error;
  }
}

/**
 * Get spending summary by category for a date range
 */
export async function getSpendingSummaryByCategory(
  startDate: string,
  endDate: string
): Promise<{ category: string; total: number; count: number }[]> {
  const db = getDatabase();

  try {
    const rows = await db.getAllAsync<{ category: string; total: number; count: number }>(
      `SELECT
        category,
        SUM(ABS(amount)) as total,
        COUNT(*) as count
       FROM transactions
       WHERE date >= ? AND date <= ? AND amount < 0
       GROUP BY category
       ORDER BY total DESC`,
      [startDate, endDate]
    );

    return rows;
  } catch (error) {
    console.error('Error getting spending summary by category:', error);
    return [];
  }
}
