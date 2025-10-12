# Basic CFO Slack Bot

Simple Slack bot for uploading financial documents to Weaviate and answering questions about them.

## Features

- **Document Upload** - Upload PDFs, images, and text files via Slack
- **Document Storage** - Stores documents in Weaviate with embeddings
- **Q&A** - Ask questions about your documents using `/query` or natural language
- **Basic Classification** - Identifies document types (P&L, Balance Sheet, etc.)

## Setup

### 1. Install Dependencies
```bash
cd cfo-basic
npm install
```

### 2. Configuration
```bash
cp .env.example .env
```

Update `.env`:
```env
SLACK_BOT_TOKEN=xoxb-your-bot-token
SLACK_SIGNING_SECRET=your-signing-secret
SLACK_APP_TOKEN=xapp-your-app-token

WEAVIATE_HOST=localhost:8080
WEAVIATE_SCHEME=http

OPENAI_API_KEY=your-openai-api-key
```

### 3. Start Weaviate
```bash
docker run -p 8080:8080 semitechnologies/weaviate:latest
```

### 4. Run Bot
```bash
npm start
```

## Usage

### Upload Documents
- Simply upload any financial document to Slack
- Bot will process and store it automatically

### Ask Questions
- Use `/query what was our revenue?`
- Or ask naturally: "What was our revenue last quarter?"

### Supported Documents
- PDFs
- Images (with OCR)
- Text files
- Excel files (basic support)

## Example

```
User: uploads quarterly_report.pdf
Bot: ✅ Processed: quarterly_report.pdf
     Type: income_statement
     Stored in database.

User: /query what was our net income?
Bot: **Answer:** Based on the quarterly report, net income was $2.5M for Q3 2024.

     **Sources:**
     1. quarterly_report.pdf (89%)
```

That's it! Basic document storage and Q&A functionality.