import { client } from './weaviate.js';
import { OpenAI } from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

export async function queryDocuments(query, userId, limit = 3) {
  try {
    const queryEmbedding = await generateQueryEmbedding(query);

    const result = await client.graphql
      .get()
      .withClassName('CFODocument')
      .withFields([
        'content',
        'fileName',
        'documentType',
        'summary',
        'uploadDate',
        '_additional { certainty }'
      ])
      .withNearVector({
        vector: queryEmbedding,
        certainty: 0.7
      })
      .withWhere({
        path: ['userId'],
        operator: 'Equal',
        valueString: userId
      })
      .withLimit(limit)
      .do();

    if (!result.data.Get.CFODocument) {
      return [];
    }

    const documents = result.data.Get.CFODocument.map(doc => ({
      ...doc,
      certainty: doc._additional.certainty
    }));

    // Generate answer from top document
    if (documents.length > 0) {
      const answer = await generateAnswer(query, documents[0]);
      documents[0].answer = answer;
    }

    return documents;

  } catch (error) {
    console.error('Query error:', error);
    throw error;
  }
}

async function generateQueryEmbedding(query) {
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

async function generateAnswer(query, document) {
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a CFO assistant. Answer the question based on the document content. Be concise and specific.'
        },
        {
          role: 'user',
          content: `Question: ${query}\n\nDocument: ${document.fileName}\nType: ${document.documentType}\nContent: ${document.content?.substring(0, 2000) || document.summary}\n\nAnswer:`
        }
      ],
      max_tokens: 150,
      temperature: 0.3
    });

    return completion.choices[0].message.content;

  } catch (error) {
    console.error('Answer generation error:', error);
    return 'Based on the document, relevant information was found.';
  }
}