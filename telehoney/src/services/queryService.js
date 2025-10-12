import { client } from './weaviate.js';
import { OpenAI } from 'openai';
import { config } from '../config.js';

const openai = new OpenAI({
  apiKey: config.openai.apiKey
});

export async function queryDocuments(query, userId, limit = 5) {
  try {
    const { hybridSearch } = await import('./hybridSearch.js');

    // Use hybrid search for better results
    const documents = await hybridSearch(query, userId, limit);

    if (documents.length === 0) {
      return [];
    }

    const enhancedResults = await enhanceWithContext(query, documents);

    return enhancedResults;

  } catch (error) {
    console.error('Query error:', error);
    throw error;
  }
}

export async function generateQueryEmbedding(query) {
  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-ada-002',
      input: query
    });

    return response.data[0].embedding;

  } catch (error) {
    console.error('Query embedding error:', error);
    throw error;
  }
}

async function enhanceWithContext(query, documents) {
  try {
    if (documents.length === 0) return documents;

    const context = documents.map(doc =>
      `Document: ${doc.fileName}\nType: ${doc.documentType}\nSummary: ${doc.summary}\nContent snippet: ${doc.content.substring(0, 500)}`
    ).join('\n\n');

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a financial document assistant. Analyze the relevance of these documents to the user query and provide insights.'
        },
        {
          role: 'user',
          content: `Query: ${query}\n\nDocuments found:\n${context}\n\nProvide a brief analysis of how these documents relate to the query.`
        }
      ],
      max_tokens: 200,
      temperature: 0.3
    });

    const analysis = completion.choices[0].message.content;

    return documents.map((doc, index) => ({
      ...doc,
      analysis: index === 0 ? analysis : null
    }));

  } catch (error) {
    console.error('Context enhancement error:', error);
    return documents;
  }
}

export async function semanticSearch(query, userId, options = {}) {
  const {
    limit = 10,
    documentType = null,
    dateFrom = null,
    dateTo = null
  } = options;

  try {
    let whereFilter = {
      path: ['userId'],
      operator: 'Equal',
      valueString: userId
    };

    if (documentType) {
      whereFilter = {
        operator: 'And',
        operands: [
          whereFilter,
          {
            path: ['documentType'],
            operator: 'Equal',
            valueString: documentType
          }
        ]
      };
    }

    const queryEmbedding = await generateQueryEmbedding(query);

    const result = await client.graphql
      .get()
      .withClassName('FinanceDocument')
      .withFields([
        'content',
        'fileName',
        'documentType',
        'summary',
        'amounts',
        'dates',
        'uploadDate',
        '_additional { certainty }'
      ])
      .withNearVector({
        vector: queryEmbedding,
        certainty: 0.6
      })
      .withWhere(whereFilter)
      .withLimit(limit)
      .do();

    return result.data.Get.FinanceDocument || [];

  } catch (error) {
    console.error('Semantic search error:', error);
    throw error;
  }
}

export async function getDocumentsByType(userId, documentType) {
  try {
    const result = await client.graphql
      .get()
      .withClassName('FinanceDocument')
      .withFields([
        'fileName',
        'documentType',
        'summary',
        'uploadDate',
        'amounts'
      ])
      .withWhere({
        operator: 'And',
        operands: [
          {
            path: ['userId'],
            operator: 'Equal',
            valueString: userId
          },
          {
            path: ['documentType'],
            operator: 'Equal',
            valueString: documentType
          }
        ]
      })
      .do();

    return result.data.Get.FinanceDocument || [];

  } catch (error) {
    console.error('Get documents by type error:', error);
    throw error;
  }
}

export async function analyzeSpending(userId, startDate, endDate) {
  try {
    const documents = await getDocumentsByType(userId, 'invoice');

    const spending = {};

    documents.forEach(doc => {
      if (doc.amounts && doc.amounts.length > 0) {
        const amount = parseFloat(doc.amounts[0].replace(/[$,]/g, ''));
        const month = new Date(doc.uploadDate).toISOString().substring(0, 7);

        if (!spending[month]) {
          spending[month] = 0;
        }
        spending[month] += amount;
      }
    });

    return spending;

  } catch (error) {
    console.error('Spending analysis error:', error);
    throw error;
  }
}