import * as SQLite from 'expo-sqlite';

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  metadata?: string; // JSON string for additional data
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  lastMessage?: string;
}

class DatabaseManager {
  private db: SQLite.SQLiteDatabase | null = null;

  async init() {
    if (this.db) return this.db;

    this.db = await SQLite.openDatabaseAsync('chat_database.db');
    await this.createTables();
    return this.db;
  }

  private async createTables() {
    if (!this.db) throw new Error('Database not initialized');

    // Create conversations table
    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        message_count INTEGER DEFAULT 0,
        last_message TEXT
      );
    `);

    // Create messages table
    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        content TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        metadata TEXT,
        FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE
      );
    `);

    // Create indexes for better performance
    await this.db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages (conversation_id);
      CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages (timestamp);
      CREATE INDEX IF NOT EXISTS idx_conversations_updated_at ON conversations (updated_at);
    `);
  }

  // Conversation methods
  async createConversation(title?: string): Promise<Conversation> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    const now = Date.now();
    const conversationTitle = title || `Chat ${new Date().toLocaleDateString()}`;

    await this.db.runAsync(
      'INSERT INTO conversations (id, title, created_at, updated_at, message_count) VALUES (?, ?, ?, ?, ?)',
      [id, conversationTitle, now, now, 0]
    );

    return {
      id,
      title: conversationTitle,
      createdAt: now,
      updatedAt: now,
      messageCount: 0
    };
  }

  async getConversations(): Promise<Conversation[]> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    const result = await this.db.getAllAsync(
      'SELECT * FROM conversations ORDER BY updated_at DESC'
    );

    return result.map((row: any) => ({
      id: row.id,
      title: row.title,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      messageCount: row.message_count,
      lastMessage: row.last_message
    }));
  }

  async updateConversationTitle(conversationId: string, title: string): Promise<void> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    await this.db.runAsync(
      'UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?',
      [title, Date.now(), conversationId]
    );
  }

  async deleteConversation(conversationId: string): Promise<void> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    await this.db.runAsync('DELETE FROM conversations WHERE id = ?', [conversationId]);
  }

  // Message methods
  async saveMessage(message: Omit<ChatMessage, 'id'>): Promise<ChatMessage> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    const now = Date.now();

    // Check if message already exists to prevent duplicates
    const existingMessage = await this.db.getFirstAsync(
      'SELECT id FROM messages WHERE conversation_id = ? AND role = ? AND content = ? LIMIT 1',
      [message.conversationId, message.role, message.content]
    );

    if (existingMessage) {
      console.log('Message already exists, skipping duplicate');
      return {
        id: (existingMessage as any).id,
        ...message,
        timestamp: message.timestamp || now
      };
    }

    // Insert message
    await this.db.runAsync(
      'INSERT INTO messages (id, conversation_id, role, content, timestamp, metadata) VALUES (?, ?, ?, ?, ?, ?)',
      [id, message.conversationId, message.role, message.content, message.timestamp || now, message.metadata || null]
    );

    // Update conversation
    await this.db.runAsync(
      `UPDATE conversations
       SET updated_at = ?,
           message_count = message_count + 1,
           last_message = ?
       WHERE id = ?`,
      [now, message.content.substring(0, 100), message.conversationId]
    );

    return {
      id,
      ...message,
      timestamp: message.timestamp || now
    };
  }

  async getMessages(conversationId: string, limit = 100, offset = 0): Promise<ChatMessage[]> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    const result = await this.db.getAllAsync(
      'SELECT * FROM messages WHERE conversation_id = ? ORDER BY timestamp ASC LIMIT ? OFFSET ?',
      [conversationId, limit, offset]
    );

    return result.map((row: any) => ({
      id: row.id,
      conversationId: row.conversation_id,
      role: row.role,
      content: row.content,
      timestamp: row.timestamp,
      metadata: row.metadata
    }));
  }

  async searchMessages(query: string, conversationId?: string): Promise<ChatMessage[]> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    let sql = 'SELECT * FROM messages WHERE content LIKE ? ';
    const params: any[] = [`%${query}%`];

    if (conversationId) {
      sql += 'AND conversation_id = ? ';
      params.push(conversationId);
    }

    sql += 'ORDER BY timestamp DESC LIMIT 50';

    const result = await this.db.getAllAsync(sql, params);

    return result.map((row: any) => ({
      id: row.id,
      conversationId: row.conversation_id,
      role: row.role,
      content: row.content,
      timestamp: row.timestamp,
      metadata: row.metadata
    }));
  }

  async clearAllData(): Promise<void> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    console.log('Clearing all database data...');
    await this.db.execAsync('DELETE FROM messages');
    await this.db.execAsync('DELETE FROM conversations');
    console.log('Database cleared successfully');
  }

  async resetDatabase(): Promise<void> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    console.log('Resetting database - dropping and recreating tables...');

    // Drop existing tables
    await this.db.execAsync('DROP TABLE IF EXISTS messages');
    await this.db.execAsync('DROP TABLE IF EXISTS conversations');

    // Recreate tables
    await this.createTables();

    console.log('Database reset completed');
  }

  async getMessageCount(conversationId: string): Promise<number> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    const result = await this.db.getFirstAsync(
      'SELECT COUNT(*) as count FROM messages WHERE conversation_id = ?',
      [conversationId]
    ) as { count: number };

    return result.count;
  }

  async exportConversation(conversationId: string): Promise<{ conversation: Conversation; messages: ChatMessage[] }> {
    await this.init();

    const conversations = await this.getConversations();
    const conversation = conversations.find(c => c.id === conversationId);

    if (!conversation) {
      throw new Error('Conversation not found');
    }

    const messages = await this.getMessages(conversationId, 1000);

    return { conversation, messages };
  }
}

export const database = new DatabaseManager();