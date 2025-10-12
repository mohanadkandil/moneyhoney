import * as SQLite from 'expo-sqlite';

// Database instance
let db: SQLite.SQLiteDatabase | null = null;

/**
 * Initialize the database and create tables
 */
export async function initDatabase(): Promise<void> {
  try {
    console.log('🗄️ Initializing SQLite database...');

    // Open or create database
    db = await SQLite.openDatabaseAsync('moneyhoney.db');

    console.log('✅ Database connection established');

    // Create tables
    await createTables();

    console.log('✅ Database initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  }
}

/**
 * Get database instance
 */
export function getDatabase(): SQLite.SQLiteDatabase {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

/**
 * Create all database tables
 */
async function createTables(): Promise<void> {
  const database = getDatabase();

  try {
    // Stories table
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS stories (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        emoji TEXT NOT NULL,
        gradient TEXT NOT NULL,
        is_new INTEGER DEFAULT 1,
        summary TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Stories table created');

    // Transactions table
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        description TEXT NOT NULL,
        amount REAL NOT NULL,
        balance REAL,
        category TEXT NOT NULL,
        document_id TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(date, description, amount)
      );

      CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
      CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category);
      CREATE INDEX IF NOT EXISTS idx_transactions_document ON transactions(document_id);
    `);
    console.log('✅ Transactions table created');

    // Monthly spending data table
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS monthly_spending (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        year INTEGER NOT NULL,
        month INTEGER NOT NULL,
        total_spent REAL NOT NULL,
        total_budget REAL NOT NULL,
        remaining_budget REAL NOT NULL,
        summary TEXT,
        insights TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(year, month)
      );

      CREATE INDEX IF NOT EXISTS idx_monthly_spending_date ON monthly_spending(year, month);
    `);
    console.log('✅ Monthly spending table created');

    // Spending categories table (for each month)
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS spending_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        monthly_spending_id INTEGER NOT NULL,
        category TEXT NOT NULL,
        amount REAL NOT NULL,
        color TEXT NOT NULL,
        percentage REAL NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (monthly_spending_id) REFERENCES monthly_spending(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_spending_categories_monthly ON spending_categories(monthly_spending_id);
    `);
    console.log('✅ Spending categories table created');

    // Documents metadata table
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        file_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        extracted_text_length INTEGER,
        processed_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Documents table created');

    // App settings/metadata table
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ App settings table created');

  } catch (error) {
    console.error('Error creating tables:', error);
    throw error;
  }
}

/**
 * Drop all tables (for development/testing)
 */
export async function dropAllTables(): Promise<void> {
  const database = getDatabase();

  try {
    await database.execAsync(`
      DROP TABLE IF EXISTS stories;
      DROP TABLE IF EXISTS transactions;
      DROP TABLE IF EXISTS spending_categories;
      DROP TABLE IF EXISTS monthly_spending;
      DROP TABLE IF EXISTS documents;
      DROP TABLE IF EXISTS app_settings;
    `);
    console.log('✅ All tables dropped');
  } catch (error) {
    console.error('Error dropping tables:', error);
    throw error;
  }
}

/**
 * Close database connection
 */
export async function closeDatabase(): Promise<void> {
  if (db) {
    await db.closeAsync();
    db = null;
    console.log('✅ Database connection closed');
  }
}

/**
 * Get database statistics
 */
export async function getDatabaseStats(): Promise<{
  stories: number;
  transactions: number;
  monthlyRecords: number;
  documents: number;
}> {
  const database = getDatabase();

  try {
    const storiesResult = await database.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM stories'
    );

    const transactionsResult = await database.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM transactions'
    );

    const monthlyResult = await database.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM monthly_spending'
    );

    const documentsResult = await database.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM documents'
    );

    return {
      stories: storiesResult?.count || 0,
      transactions: transactionsResult?.count || 0,
      monthlyRecords: monthlyResult?.count || 0,
      documents: documentsResult?.count || 0,
    };
  } catch (error) {
    console.error('Error getting database stats:', error);
    return {
      stories: 0,
      transactions: 0,
      monthlyRecords: 0,
      documents: 0,
    };
  }
}
