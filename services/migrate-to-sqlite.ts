import AsyncStorage from '@react-native-async-storage/async-storage';
import { initDatabase } from './database';
import { saveStories } from './stories-db';
import { setLastStoryGeneration } from './stories-db';
import type { Story } from '@/components/story-bubbles';

const ASYNC_STORAGE_KEYS = {
  stories: '@moneyhoney_stories',
  lastStoryGeneration: '@moneyhoney_last_story_generation',
  // Add any other AsyncStorage keys you were using
};

/**
 * Migrate all data from AsyncStorage to SQLite
 */
export async function migrateAsyncStorageToSQLite(): Promise<{
  success: boolean;
  migrated: {
    stories: number;
    settings: number;
  };
  errors: string[];
}> {
  const errors: string[] = [];
  const migrated = {
    stories: 0,
    settings: 0,
  };

  try {
    console.log('🔄 Starting migration from AsyncStorage to SQLite...');

    // Initialize database first
    await initDatabase();
    console.log('✅ Database initialized');

    // Migrate stories
    try {
      const storiesData = await AsyncStorage.getItem(ASYNC_STORAGE_KEYS.stories);
      if (storiesData) {
        const parsed = JSON.parse(storiesData);
        const stories: Story[] = parsed.stories.map((story: any) => ({
          ...story,
          timestamp: new Date(story.timestamp),
        }));

        await saveStories(stories);
        migrated.stories = stories.length;
        console.log(`✅ Migrated ${stories.length} stories`);

        // Migrate last generation timestamp if available
        if (parsed.lastGenerated) {
          await setLastStoryGeneration(new Date(parsed.lastGenerated));
          migrated.settings++;
          console.log('✅ Migrated last story generation timestamp');
        }
      } else {
        console.log('ℹ️ No stories to migrate');
      }
    } catch (error) {
      const message = `Failed to migrate stories: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error(message);
      errors.push(message);
    }

    // Migrate last generation timestamp (separate key)
    try {
      const lastGenData = await AsyncStorage.getItem(ASYNC_STORAGE_KEYS.lastStoryGeneration);
      if (lastGenData) {
        await setLastStoryGeneration(new Date(lastGenData));
        migrated.settings++;
        console.log('✅ Migrated last story generation timestamp (separate key)');
      }
    } catch (error) {
      const message = `Failed to migrate last generation: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error(message);
      errors.push(message);
    }

    console.log('✅ Migration complete!');
    console.log('Summary:', {
      stories: migrated.stories,
      settings: migrated.settings,
      errors: errors.length,
    });

    return {
      success: errors.length === 0,
      migrated,
      errors,
    };
  } catch (error) {
    const message = `Migration failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
    console.error(message);
    errors.push(message);

    return {
      success: false,
      migrated,
      errors,
    };
  }
}

/**
 * Clear AsyncStorage after successful migration
 */
export async function clearAsyncStorageAfterMigration(): Promise<void> {
  try {
    console.log('🧹 Clearing AsyncStorage after migration...');

    await AsyncStorage.multiRemove([
      ASYNC_STORAGE_KEYS.stories,
      ASYNC_STORAGE_KEYS.lastStoryGeneration,
    ]);

    console.log('✅ AsyncStorage cleared');
  } catch (error) {
    console.error('Error clearing AsyncStorage:', error);
    throw error;
  }
}

/**
 * Check if migration is needed (AsyncStorage has data)
 */
export async function isMigrationNeeded(): Promise<boolean> {
  try {
    const storiesData = await AsyncStorage.getItem(ASYNC_STORAGE_KEYS.stories);
    return storiesData !== null;
  } catch (error) {
    console.error('Error checking if migration is needed:', error);
    return false;
  }
}

/**
 * Get migration status flag from AsyncStorage
 */
export async function getMigrationStatus(): Promise<boolean> {
  try {
    const status = await AsyncStorage.getItem('@moneyhoney_migration_completed');
    return status === 'true';
  } catch (error) {
    console.error('Error getting migration status:', error);
    return false;
  }
}

/**
 * Set migration status flag in AsyncStorage
 */
export async function setMigrationCompleted(): Promise<void> {
  try {
    await AsyncStorage.setItem('@moneyhoney_migration_completed', 'true');
    console.log('✅ Migration status set to completed');
  } catch (error) {
    console.error('Error setting migration status:', error);
    throw error;
  }
}

/**
 * Full migration workflow with safety checks
 */
export async function runFullMigration(): Promise<{
  success: boolean;
  message: string;
  details?: any;
}> {
  try {
    // Check if migration already completed
    const alreadyMigrated = await getMigrationStatus();
    if (alreadyMigrated) {
      console.log('ℹ️ Migration already completed, skipping');
      return {
        success: true,
        message: 'Migration already completed',
      };
    }

    // Check if migration is needed
    const needsMigration = await isMigrationNeeded();
    if (!needsMigration) {
      console.log('ℹ️ No data to migrate');
      await setMigrationCompleted();
      return {
        success: true,
        message: 'No data to migrate',
      };
    }

    // Run migration
    console.log('🚀 Starting full migration...');
    const result = await migrateAsyncStorageToSQLite();

    if (result.success) {
      // Clear AsyncStorage
      await clearAsyncStorageAfterMigration();

      // Mark migration as completed
      await setMigrationCompleted();

      return {
        success: true,
        message: 'Migration completed successfully',
        details: result.migrated,
      };
    } else {
      return {
        success: false,
        message: 'Migration completed with errors',
        details: {
          migrated: result.migrated,
          errors: result.errors,
        },
      };
    }
  } catch (error) {
    console.error('Full migration failed:', error);
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
