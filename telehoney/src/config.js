import dotenv from 'dotenv';
dotenv.config();

export const config = {
  telegram: {
    token: process.env.TELEGRAM_BOT_TOKEN
  },
  weaviate: {
    host: process.env.WEAVIATE_HOST || 'localhost:8080',
    scheme: process.env.WEAVIATE_SCHEME || 'http',
    apiKey: process.env.WEAVIATE_API_KEY
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY
  }
};