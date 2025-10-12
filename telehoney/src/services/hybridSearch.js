import { client } from './weaviate.js';
import { generateQueryEmbedding } from './queryService.js';

export async function hybridSearch(query, userId, limit = 5) {
  try {
    // Vector search
    const vectorResults = await vectorSearch(query, userId, limit * 2);

    // Keyword search
    const keywordResults = await keywordSearch(query, userId, limit);

    // Combine and re-rank
    const combinedResults = combineSearchResults(vectorResults, keywordResults);

    // Group by document to avoid duplicate chunks
    const groupedResults = groupByDocument(combinedResults);

    return groupedResults.slice(0, limit);

  } catch (error) {
    console.error('Hybrid search error:', error);
    return [];
  }
}

async function vectorSearch(query, userId, limit) {
  try {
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
        'documentId',
        'chunkIndex',
        'keywords',
        '_additional { certainty distance }'
      ])
      .withNearVector({
        vector: queryEmbedding,
        certainty: 0.6
      })
      .withWhere({
        path: ['userId'],
        operator: 'Equal',
        valueString: userId
      })
      .withLimit(limit)
      .do();

    if (!result.data.Get.FinanceDocument) {
      return [];
    }

    return result.data.Get.FinanceDocument.map(doc => ({
      ...doc,
      certainty: doc._additional.certainty,
      distance: doc._additional.distance,
      searchType: 'vector'
    }));

  } catch (error) {
    console.error('Vector search error:', error);
    return [];
  }
}

async function keywordSearch(query, userId, limit) {
  try {
    const queryKeywords = extractQueryKeywords(query);
    if (queryKeywords.length === 0) return [];

    // Build keyword search filter
    const keywordFilters = queryKeywords.map(keyword => ({
      path: ['keywords'],
      operator: 'ContainsAny',
      valueStringArray: [keyword]
    }));

    const whereFilter = {
      operator: 'And',
      operands: [
        {
          path: ['userId'],
          operator: 'Equal',
          valueString: userId
        },
        {
          operator: 'Or',
          operands: keywordFilters
        }
      ]
    };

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
        'documentId',
        'chunkIndex',
        'keywords'
      ])
      .withWhere(whereFilter)
      .withLimit(limit)
      .do();

    if (!result.data.Get.FinanceDocument) {
      return [];
    }

    return result.data.Get.FinanceDocument.map(doc => ({
      ...doc,
      certainty: calculateKeywordRelevance(query, doc.keywords || []),
      searchType: 'keyword'
    }));

  } catch (error) {
    console.error('Keyword search error:', error);
    return [];
  }
}

function extractQueryKeywords(query) {
  const keywords = new Set();

  // Financial terms
  const financeTerms = [
    'salary', 'income', 'expense', 'payment', 'invoice', 'receipt',
    'balance', 'deposit', 'withdrawal', 'transfer', 'tax', 'fee',
    'interest', 'loan', 'credit', 'debit', 'statement', 'account',
    'revolut', 'bank', 'money', 'total', 'amount'
  ];

  financeTerms.forEach(term => {
    if (query.toLowerCase().includes(term)) {
      keywords.add(term);
    }
  });

  // Extract amounts
  const amounts = query.match(/\$?\d+(?:,\d{3})*(?:\.\d{2})?/g);
  if (amounts) {
    amounts.forEach(amount => keywords.add(amount));
  }

  // Extract important words (longer than 3 chars)
  const words = query.toLowerCase().match(/\b\w{4,}\b/g);
  if (words) {
    words.slice(0, 5).forEach(word => keywords.add(word)); // Limit to top 5 words
  }

  return Array.from(keywords);
}

function calculateKeywordRelevance(query, docKeywords) {
  const queryKeywords = extractQueryKeywords(query);
  if (queryKeywords.length === 0) return 0.5;

  const matches = queryKeywords.filter(keyword =>
    docKeywords.some(docKeyword =>
      docKeyword.toLowerCase().includes(keyword.toLowerCase())
    )
  );

  return Math.min(0.9, 0.5 + (matches.length / queryKeywords.length) * 0.4);
}

function combineSearchResults(vectorResults, keywordResults) {
  const resultMap = new Map();

  // Add vector results
  vectorResults.forEach(doc => {
    const key = `${doc.documentId || doc.fileName}-${doc.chunkIndex || 0}`;
    resultMap.set(key, {
      ...doc,
      vectorScore: doc.certainty,
      keywordScore: 0
    });
  });

  // Add keyword results or update existing
  keywordResults.forEach(doc => {
    const key = `${doc.documentId || doc.fileName}-${doc.chunkIndex || 0}`;
    if (resultMap.has(key)) {
      const existing = resultMap.get(key);
      existing.keywordScore = doc.certainty;
      // Hybrid scoring: 70% vector, 30% keyword
      existing.certainty = (existing.vectorScore * 0.7) + (doc.certainty * 0.3);
    } else {
      resultMap.set(key, {
        ...doc,
        vectorScore: 0,
        keywordScore: doc.certainty
      });
    }
  });

  return Array.from(resultMap.values())
    .sort((a, b) => b.certainty - a.certainty);
}

function groupByDocument(results) {
  const documentMap = new Map();

  results.forEach(chunk => {
    const docKey = chunk.documentId || chunk.fileName;

    if (!documentMap.has(docKey)) {
      documentMap.set(docKey, {
        ...chunk,
        chunks: [chunk]
      });
    } else {
      const existing = documentMap.get(docKey);
      existing.chunks.push(chunk);
      // Keep the highest scoring chunk as representative
      if (chunk.certainty > existing.certainty) {
        Object.assign(existing, chunk);
      }
    }
  });

  return Array.from(documentMap.values())
    .sort((a, b) => b.certainty - a.certainty);
}