import weaviate from 'weaviate-ts-client';
import { OpenAI } from 'openai';
import dotenv from 'dotenv';

dotenv.config();

let client;
let openai;

const SCHEMA = {
  class: 'CFODocument',
  description: 'CFO financial documents',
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
      description: 'Document content'
    },
    {
      name: 'fileName',
      dataType: ['string'],
      description: 'File name'
    },
    {
      name: 'documentType',
      dataType: ['string'],
      description: 'Document type'
    },
    {
      name: 'userId',
      dataType: ['string'],
      description: 'User ID'
    },
    {
      name: 'uploadDate',
      dataType: ['date'],
      description: 'Upload date'
    },
    {
      name: 'summary',
      dataType: ['text'],
      description: 'Document summary'
    }
  ]
};

export async function setupWeaviate() {
  try {
    console.log('🔍 Debug - Environment variables:');
    console.log('WEAVIATE_HOST:', process.env.WEAVIATE_HOST);
    console.log('WEAVIATE_SCHEME:', process.env.WEAVIATE_SCHEME);
    console.log('WEAVIATE_API_KEY exists:', !!process.env.WEAVIATE_API_KEY);
    console.log('OPENAI_API_KEY exists:', !!process.env.OPENAI_API_KEY);

    const weaviateConfig = {
      scheme: process.env.WEAVIATE_SCHEME || 'http',
      host: process.env.WEAVIATE_HOST || 'localhost:8080'
    };

    if (process.env.WEAVIATE_API_KEY) {
      weaviateConfig.apiKey = new weaviate.ApiKey(process.env.WEAVIATE_API_KEY);
      console.log('✅ Weaviate API key configured');
    } else {
      console.log('❌ No Weaviate API key found');
    }

    if (process.env.OPENAI_API_KEY) {
      weaviateConfig.headers = {
        'X-OpenAI-Api-Key': process.env.OPENAI_API_KEY
      };
      console.log('✅ OpenAI API key configured');
    } else {
      console.log('❌ No OpenAI API key found');
    }

    console.log('🔧 Final config:', JSON.stringify({
      scheme: weaviateConfig.scheme,
      host: weaviateConfig.host,
      hasApiKey: !!weaviateConfig.apiKey,
      hasHeaders: !!weaviateConfig.headers
    }, null, 2));

    client = weaviate.client(weaviateConfig);

    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const schemaExists = await checkSchemaExists();

    if (!schemaExists) {
      await createSchema();
      console.log('✅ Schema created');
    }

    return client;

  } catch (error) {
    console.error('Weaviate setup error:', error);
    throw error;
  }
}

async function checkSchemaExists() {
  try {
    const schema = await client.schema.getter().do();
    return schema.classes.some(c => c.class === 'CFODocument');
  } catch (error) {
    return false;
  }
}

async function createSchema() {
  await client.schema.classCreator().withClass(SCHEMA).do();
}

export async function storeDocument(content, metadata) {
  try {
    const summary = await generateSummary(content);

    const documentData = {
      content: content.substring(0, 50000),
      fileName: metadata.fileName,
      documentType: metadata.documentType,
      userId: metadata.userId,
      uploadDate: metadata.uploadDate,
      summary
    };

    const embedding = await generateEmbedding(content);

    const result = await client.data
      .creator()
      .withClassName('CFODocument')
      .withProperties(documentData)
      .withVector(embedding)
      .do();

    return result.id;

  } catch (error) {
    console.error('Storage error:', error);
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
          content: 'Summarize this financial document in 2-3 sentences.'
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
    console.error('Summary error:', error);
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
    console.error('Embedding error:', error);
    throw error;
  }
}

export { client };