import { PDFDocument } from 'pdf-lib';
import PDFParser from 'pdf2json';
import Tesseract from 'tesseract.js';
import axios from 'axios';
import { storeDocument } from './weaviate.js';

export async function processDocument({ fileUrl, fileName, mimeType, userId, isImage = false }) {
  try {
    const fileBuffer = await downloadFile(fileUrl);

    let extractedText = '';
    let documentType = 'general';

    if (mimeType === 'application/pdf' || fileName.endsWith('.pdf')) {
      extractedText = await extractFromPDF(fileBuffer);
    } else if (isImage || mimeType.startsWith('image/')) {
      extractedText = await extractFromImage(fileBuffer);
    } else {
      extractedText = fileBuffer.toString('utf-8');
    }

    documentType = classifyDocument(extractedText, fileName);

    const metadata = {
      fileName,
      mimeType,
      userId,
      documentType,
      uploadDate: new Date().toISOString(),
      textLength: extractedText.length
    };

    const documentId = await storeDocument(extractedText, metadata);

    return {
      id: documentId,
      extractedText,
      documentType,
      metadata
    };

  } catch (error) {
    console.error('Document processing error:', error);
    throw error;
  }
}

async function downloadFile(url) {
  const response = await axios.get(url, {
    responseType: 'arraybuffer'
  });
  return Buffer.from(response.data);
}

async function extractFromPDF(buffer) {
  return new Promise((resolve, reject) => {
    try {
      const pdfParser = new PDFParser(null, 1);

      pdfParser.on('pdfParser_dataError', errData => {
        console.error('PDF parsing error:', errData);
        reject(new Error('Failed to extract text from PDF'));
      });

      pdfParser.on('pdfParser_dataReady', pdfData => {
        let text = '';

        if (pdfData && pdfData.Pages) {
          pdfData.Pages.forEach(page => {
            if (page.Texts) {
              page.Texts.forEach(textItem => {
                if (textItem.R && textItem.R[0] && textItem.R[0].T) {
                  text += decodeURIComponent(textItem.R[0].T) + ' ';
                }
              });
              text += '\n';
            }
          });
        }

        resolve(text.trim());
      });

      pdfParser.parseBuffer(buffer);
    } catch (error) {
      console.error('PDF extraction error:', error);
      reject(new Error('Failed to extract text from PDF'));
    }
  });
}

async function extractFromImage(buffer) {
  try {
    const { data: { text } } = await Tesseract.recognize(
      buffer,
      'eng',
      {
        logger: m => console.log(m)
      }
    );
    return text;
  } catch (error) {
    console.error('OCR error:', error);
    throw new Error('Failed to extract text from image');
  }
}

function classifyDocument(text, fileName) {
  const lowerText = text.toLowerCase();
  const lowerFileName = fileName.toLowerCase();

  if (lowerText.includes('invoice') || lowerFileName.includes('invoice')) {
    return 'invoice';
  }
  if (lowerText.includes('statement') || lowerFileName.includes('statement')) {
    return 'bank_statement';
  }
  if (lowerText.includes('receipt') || lowerFileName.includes('receipt')) {
    return 'receipt';
  }
  if (lowerText.includes('tax') || lowerFileName.includes('tax')) {
    return 'tax_document';
  }
  if (lowerText.includes('salary') || lowerText.includes('payslip') || lowerFileName.includes('payslip')) {
    return 'income_statement';
  }
  if (lowerText.includes('contract') || lowerFileName.includes('contract')) {
    return 'contract';
  }

  return 'financial_document';
}

export function extractFinancialData(text) {
  const amounts = [];
  const dates = [];

  const amountRegex = /\$?\d+(?:,\d{3})*(?:\.\d{2})?/g;
  const dateRegex = /\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/g;

  const foundAmounts = text.match(amountRegex);
  if (foundAmounts) {
    amounts.push(...foundAmounts);
  }

  const foundDates = text.match(dateRegex);
  if (foundDates) {
    dates.push(...foundDates);
  }

  return { amounts, dates };
}