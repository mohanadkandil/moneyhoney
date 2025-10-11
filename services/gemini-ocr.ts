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

    const prompt = `Extract all financial transactions from this document and format them in a structured way.

For each transaction, extract:
- Date: The transaction date (in YYYY-MM-DD format if possible)
- Description: The merchant name or transaction description
- Amount: The transaction amount (negative for expenses, positive for income)
- Balance: The account balance after this transaction (if available)

Format the output as a CSV-like structure with pipe separators:
Date | Description | Amount | Balance

Example:
2025-06-01 | Rewe Supermarket | -25.50 | 500.00
2025-06-02 | Salary Payment | +2000.00 | 2500.00
2025-06-03 | Amazon | -45.99 | 2454.01

Instructions:
- Include ALL transactions you can find
- Use negative amounts for expenses/debits
- Use positive amounts for income/credits
- If a field is not available, use "N/A"
- Keep descriptions concise but informative
- Preserve the chronological order
- Include the header row

Return ONLY the formatted transactions, no explanations or commentary.`;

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

      // Format as pipe-separated for consistency
      const formattedLines = ['Date | Description | Amount | Balance'];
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
            const state = fields[8]?.trim() || '';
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

      // Log details about formattedLines array before joining
      console.log('About to join', formattedLines.length, 'lines into final text');
      console.log('First line in array:', formattedLines[0]);
      console.log('Last line in array:', formattedLines[formattedLines.length - 1]);
      console.log('Second-to-last line:', formattedLines[formattedLines.length - 2]);

      const formattedText = formattedLines.join('\n');

      console.log('✅ CSV formatted successfully');
      console.log('Total lines processed:', processedCount);
      console.log('Lines skipped:', skippedCount);
      console.log('Output lines:', formattedLines.length);
      console.log('Formatted text length:', formattedText.length, 'characters');

      // Check the end of the formatted text for truncation
      const lastChars = formattedText.substring(formattedText.length - 200);
      console.log('Last 200 characters of formatted text:', lastChars);

      // Split the formatted text to verify line count
      const verifyLines = formattedText.split('\n');
      console.log('Verification: Split formatted text has', verifyLines.length, 'lines');
      console.log('Verification: Last line is:', verifyLines[verifyLines.length - 1]);

      console.log('First 3 lines:', formattedLines.slice(0, 3).join('\n'));
      console.log('Last 3 lines:', formattedLines.slice(-3).join('\n'));

      // Verify no truncation
      if (formattedText.length < 1000) {
        console.warn('⚠️ WARNING: Formatted text seems too short!');
      }

      // Check if the number of lines matches
      if (verifyLines.length !== formattedLines.length) {
        console.error('⚠️ WARNING: Line count mismatch after join!');
        console.error('Expected:', formattedLines.length, 'Got:', verifyLines.length);
      }

      return {
        success: true,
        text: formattedText,
      };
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
