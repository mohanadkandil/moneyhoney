import { Telegraf } from 'telegraf';
import { config } from './config.js';
import { setupWeaviate } from './services/weaviate.js';
import { processDocument } from './services/documentProcessor.js';
import { queryDocuments } from './services/queryService.js';

const bot = new Telegraf(config.telegram.token);

bot.start((ctx) => {
  ctx.reply(`Welcome to Finance Document Bot! 📊

Here's what I can do:
📎 Send me any financial document (PDF, image, etc.)
💾 I'll analyze and store it securely
🔍 Ask me questions about your documents

Commands:
/start - Show this message
/query - Search your documents
/stats - View your document statistics

Just send me a document to get started!`);
});

bot.on('document', async (ctx) => {
  const { file_id, file_name, mime_type } = ctx.message.document;

  try {
    await ctx.reply('📥 Received your document. Processing...');

    const fileLink = await ctx.telegram.getFileLink(file_id);
    const userId = ctx.from.id.toString();

    const result = await processDocument({
      fileUrl: fileLink.href,
      fileName: file_name,
      mimeType: mime_type,
      userId
    });

    await ctx.reply(`✅ Document processed successfully!
📄 Name: ${file_name}
🏷️ Type: ${result.documentType}
📊 Extracted ${result.extractedText.length} characters
💾 Stored in database with ID: ${result.id}`);

  } catch (error) {
    console.error('Document processing error:', error);
    await ctx.reply('❌ Error processing document. Please try again.');
  }
});

bot.on('photo', async (ctx) => {
  try {
    await ctx.reply('📷 Received image. Processing with OCR...');

    const photos = ctx.message.photo;
    const fileId = photos[photos.length - 1].file_id;
    const fileLink = await ctx.telegram.getFileLink(fileId);
    const userId = ctx.from.id.toString();

    const result = await processDocument({
      fileUrl: fileLink.href,
      fileName: `image_${Date.now()}.jpg`,
      mimeType: 'image/jpeg',
      userId,
      isImage: true
    });

    await ctx.reply(`✅ Image processed successfully!
🔍 Extracted ${result.extractedText.length} characters
💾 Stored with ID: ${result.id}`);

  } catch (error) {
    console.error('Image processing error:', error);
    await ctx.reply('❌ Error processing image. Please try again.');
  }
});

bot.command('query', async (ctx) => {
  const args = ctx.message.text.split(' ').slice(1).join(' ');

  if (!args) {
    ctx.reply('🔍 Usage: /query [your question]\n\nExample: /query show me all invoices from last month');
    return;
  }

  const userId = ctx.from.id.toString();

  try {
    await ctx.reply('🔎 Searching your documents...');

    const results = await queryDocuments(args, userId);

    if (results.length === 0) {
      await ctx.reply('No relevant documents found. Try uploading more documents or refining your query.');
      return;
    }

    // Generate AI-powered answer based on query and documents
    const aiAnswer = await generateQueryAnswer(args, results);

    if (aiAnswer) {
      await ctx.reply(aiAnswer);
    }

    // Show document sources (shorter format)
    let response = `📊 **Sources** (${results.length} docs):\n`;

    results.slice(0, 3).forEach((doc, index) => {
      const relevance = (doc.certainty * 100).toFixed(0);
      response += `${index + 1}. ${doc.fileName} (${relevance}% match)\n`;
    });

    if (results.length > 3) {
      response += `... and ${results.length - 3} more`;
    }

    await ctx.reply(response);

  } catch (error) {
    console.error('Query error:', error);
    await ctx.reply('❌ Error searching documents. Please try again.');
  }
});

bot.on('text', async (ctx) => {
  if (ctx.message.text.startsWith('/')) return;

  const userId = ctx.from.id.toString();
  const userMessage = ctx.message.text;

  try {
    const aiResponse = await generateAIResponse(userMessage, userId);
    await ctx.reply(aiResponse);

  } catch (error) {
    console.error('AI response error:', error);
    await ctx.reply('❌ Sorry, I had trouble understanding. Try again or use /query to search documents.');
  }
});

bot.command('stats', async (ctx) => {
  const userId = ctx.from.id.toString();

  try {
    const stats = await getUserStats(userId);
    await ctx.reply(`📊 Your Document Statistics:

Total Documents: ${stats.totalDocuments}
Document Types: ${stats.types.join(', ')}
Total Storage: ${stats.totalSize}
Last Upload: ${stats.lastUpload}`);
  } catch (error) {
    await ctx.reply('❌ Error fetching statistics.');
  }
});

async function getUserStats(userId) {
  return {
    totalDocuments: 0,
    types: ['invoices', 'statements'],
    totalSize: '0 MB',
    lastUpload: 'N/A'
  };
}

async function generateAIResponse(userMessage, userId) {
  try {
    const { OpenAI } = await import('openai');
    const openai = new OpenAI({
      apiKey: config.openai.apiKey
    });

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: `You are a helpful finance document assistant bot. You help users manage their financial documents through Telegram.

Key points:
- You can process PDFs, images, and documents
- You store documents with AI embeddings for semantic search
- Users can upload documents or use /query to search them
- Be conversational, friendly, and helpful
- If they ask about documents, suggest they upload some or use /query
- Keep responses concise (2-3 sentences max)
- Use emojis appropriately`
        },
        {
          role: 'user',
          content: userMessage
        }
      ],
      max_tokens: 150,
      temperature: 0.7
    });

    return completion.choices[0].message.content;

  } catch (error) {
    console.error('OpenAI response error:', error);

    // Fallback responses if OpenAI fails
    const fallbacks = [
      "I'm here to help with your financial documents! 📊 Upload documents or use /query to search.",
      "Hello! I can process your financial documents and help you search them. Try uploading a file! 📄",
      "I'm your finance assistant! Send me documents or ask questions using /query. 💼"
    ];

    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }
}

async function generateQueryAnswer(query, documents) {
  try {
    if (!documents || documents.length === 0) return null;

    const { OpenAI } = await import('openai');
    const openai = new OpenAI({
      apiKey: config.openai.apiKey
    });

    // Create context from top documents
    const context = documents.slice(0, 3).map(doc =>
      `Document: ${doc.fileName}\nType: ${doc.documentType}\nContent: ${doc.summary || doc.content?.substring(0, 500) || 'No content available'}`
    ).join('\n\n');

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: `You are a financial assistant analyzing user documents. Answer the user's question based ONLY on the provided document context. Be concise, specific, and include relevant numbers/amounts when available.

Rules:
- Answer in 2-3 sentences max
- Include specific amounts, dates, or facts from documents
- If you can't answer from the context, say "I need more specific document content to answer that"
- Use a confident, helpful tone`
        },
        {
          role: 'user',
          content: `Question: ${query}\n\nDocument Context:\n${context}\n\nAnswer:`
        }
      ],
      max_tokens: 120,
      temperature: 0.3
    });

    return completion.choices[0].message.content;

  } catch (error) {
    console.error('Query answer generation error:', error);
    return null;
  }
}

async function initialize() {
  console.log('🚀 Starting Finance Document Bot...');

  try {
    await setupWeaviate();
    console.log('✅ Weaviate connected');

    await bot.launch();
    console.log('✅ Bot is running!');

  } catch (error) {
    console.error('Failed to start bot:', error);
    process.exit(1);
  }
}

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));

initialize();