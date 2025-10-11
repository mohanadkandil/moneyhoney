import * as XLSX from 'xlsx';

export interface ExcelConversionResult {
  success: boolean;
  textContent?: string;
  base64Content?: string;
  error?: string;
}

/**
 * Convert Excel file to formatted text
 * Supports both .xls and .xlsx formats
 */
export async function convertExcelToText(
  fileUri: string,
  mimeType: string
): Promise<ExcelConversionResult> {
  try {
    console.log('=== Converting Excel to Text ===');
    console.log('File URI:', fileUri);
    console.log('MIME type:', mimeType);

    // Check if file is an Excel file
    const isExcel =
      mimeType === 'application/vnd.ms-excel' || // .xls
      mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || // .xlsx
      fileUri.toLowerCase().endsWith('.xls') ||
      fileUri.toLowerCase().endsWith('.xlsx');

    if (!isExcel) {
      return {
        success: false,
        error: 'File is not an Excel file',
      };
    }

    // Read file as binary
    let binaryData: ArrayBuffer;

    if (fileUri.startsWith('blob:') || fileUri.startsWith('http://') || fileUri.startsWith('https://')) {
      // Web platform - use fetch
      console.log('Reading Excel file from web (blob/http)...');
      const response = await fetch(fileUri);
      binaryData = await response.arrayBuffer();
    } else {
      // Native platform - use expo-file-system
      console.log('Reading Excel file from native filesystem...');
      const FileSystem = require('expo-file-system');
      const base64Data = await FileSystem.readAsStringAsync(fileUri, {
        encoding: 'base64',
      });

      // Convert base64 to binary
      const binaryString = atob(base64Data);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      binaryData = bytes.buffer;
    }

    console.log('Excel file read, size:', binaryData.byteLength, 'bytes');

    // Parse Excel file
    console.log('Parsing Excel file...');
    const workbook = XLSX.read(binaryData, { type: 'array' });

    console.log('Workbook parsed. Sheets:', workbook.SheetNames.join(', '));

    // Convert all sheets to text
    const textLines: string[] = [];
    textLines.push('EXCEL FILE CONTENT');
    textLines.push('==================\n');

    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];

      textLines.push(`\n--- SHEET: ${sheetName} ---\n`);

      // Convert sheet to CSV format for better readability
      const csv = XLSX.utils.sheet_to_csv(worksheet, {
        FS: '\t', // Use tabs as field separator
        RS: '\n', // Use newlines as row separator
      });

      textLines.push(csv);

      // Also get JSON format for structured data
      const json = XLSX.utils.sheet_to_json(worksheet, {
        header: 1, // Array of arrays
        defval: '', // Default value for empty cells
      });

      textLines.push('\n--- JSON FORMAT ---');
      textLines.push(JSON.stringify(json, null, 2));
      textLines.push('\n');
    }

    const textContent = textLines.join('\n');
    console.log('✅ Excel converted to text');
    console.log('Text length:', textContent.length, 'characters');

    // Convert text to base64 for uploading
    const base64Content = btoa(unescape(encodeURIComponent(textContent)));

    return {
      success: true,
      textContent,
      base64Content,
    };
  } catch (error) {
    console.error('Error converting Excel to text:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Check if a file is an Excel file based on MIME type or extension
 */
export function isExcelFile(fileName: string, mimeType: string): boolean {
  const isExcelMime =
    mimeType === 'application/vnd.ms-excel' || // .xls
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; // .xlsx

  const isExcelExtension =
    fileName.toLowerCase().endsWith('.xls') ||
    fileName.toLowerCase().endsWith('.xlsx');

  return isExcelMime || isExcelExtension;
}
