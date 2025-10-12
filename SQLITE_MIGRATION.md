# SQLite Migration Guide

## Overview

MoneyHoney has been migrated from AsyncStorage to SQLite for better performance, reliability, and structured data management.

## What Changed

### Before (AsyncStorage)
- Stories stored as JSON in `@moneyhoney_stories`
- No persistent transaction history
- Monthly data stored in memory only
- Limited query capabilities

### After (SQLite)
- Structured database with 6 tables
- Full transaction history
- Persistent monthly spending data
- Fast queries with indexes
- Support for complex data relationships

## Database Schema

### Tables

1. **stories**
   - Stores financial story bubbles
   - Fields: id, title, emoji, gradient, is_new, summary, timestamp

2. **transactions**
   - Individual transaction records
   - Fields: id, date, description, amount, balance, category, document_id
   - Indexed by: date, category, document_id

3. **monthly_spending**
   - Aggregated spending data per month
   - Fields: id, year, month, total_spent, total_budget, remaining_budget, summary, insights

4. **spending_categories**
   - Category breakdown per month
   - Fields: id, monthly_spending_id, category, amount, color, percentage
   - Foreign key: monthly_spending_id

5. **documents**
   - Metadata about uploaded documents
   - Fields: id, file_name, mime_type, extracted_text_length, processed_at

6. **app_settings**
   - Key-value store for app settings
   - Fields: key, value, updated_at

## Migration Process

The migration happens automatically on app startup:

1. **Database Initialization** (`_layout.tsx`)
   - Creates database file: `moneyhoney.db`
   - Creates all tables with proper schemas

2. **Data Migration** (`migrate-to-sqlite.ts`)
   - Checks if migration is needed
   - Migrates stories from AsyncStorage
   - Migrates last generation timestamps
   - Marks migration as complete

3. **AsyncStorage Cleanup**
   - Clears old AsyncStorage keys after successful migration
   - Keeps migration status flag for future runs

## New Services

### `database.ts`
- Core database initialization
- Table creation
- Connection management
- Database statistics

### `stories-db.ts`
- Save/load stories
- Mark stories as viewed
- Track story generation schedule

### `transactions-db.ts`
- Save transactions (with duplicate detection)
- Query by date range
- Query by category
- Get available months
- Spending summaries

### `monthly-spending-db.ts`
- Save monthly spending data with categories
- Query specific months
- Get spending trends
- Update insights

### `migrate-to-sqlite.ts`
- Migration orchestration
- Safety checks
- Error handling
- Migration status tracking

## Benefits

1. **Performance**
   - Faster queries with SQL indexes
   - Efficient batch operations
   - No JSON parsing overhead

2. **Data Integrity**
   - ACID transactions
   - Foreign key constraints
   - Duplicate detection (UNIQUE constraints)

3. **Scalability**
   - Handle thousands of transactions
   - Complex queries (JOIN, GROUP BY, etc.)
   - Efficient pagination

4. **Features**
   - Historical data analysis
   - Persistent transaction storage
   - Category-based filtering
   - Date range queries

## Usage Examples

### Save Monthly Spending
```typescript
import { saveMonthlySpending } from '@/services/monthly-spending-db';

await saveMonthlySpending({
  year: 2025,
  month: 9, // October (0-indexed)
  totalSpent: 1200,
  totalBudget: 1500,
  remainingBudget: 300,
  summary: "Spent €1200 across 5 categories",
  insights: "Food spending is up this month...",
  categories: [
    { category: "Food", amount: 400, color: "#FF6B6B", percentage: 33.3 }
  ]
});
```

### Query Transactions
```typescript
import { getTransactionsByDateRange } from '@/services/transactions-db';

const transactions = await getTransactionsByDateRange(
  '2025-10-01',
  '2025-10-31'
);
```

### Load Stories
```typescript
import { loadStories } from '@/services/stories-db';

const stories = await loadStories();
```

## Testing

To verify the migration:

1. Check console logs for migration status
2. View database stats: `getDatabaseStats()`
3. Test story loading/saving
4. Upload a document and verify transactions are saved
5. Navigate between months to test cached data

## Troubleshooting

### Migration Issues
If migration fails, check:
- Console logs for detailed error messages
- AsyncStorage permissions
- Database file creation permissions

### Database Issues
If database operations fail:
- Ensure `initDatabase()` was called
- Check if tables were created successfully
- Verify database file exists

### Reset Database
To start fresh (development only):
```typescript
import { dropAllTables, initDatabase } from '@/services/database';

await dropAllTables();
await initDatabase();
```

## Future Enhancements

Potential improvements:
- [ ] Database versioning/migrations
- [ ] Backup/restore functionality
- [ ] Export to CSV
- [ ] Search functionality
- [ ] Category management
- [ ] Budget templates
- [ ] Multi-currency support
- [ ] Sync to cloud (optional)

## Notes

- Database location: App's document directory
- Database name: `moneyhoney.db`
- Migration runs once per installation
- AsyncStorage is cleared after successful migration
- All date strings use ISO format (YYYY-MM-DD)
- Month values are 0-indexed (0=January, 11=December)
