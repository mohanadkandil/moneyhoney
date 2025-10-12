import { OpenAI } from 'openai';
import { config } from '../config.js';

const openai = new OpenAI({
  apiKey: config.openai.apiKey
});

export function chunkDocument(text, fileName, metadata) {
  const chunks = [];
  const chunkSize = 800; // Optimal size for embeddings
  const overlap = 200; // Overlap for context preservation

  // Clean and prepare text
  const cleanText = text.replace(/\s+/g, ' ').trim();

  // For financial documents, try semantic chunking first
  const semanticChunks = semanticChunking(cleanText, fileName);

  if (semanticChunks.length > 0) {
    return semanticChunks.map((chunk, index) => ({
      content: chunk.text,
      chunkIndex: index,
      documentId: generateDocumentId(fileName, metadata.userId),
      keywords: extractKeywords(chunk.text),
      ...metadata,
      summary: chunk.summary || null
    }));
  }

  // Fallback to sliding window chunking
  for (let i = 0; i < cleanText.length; i += chunkSize - overlap) {
    const chunk = cleanText.slice(i, i + chunkSize);

    if (chunk.trim().length < 50) continue; // Skip tiny chunks

    chunks.push({
      content: chunk,
      chunkIndex: chunks.length,
      documentId: generateDocumentId(fileName, metadata.userId),
      keywords: extractKeywords(chunk),
      ...metadata,
      summary: null
    });
  }

  return chunks;
}

function semanticChunking(text, fileName) {
  const chunks = [];

  // Split by logical sections for financial documents
  const patterns = [
    /(?:^|\n)(?:SUMMARY|OVERVIEW|TOTAL|BALANCE|STATEMENT)[\s:]/gi,
    /(?:^|\n)(?:TRANSACTION|PAYMENT|DEPOSIT|WITHDRAWAL)[\s:]/gi,
    /(?:^|\n)(?:INVOICE|BILL|RECEIPT)[\s#:]/gi,
    /(?:^|\n)(?:DATE|PERIOD|FROM|TO)[\s:]/gi,
  ];

  let lastIndex = 0;
  const sections = [];

  patterns.forEach(pattern => {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        const section = text.slice(lastIndex, match.index).trim();
        if (section.length > 100) {
          sections.push({
            text: section,
            type: 'content'
          });
        }
      }
      lastIndex = match.index;
    }
  });

  // Add remaining text
  if (lastIndex < text.length) {
    const remaining = text.slice(lastIndex).trim();
    if (remaining.length > 100) {
      sections.push({
        text: remaining,
        type: 'content'
      });
    }
  }

  // If no semantic sections found, return empty array for fallback
  return sections.length > 1 ? sections : [];
}

function extractKeywords(text) {
  const keywords = new Set();

  // Financial keywords
  const financeKeywords = [
    'salary', 'income', 'expense', 'payment', 'invoice', 'receipt',
    'balance', 'deposit', 'withdrawal', 'transfer', 'tax', 'fee',
    'interest', 'loan', 'credit', 'debit', 'statement', 'account'
  ];

  financeKeywords.forEach(keyword => {
    if (text.toLowerCase().includes(keyword)) {
      keywords.add(keyword);
    }
  });

  // Extract amounts
  const amounts = text.match(/\$?\d+(?:,\d{3})*(?:\.\d{2})?/g);
  if (amounts) {
    amounts.forEach(amount => keywords.add(amount));
  }

  // Extract dates
  const dates = text.match(/\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/g);
  if (dates) {
    dates.forEach(date => keywords.add(date));
  }

  // Extract company/bank names (capitalized words)
  const entities = text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g);
  if (entities) {
    entities.slice(0, 10).forEach(entity => keywords.add(entity));
  }

  return Array.from(keywords);
}

function generateDocumentId(fileName, userId) {
  return `${userId}_${fileName}_${Date.now()}`;
}

export async function generateChunkSummary(chunkText) {
  try {
    if (chunkText.length < 200) return null;

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'Summarize this financial document chunk in 1 sentence. Focus on key financial data, amounts, and context.'
        },
        {
          role: 'user',
          content: chunkText.substring(0, 1000)
        }
      ],
      max_tokens: 50,
      temperature: 0.3
    });

    return completion.choices[0].message.content;

  } catch (error) {
    console.error('Chunk summary error:', error);
    return null;
  }
}