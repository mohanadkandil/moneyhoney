import weaviate from 'weaviate-ts-client';
import { OpenAI } from 'openai';
import { config } from '../config.js';

let client;
let openai;

const FINANCE_SCHEMA = {
  class: 'FinanceDocument',
  description: 'A financial document chunk for better retrieval',
  vectorizer: 'text2vec-openai',
  moduleConfig: {
    'text2vec-openai': {
      model: 'ada',
      modelVersion: '002',
      type: 'text'
    }
  },
  properties: [
    {
      name: 'content',
      dataType: ['text'],
      description: 'The chunk text content'
    },
    {
      name: 'fileName',
      dataType: ['string'],
      description: 'Original file name'
    },
    {
      name: 'documentType',
      dataType: ['string'],
      description: 'Type of financial document'
    },
    {
      name: 'userId',
      dataType: ['string'],
      description: 'Telegram user ID'
    },
    {
      name: 'uploadDate',
      dataType: ['date'],
      description: 'When the document was uploaded'
    },
    {
      name: 'mimeType',
      dataType: ['string'],
      description: 'MIME type of the original file'
    },
    {
      name: 'summary',
      dataType: ['text'],
      description: 'AI-generated summary of the chunk'
    },
    {
      name: 'amounts',
      dataType: ['string[]'],
      description: 'Extracted monetary amounts'
    },
    {
      name: 'dates',
      dataType: ['string[]'],
      description: 'Extracted dates'
    },
    {
      name: 'chunkIndex',
      dataType: ['int'],
      description: 'Index of this chunk in the document'
    },
    {
      name: 'documentId',
      dataType: ['string'],
      description: 'Parent document identifier'
    },
    {
      name: 'keywords',
      dataType: ['string[]'],
      description: 'Extracted keywords for hybrid search'
    }
  ]
};

export async function setupWeaviate() {
  try {
    const weaviateConfig = {
      scheme: config.weaviate.scheme,
      host: config.weaviate.host
    };

    if (config.weaviate.apiKey) {
      weaviateConfig.apiKey = new weaviate.ApiKey(config.weaviate.apiKey);
    }

    if (config.openai.apiKey) {
      weaviateConfig.headers = {
        'X-OpenAI-Api-Key': config.openai.apiKey
      };
    }

    client = weaviate.client(weaviateConfig);

    openai = new OpenAI({
      apiKey: config.openai.apiKey
    });

    const schemaExists = await checkSchemaExists();

    if (!schemaExists) {
      await createSchema();
      console.log('✅ Weaviate schema created');
    } else {
      console.log('✅ Weaviate schema already exists');
    }

    return client;

  } catch (error) {
    console.error('Weaviate setup error:', error);
    throw error;
  }
}

async function checkSchemaExists() {
  try {
    const schema = await client.schema
      .getter()
      .do();

    return schema.classes.some(c => c.class === 'FinanceDocument');
  } catch (error) {
    console.error('Schema check error:', error);
    return false;
  }
}

async function createSchema() {
  try {
    await client.schema
      .classCreator()
      .withClass(FINANCE_SCHEMA)
      .do();
  } catch (error) {
    console.error('Schema creation error:', error);
    throw error;
  }
}

export async function storeDocument(content, metadata) {
  try {
    const { chunkDocument, generateChunkSummary } = await import('./chunkingService.js');

    // Create chunks from the document
    const chunks = chunkDocument(content, metadata.fileName, metadata);

    const storedChunks = [];

    for (const chunk of chunks) {
      // Generate summary for larger chunks
      if (chunk.content.length > 300) {
        chunk.summary = await generateChunkSummary(chunk.content);
      }

      // Extract financial data from chunk
      const { amounts, dates } = extractFinancialData(chunk.content);
      chunk.amounts = amounts;
      chunk.dates = dates;

      // Generate embedding for chunk
      const embedding = await generateEmbedding(chunk.content);

      // Store chunk in Weaviate
      const result = await client.data
        .creator()
        .withClassName('FinanceDocument')
        .withProperties(chunk)
        .withVector(embedding)
        .do();

      storedChunks.push(result.id);
    }

    // Return the first chunk ID as the document ID
    return storedChunks[0];

  } catch (error) {
    console.error('Document storage error:', error);
    throw error;
  }
}

async function generateSummary(text) {
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'Summarize this financial document in 2-3 sentences. Focus on key amounts, dates, and parties involved.'
        },
        {
          role: 'user',
          content: text.substring(0, 3000)
        }
      ],
      max_tokens: 100,
      temperature: 0.3
    });

    return completion.choices[0].message.content;

  } catch (error) {
    console.error('Summary generation error:', error);
    return 'Summary not available';
  }
}

async function generateEmbedding(text) {
  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-ada-002',
      input: text.substring(0, 8000)
    });

    return response.data[0].embedding;

  } catch (error) {
    console.error('Embedding generation error:', error);
    throw error;
  }
}

function extractFinancialData(text) {
  const amounts = [];
  const dates = [];

  const amountRegex = /\$?\d+(?:,\d{3})*(?:\.\d{2})?/g;
  const dateRegex = /\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/g;

  const foundAmounts = text.match(amountRegex);
  if (foundAmounts) {
    amounts.push(...foundAmounts.slice(0, 10));
  }

  const foundDates = text.match(dateRegex);
  if (foundDates) {
    dates.push(...foundDates.slice(0, 10));
  }

  return { amounts, dates };
}

export { client };