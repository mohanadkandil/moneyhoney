import { getDatabase } from './database';
import type { Story } from '@/components/story-bubbles';

/**
 * Save stories to SQLite
 */
export async function saveStories(stories: Story[]): Promise<void> {
  const db = getDatabase();

  try {
    console.log(`💾 Saving ${stories.length} stories to SQLite...`);

    // Use transaction for better performance
    await db.withTransactionAsync(async () => {
      // Clear existing stories
      await db.runAsync('DELETE FROM stories');

      // Insert new stories
      for (const story of stories) {
        await db.runAsync(
          `INSERT INTO stories (id, title, emoji, gradient, is_new, summary, timestamp)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            story.id,
            story.title,
            story.emoji,
            JSON.stringify(story.gradient),
            story.isNew ? 1 : 0,
            story.summary,
            story.timestamp.toISOString(),
          ]
        );
      }
    });

    console.log('✅ Stories saved to SQLite');
  } catch (error) {
    console.error('Error saving stories:', error);
    throw error;
  }
}

/**
 * Load stories from SQLite
 */
export async function loadStories(): Promise<Story[]> {
  const db = getDatabase();

  try {
    console.log('📖 Loading stories from SQLite...');

    const rows = await db.getAllAsync<{
      id: string;
      title: string;
      emoji: string;
      gradient: string;
      is_new: number;
      summary: string;
      timestamp: string;
    }>('SELECT * FROM stories ORDER BY timestamp DESC');

    const stories: Story[] = rows.map((row) => ({
      id: row.id,
      title: row.title,
      emoji: row.emoji,
      gradient: JSON.parse(row.gradient),
      isNew: row.is_new === 1,
      summary: row.summary,
      timestamp: new Date(row.timestamp),
    }));

    console.log(`✅ Loaded ${stories.length} stories from SQLite`);
    return stories;
  } catch (error) {
    console.error('Error loading stories:', error);
    return [];
  }
}

/**
 * Mark a story as viewed
 */
export async function markStoryAsViewed(storyId: string): Promise<void> {
  const db = getDatabase();

  try {
    await db.runAsync('UPDATE stories SET is_new = 0 WHERE id = ?', [storyId]);
    console.log(`✅ Story ${storyId} marked as viewed`);
  } catch (error) {
    console.error('Error marking story as viewed:', error);
    throw error;
  }
}

/**
 * Clear all stories
 */
export async function clearStories(): Promise<void> {
  const db = getDatabase();

  try {
    await db.runAsync('DELETE FROM stories');
    console.log('✅ Stories cleared from SQLite');
  } catch (error) {
    console.error('Error clearing stories:', error);
    throw error;
  }
}

/**
 * Get stories count
 */
export async function getStoriesCount(): Promise<number> {
  const db = getDatabase();

  try {
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM stories'
    );
    return result?.count || 0;
  } catch (error) {
    console.error('Error getting stories count:', error);
    return 0;
  }
}

/**
 * Get new stories count
 */
export async function getNewStoriesCount(): Promise<number> {
  const db = getDatabase();

  try {
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM stories WHERE is_new = 1'
    );
    return result?.count || 0;
  } catch (error) {
    console.error('Error getting new stories count:', error);
    return 0;
  }
}

/**
 * Get last story generation timestamp
 */
export async function getLastStoryGeneration(): Promise<Date | null> {
  const db = getDatabase();

  try {
    const result = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = 'last_story_generation'"
    );

    if (result?.value) {
      return new Date(result.value);
    }
    return null;
  } catch (error) {
    console.error('Error getting last story generation:', error);
    return null;
  }
}

/**
 * Set last story generation timestamp
 */
export async function setLastStoryGeneration(date: Date): Promise<void> {
  const db = getDatabase();

  try {
    await db.runAsync(
      `INSERT OR REPLACE INTO app_settings (key, value, updated_at)
       VALUES ('last_story_generation', ?, CURRENT_TIMESTAMP)`,
      [date.toISOString()]
    );
    console.log('✅ Last story generation timestamp updated');
  } catch (error) {
    console.error('Error setting last story generation:', error);
    throw error;
  }
}

/**
 * Check if we should generate new stories (every 24 hours)
 */
export async function shouldGenerateNewStories(): Promise<boolean> {
  try {
    const lastGeneration = await getLastStoryGeneration();

    if (!lastGeneration) {
      return true;
    }

    const now = new Date();
    const hoursSinceLastGeneration =
      (now.getTime() - lastGeneration.getTime()) / (1000 * 60 * 60);

    return hoursSinceLastGeneration >= 24;
  } catch (error) {
    console.error('Error checking story generation schedule:', error);
    return true;
  }
}
