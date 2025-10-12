import pkg from '@slack/bolt';
const { App } = pkg;
import { setupWeaviate, storeDocument } from './weaviate.js';
import { processDocument } from './documentProcessor.js';
import { queryDocuments } from './queryService.js';
import dotenv from 'dotenv';

dotenv.config();

const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  signingSecret: process.env.SLACK_SIGNING_SECRET,
  appToken: process.env.SLACK_APP_TOKEN,
  socketMode: true
});

// File upload handling
app.event('file_shared', async ({ event, client }) => {
  try {
    const fileInfo = await client.files.info({ file: event.file_id });
    const file = fileInfo.file;

    await client.chat.postMessage({
      channel: event.channel_id,
      text: `📥 Processing: ${file.name}...`
    });

    const result = await processDocument({
      fileUrl: file.url_private,
      fileName: file.name,
      mimeType: file.mimetype,
      userId: event.user_id
    });

    await client.chat.postMessage({
      channel: event.channel_id,
      text: `✅ Processed: ${file.name}\nType: ${result.documentType}\nStored in database.`
    });

  } catch (error) {
    console.error('File processing error:', error);
  }
});

// Query command (main)
app.command('/query', async ({ command, ack, respond }) => {
  await ack();

  const query = command.text;
  if (!query) {
    await respond('Usage: `/query [your question]`');
    return;
  }

  try {
    await respond('🔍 Searching...');

    const results = await queryDocuments(query, command.user_id);

    if (results.length === 0) {
      await respond('No relevant documents found.');
      return;
    }

    const answer = results[0].answer || 'Found relevant documents.';
    const sources = results.slice(0, 3).map((doc, i) =>
      `${i + 1}. ${doc.fileName} (${(doc.certainty * 100).toFixed(0)}%)`
    ).join('\n');

    await respond(`**Answer:** ${answer}\n\n**Sources:**\n${sources}`);

  } catch (error) {
    console.error('Query error:', error);
    await respond('❌ Error searching documents.');
  }
});

// Ask command (alias for query)
app.command('/ask', async ({ command, ack, respond }) => {
  await ack();

  const query = command.text;
  if (!query) {
    await respond('Usage: `/ask [your question]`');
    return;
  }

  try {
    await respond('🔍 Searching...');

    const results = await queryDocuments(query, command.user_id);

    if (results.length === 0) {
      await respond('No relevant documents found.');
      return;
    }

    const answer = results[0].answer || 'Found relevant documents.';
    const sources = results.slice(0, 3).map((doc, i) =>
      `${i + 1}. ${doc.fileName} (${(doc.certainty * 100).toFixed(0)}%)`
    ).join('\n');

    await respond(`**Answer:** ${answer}\n\n**Sources:**\n${sources}`);

  } catch (error) {
    console.error('Query error:', error);
    await respond('❌ Error searching documents.');
  }
});

// Natural language processing
app.message(async ({ message, say }) => {
  if (message.subtype || !message.text || message.text.startsWith('/')) return;

  const text = message.text.toLowerCase();

  // Handle greetings
  const greetings = ['hi', 'hello', 'hey', 'good morning', 'good afternoon'];
  if (greetings.some(greeting => text.includes(greeting))) {
    await say({
      thread_ts: message.ts,
      text: `Hello! I'm your CFO assistant. You can:\n• Upload financial documents for analysis\n• Use \`/query [question]\` to search documents\n• Ask questions about your finances`
    });
    return;
  }

  const isQuestion = text.includes('?') ||
    ['what', 'how', 'when', 'where', 'why', 'show', 'find'].some(word => text.includes(word));

  if (isQuestion) {
    try {
      const results = await queryDocuments(message.text, message.user);

      if (results.length > 0) {
        const answer = results[0].answer || 'Found relevant information.';
        const source = results[0].fileName;

        await say({
          thread_ts: message.ts,
          text: `${answer}\n\n*Source: ${source}*`
        });
      }

    } catch (error) {
      console.error('NLP error:', error);
    }
  }
});

async function start() {
  console.log('🚀 Starting basic CFO bot...');

  try {
    await setupWeaviate();
    console.log('✅ Weaviate connected');

    await app.start(3000);
    console.log('⚡️ Bot running on port 3000');

  } catch (error) {
    console.error('Failed to start:', error);
    process.exit(1);
  }
}

start();