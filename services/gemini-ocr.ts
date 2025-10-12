import { GoogleGenerativeAI } from '@google/generative-ai';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';

if (!GEMINI_API_KEY) {
  console.warn('Gemini API key not found. Please set EXPO_PUBLIC_GEMINI_API_KEY in .env');
}

// Initialize Gemini client
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

export interface OCRResult {
  success: boolean;
  text?: string;
  error?: string;
}

/**
 * Extract text from an image or PDF using Gemini Flash 2 with OCR
 */
export async function extractTextWithOCR(
  base64Data: string,
  mimeType: string
): Promise<OCRResult> {
  try {
    console.log('=== Starting Gemini OCR ===');
    console.log('MIME type:', mimeType);

    if (!GEMINI_API_KEY) {
      throw new Error('Gemini API key is not configured');
    }

    // Use Gemini Flash 2.0 model
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

    console.log('Processing document with Gemini Flash 2...');

    // Prepare the image/document for OCR
    const imagePart = {
      inlineData: {
        data: base64Data,
        mimeType: mimeType,
      },
    };

    const prompt = `You are a financial data parser. Extract all transactions from the provided OCR text and output them in a precise structured format.

For each transaction, extract exactly:

- Date → Format as YYYY-MM-DD if possible. If not readable, keep original.
- Description → Merchant or transaction name, concise but clear.
- Amount → Use negative values for expenses and positive for income.
- Balance → Account balance after transaction. If unavailable, put "N/A".
- Suggested_Category → Choose exactly ONE from this controlled list:

  • Housing & Rent
  • Transfers & Debt Payments
  • Food & Groceries
  • Cafes & Fast Food
  • Online Shopping & Retail
  • Entertainment & Leisure
  • Transport & Mobility
  • Insurance & Bills
  • Healthcare & Pharmacy
  • Personal Care & Clothing
  • Subscriptions & Digital Services
  • Business & API SaaS
  • Penalties / Late Fees
  • Income
  • Refunds / Peer Reimbursements
  • Misc

Output the transactions ONLY in this exact pipe-delimited format, including the header:

Date | Description | Amount | Balance | Suggested_Category

Example rows (format reference only, do not repeat them in the output):
2025-06-01 | Rewe Supermarket | -25.50 | 500.00 | Food & Groceries
2025-06-02 | Salary Payment | +2000.00 | 2500.00 | Income
2025-06-03 | Amazon | -45.99 | 2454.01 | Online Shopping & Retail
2025-06-04 | Netflix | -12.99 | 2441.02 | Subscriptions & Digital Services

Rules:
- Preserve chronological order.
- If a field is missing, write "N/A".
- DO NOT add commentary, titles, or explanations — only output rows.
- Never invent transactions; only use those detected.
- Categorize based on clear merchant logic (e.g., Amazon = Online Shopping, Uber = Transport).
- Use "Misc" only when no other category applies clearly.

Begin output now:
`;

    const result = await model.generateContent([prompt, imagePart]);
    const response = result.response;
    const text = response.text();

    console.log('✅ OCR completed successfully');
    console.log('Extracted text length:', text.length, 'characters');
    console.log('Preview (first 300 chars):', text.substring(0, 300));

    return {
      success: true,
      text: text,
    };
  } catch (error) {
    console.error('Error during OCR:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown OCR error',
    };
  }
}

/**
 * Extract text from a text file (CSV, TXT) and format it consistently
 */
