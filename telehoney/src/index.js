import { Telegraf } from 'telegraf';
import { config } from './config.js';
import { setupWeaviate } from './services/weaviate.js';
import { processDocument } from './services/documentProcessor.js';
import { queryDocuments } from './services/queryService.js';
import FinancialAgent from './services/financialAgent.js';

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
    ctx.reply('🔍 Usage: /query [your question]\n\nExample: /query analyze my spending patterns');
    return;
  }

  const userId = ctx.from.id.toString();

  try {
    await ctx.reply('🤖 AI Agent analyzing your request...');

    const agent = new FinancialAgent(userId);
    const result = await agent.processQuery(args);

    if (result.success) {
      await ctx.reply(result.response);

      // Show additional information based on analysis type
      if (result.type === 'complex_analysis' && result.tasks_executed > 1) {
        await ctx.reply(`🔧 Completed ${result.tasks_executed} analysis tasks`);
      }

      if (result.sources && result.sources.length > 0) {
        let sourceInfo = `📊 **Sources** (${result.sources.length} docs):\n`;
        result.sources.slice(0, 3).forEach((doc, index) => {
          const relevance = (doc.certainty * 100).toFixed(0);
          sourceInfo += `${index + 1}. ${doc.fileName} (${relevance}% match)\n`;
        });
        await ctx.reply(sourceInfo);
      }

      if (result.iterations && result.iterations > 1) {
        await ctx.reply(`🔄 Refined analysis through ${result.iterations} iterations`);
      }
    } else {
      await ctx.reply(result.error || '❌ Unable to process your request. Please try again.');
    }

  } catch (error) {
    console.error('Agent query error:', error);
    await ctx.reply('❌ Error processing your request. Please try again.');
  }
});

bot.on('text', async (ctx) => {
  if (ctx.message.text.startsWith('/')) return;

  const userId = ctx.from.id.toString();
  const userMessage = ctx.message.text;

  try {
    // Determine if this is a financial query or casual conversation
    const isFinancialQuery = await isFinancialQuestion(userMessage);

    if (isFinancialQuery) {
      await ctx.reply('🤖 Let me analyze that for you...');

      const agent = new FinancialAgent(userId);
      const result = await agent.processQuery(userMessage);

      if (result.success) {
        await ctx.reply(result.response);

        // Add conversation to agent history
        agent.addToHistory(userMessage, result);

        // Show workflow type for transparency
        if (result.type !== 'simple_search') {
          await ctx.reply(`ℹ️ Analysis type: ${result.type.replace('_', ' ')}`);
        }
      } else {
        await ctx.reply(result.error || 'Unable to analyze your request.');
      }
    } else {
      // Handle casual conversation
      const aiResponse = await generateCasualResponse(userMessage, userId);
      await ctx.reply(aiResponse);
    }

  } catch (error) {
    console.error('Message processing error:', error);
    await ctx.reply('❌ Sorry, I had trouble understanding. Try using /query for financial questions.');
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

// Helper function to determine if a message is financial-related
async function isFinancialQuestion(message) {
  const financialKeywords = [
    'money', 'expense', 'income', 'budget', 'spending', 'cost', 'price',
    'invoice', 'receipt', 'payment', 'transaction', 'bank', 'account',
    'profit', 'loss', 'revenue', 'tax', 'financial', 'finance', 'cash',
    'salary', 'wages', 'earn', 'save', 'savings', 'investment', 'debt',
    'loan', 'credit', 'debit', 'balance', 'statement', 'report'
  ];

  const questionWords = ['what', 'how', 'when', 'where', 'why', 'show', 'find', 'analyze', 'calculate'];

  const lowerMessage = message.toLowerCase();

  // Check if it contains financial keywords
  const hasFinancialKeywords = financialKeywords.some(keyword =>
    lowerMessage.includes(keyword)
  );

  // Check if it's phrased as a question
  const isQuestion = questionWords.some(word => lowerMessage.includes(word)) ||
                    lowerMessage.includes('?');

  return hasFinancialKeywords || (isQuestion && lowerMessage.length > 10);
}

// Generate casual conversational responses
async function generateCasualResponse(userMessage, userId) {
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
          content: `You are a friendly finance assistant. You're having a casual conversation but can help with financial document management.

Guidelines:
- Be conversational and friendly
- If they're greeting, greet back warmly
- Suggest financial features naturally when relevant
- Keep responses brief (1-2 sentences)
- Use appropriate emojis`
        },
        {
          role: 'user',
          content: userMessage
        }
      ],
      max_tokens: 100,
      temperature: 0.7
    });

    return completion.choices[0].message.content;

  } catch (error) {
    console.error('Casual response error:', error);

    // Simple fallback responses
    const greetings = ['hi', 'hello', 'hey'];
    const howAreYou = ['how are you', 'how you doing', 'whats up'];

    const lowerMessage = userMessage.toLowerCase();

    if (greetings.some(greeting => lowerMessage.includes(greeting))) {
      return "Hello! 👋 I'm here to help you with your financial documents. Upload documents or ask me questions!";
    }

    if (howAreYou.some(phrase => lowerMessage.includes(phrase))) {
      return "I'm doing great! 😊 Ready to help you analyze your financial documents. What can I do for you?";
    }

    return "I'm here to help with your financial documents! 📊 Try uploading a document or use /query for analysis.";
  }
}

async function initialize() {
  console.log('🚀 Starting Enhanced Finance Document Bot...');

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