import { convertExcelToText, isExcelFile } from './excel-to-text';
import { extractTextFromTextFile, extractTextWithOCR } from './gemini-ocr';

export interface ProcessedDocument {
  success: boolean;
  documentId: string;
  text?: string;
  error?: string;
}

/**
 * Process an uploaded document: convert if needed, extract text via OCR
 */
export async function processDocument(
  fileUri: string,
  fileName: string,
  mimeType: string
): Promise<ProcessedDocument> {
  try {
    console.log('=== Processing Document ===');
    console.log('File:', fileName);
    console.log('Type:', mimeType);

    // Generate unique document ID
    const timestamp = Date.now();
    const documentId = `${fileName.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}`;

    // Step 1: Handle Excel files - convert to text
    let base64Data: string;
    let finalMimeType = mimeType;

    if (isExcelFile(fileName, mimeType)) {
      console.log('📊 Excel file detected - converting to text...');

      const conversionResult = await convertExcelToText(fileUri, mimeType);

      if (!conversionResult.success || !conversionResult.base64Content) {
        throw new Error(`Excel conversion failed: ${conversionResult.error}`);
      }

      base64Data = conversionResult.base64Content;
      finalMimeType = 'text/plain';

      console.log('✅ Excel converted to text');
    } else {
      // Read file as base64
      if (fileUri.startsWith('blob:') || fileUri.startsWith('http://') || fileUri.startsWith('https://')) {
        // Web platform
        console.log('Reading file from web (blob/http)...');
        const response = await fetch(fileUri);
        const blob = await response.blob();
        console.log('Blob size:', blob.size, 'bytes');

        const reader = new FileReader();
        base64Data = await new Promise((resolve, reject) => {
          reader.onloadend = () => {
            const result = reader.result as string;
            const base64 = result.split(',')[1];
            console.log('Base64 length after read:', base64.length, 'chars');
            resolve(base64);
          };
          reader.onerror = (error) => {
            console.error('FileReader error:', error);
            reject(error);
          };
          reader.readAsDataURL(blob);
        });
      } else {
        // Native platform - Use new File API (Expo SDK 54+)
        console.log('Reading file from native filesystem using new File API...');

        // ✅ NEW API: Import File class from expo-file-system (not /legacy)
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { File } = require('expo-file-system');

        try {
          // Create File object from URI
          const file = new File(fileUri);

          // Read file as ArrayBuffer (works for all file types: PDF, images, etc.)
          const arrayBuffer = await file.arrayBuffer();

          // Convert ArrayBuffer to base64 string
          const bytes = new Uint8Array(arrayBuffer);
          let binary = '';
          for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
          }
          base64Data = btoa(binary);

          console.log('✅ New File API success, base64 length:', base64Data.length, 'chars');
        } catch (newApiError) {
          console.warn('⚠️ New File API failed, falling back to legacy API:', newApiError);

          // 🔄 FALLBACK: Use legacy API if new API fails
          // Import from expo-file-system/legacy to avoid deprecation warning
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          const FileSystemLegacy = require('expo-file-system/legacy');
          base64Data = await FileSystemLegacy.readAsStringAsync(fileUri, {
            encoding: 'base64',
          });
          console.log('✅ Legacy API fallback successful, base64 length:', base64Data.length, 'chars');
        }
      }

      console.log('📊 Total base64 to decode:', base64Data.length, 'characters');
    }

    // Step 2: Extract text based on file type
    let extractedText: string;

    if (finalMimeType === 'text/csv' || finalMimeType === 'text/plain') {
      // For text files, just decode the base64
      console.log('Extracting text from text file...');
      const result = await extractTextFromTextFile(base64Data);

      if (!result.success || !result.text) {
        throw new Error(`Text extraction failed: ${result.error}`);
      }

      extractedText = result.text;
    } else {
      // For PDFs and images, use Gemini OCR
      console.log('Using Gemini OCR for document...');
      const result = await extractTextWithOCR(base64Data, finalMimeType);

      if (!result.success || !result.text) {
        throw new Error(`OCR failed: ${result.error}`);
      }

      extractedText = result.text;
    }

    console.log('✅ Text extracted, length:', extractedText.length, 'characters');

    // Verify text is not truncated
    const lines = extractedText.split('\n');
    console.log('=== Document Processor: Verifying Extracted Text ===');
    console.log('Total lines in extracted text:', lines.length);
    console.log('First line:', lines[0]);
    console.log('Second line:', lines[1]);
    console.log('Second-to-last line:', lines[lines.length - 2]);
    console.log('Last line:', lines[lines.length - 1]);
    console.log('Last 300 characters:', extractedText.substring(extractedText.length - 300));

    // Check if text ends abruptly (truncated)
    const lastLine = lines[lines.length - 1];
    if (lastLine && lastLine.length < 10 && !lastLine.includes('|')) {
      console.warn('⚠️ WARNING: Text may be truncated! Last line is incomplete:', lastLine);
    }

    // Count lines that look like transactions (have the pipe format)
    const transactionLines = lines.filter(line => line.includes('|') && !line.includes('Date | Description')).length;
    console.log('Transaction lines found:', transactionLines);

    // Verify text integrity by checking if it ends properly
    if (extractedText[extractedText.length - 1] !== '\n' && extractedText[extractedText.length - 1] !== ' ' && extractedText[extractedText.length - 1] !== '0' && extractedText[extractedText.length - 1] !== '1' && extractedText[extractedText.length - 1] !== '2' && extractedText[extractedText.length - 1] !== '3' && extractedText[extractedText.length - 1] !== '4' && extractedText[extractedText.length - 1] !== '5' && extractedText[extractedText.length - 1] !== '6' && extractedText[extractedText.length - 1] !== '7' && extractedText[extractedText.length - 1] !== '8' && extractedText[extractedText.length - 1] !== '9') {
      console.warn('⚠️ WARNING: Text ends with unexpected character:', extractedText[extractedText.length - 1], 'ASCII:', extractedText.charCodeAt(extractedText.length - 1));
    }

    console.log('✅ Document processing complete');
    console.log('Final text length:', extractedText.length);
    console.log('Final line count:', lines.length);

    return {
      success: true,
      documentId: documentId,
      text: extractedText,
    };
  } catch (error) {
    console.error('Error processing document:', error);
    return {
      success: false,
      documentId: '',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