export async function extractTextFromTextFile(base64Data: string): Promise<OCRResult> {
  try {
    console.log('=== Extracting text from text file ===');
    console.log('Input base64 length:', base64Data.length, 'characters');

    // Decode base64 to text
    const rawText = atob(base64Data);

    console.log('✅ Decoded raw text length:', rawText.length, 'characters');
    console.log('Raw text first 100 chars:', rawText.substring(0, 100));
    console.log('Raw text last 100 chars:', rawText.substring(rawText.length - 100));

    // Try to detect if it's a CSV and format it nicely
    const lines = rawText.split('\n');

    console.log('Total lines in raw text:', lines.length);

    // Check if it looks like a financial CSV
    if (lines.length > 1 && (lines[0].includes(',') || lines[0].includes('\t'))) {
      console.log('Detected CSV format, reformatting...');
      console.log('CSV header:', lines[0]);

      // Format as pipe-separated for consistency (without category initially)
      const formattedLines = [];
      let processedCount = 0;
      let skippedCount = 0;
      let errorCount = 0;

      console.log('Starting to process', lines.length - 1, 'transaction lines...');

      for (let i = 1; i < lines.length; i++) {
        try {
          const line = lines[i].trim();
          if (!line) {
            skippedCount++;
            continue;
          }

          // Log progress every 100 lines
          if (i % 100 === 0) {
            console.log(`Processing line ${i}/${lines.length}...`);
          }

          // Parse CSV line (handle both comma and tab separators)
          const fields = line.split(/[,\t]/);

          if (fields.length >= 10) {
            // CSV structure: Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance
            // Indices:         0    1        2            3              4          5      6    7        8      9
            const startedDate = fields[2]?.trim() || '';
            const completedDate = fields[3]?.trim() || '';
            const description = fields[4]?.trim() || 'N/A';
            const amount = fields[5]?.trim() || 'N/A';
            const balance = fields[9]?.trim() || 'N/A';

            // Use completed date if available, otherwise use started date
            // This handles PENDING transactions that don't have completed dates yet
            let transactionDate = completedDate || startedDate;

            // Skip if no date at all
            if (!transactionDate) {
              skippedCount++;
              continue;
            }

            // Extract just the date part (YYYY-MM-DD) from datetime
            let dateOnly = transactionDate;
            if (transactionDate.includes(' ')) {
              dateOnly = transactionDate.split(' ')[0];
            }

            // Skip invalid dates
            if (!dateOnly || dateOnly === 'N/A') {
              skippedCount++;
              continue;
            }

            formattedLines.push(`${dateOnly} | ${description} | ${amount} | ${balance}`);
            processedCount++;
          } else {
            console.warn(`Line ${i}: insufficient fields (${fields.length})`);
            skippedCount++;
          }
        } catch (error) {
          console.error(`Error processing line ${i}:`, error);
          console.error('Line content:', lines[i].substring(0, 100));
          errorCount++;
          // Continue processing even if one line fails
        }
      }

      console.log('CSV parsing complete:');
      console.log('- Lines processed successfully:', processedCount);
      console.log('- Lines skipped:', skippedCount);
      console.log('- Lines with errors:', errorCount);
      console.log('- Total formatted lines:', formattedLines.length);

      // Now use Gemini to add categories to all transactions
      console.log('🤖 Calling Gemini to categorize transactions...');

      if (!GEMINI_API_KEY) {
        console.warn('⚠️ Gemini API key not available, skipping categorization');
        // Return without categories
        const formattedText = ['Date | Description | Amount | Balance', ...formattedLines].join('\n');
        return {
          success: true,
          text: formattedText,
        };
      }

      try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

        const categorizationPrompt = `You are categorizing financial transactions. Add a "Suggested_Category" column to each transaction.

Available categories (use EXACTLY these names):
- Housing & Rent
- Transfers & Debt Payments
- Food & Groceries
- Cafes & Fast Food
- Online Shopping & Retail
- Entertainment & Leisure
- Transport & Mobility
- Insurance & Bills
- Healthcare & Pharmacy
- Personal Care & Clothing
- Subscriptions & Digital Services
- Business & API SaaS
- Penalties / Late Fees
- Income
- Refunds / Peer Reimbursements
- Miscellaneous

Here are the transactions to categorize:
${formattedLines.join('\n')}

Instructions:
1. For each transaction, analyze the description
2. Add a fifth column with the appropriate category
3. Output format: Date | Description | Amount | Balance | Suggested_Category
4. Include the header row: Date | Description | Amount | Balance | Suggested_Category
5. Categorize based on merchant/description (e.g., "Rewe" = Food & Groceries, "Netflix" = Subscriptions & Digital Services)
6. Use "Miscellaneous" only when truly unclear
7. Return ONLY the categorized transactions, no explanations

Example output:
Date | Description | Amount | Balance | Suggested_Category
2025-06-01 | Rewe | -25.50 | 500.00 | Food & Groceries
2025-06-02 | Netflix | -12.99 | 487.01 | Subscriptions & Digital Services`;

        const result = await model.generateContent(categorizationPrompt);
        const categorizedText = result.response.text();

        console.log('✅ Categorization complete');
        console.log('Categorized text length:', categorizedText.length);

        // Log details before returning
        const categorizedLines = categorizedText.split('\n');
        console.log('Categorized lines:', categorizedLines.length);
        console.log('First line:', categorizedLines[0]);
        console.log('Last line:', categorizedLines[categorizedLines.length - 1]);

        return {
          success: true,
          text: categorizedText,
        };
      } catch (error) {
        console.error('❌ Error during categorization:', error);
        console.log('Falling back to non-categorized data');

        // Fallback: return without categories
        const formattedText = ['Date | Description | Amount | Balance', ...formattedLines].join('\n');
        return {
          success: true,
          text: formattedText,
        };
      }

    }

    // If not a CSV or can't format, return raw text
    console.log('✅ Text extracted successfully (raw format)');
    return {
      success: true,
      text: rawText,
    };
  } catch (error) {
    console.error('Error extracting text:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
