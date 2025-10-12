import PDFParser from 'pdf2json';
import Tesseract from 'tesseract.js';
import axios from 'axios';
import { storeDocument } from './weaviate.js';

export async function processDocument({ fileUrl, fileName, mimeType, userId }) {
  try {
    const fileBuffer = await downloadFile(fileUrl);

    let extractedText = '';
    let documentType = 'general';

    if (mimeType === 'application/pdf' || fileName.endsWith('.pdf')) {
      extractedText = await extractFromPDF(fileBuffer);
    } else if (mimeType.startsWith('image/')) {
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
    responseType: 'arraybuffer',
    headers: {
      'Authorization': `Bearer ${process.env.SLACK_BOT_TOKEN}`
    }
  });
  return Buffer.from(response.data);
}

async function extractFromPDF(buffer) {
  return new Promise((resolve, reject) => {
    try {
      const pdfParser = new PDFParser(null, 1);

      pdfParser.on('pdfParser_dataError', errData => {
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
      reject(new Error('Failed to extract text from PDF'));
    }
  });
}

async function extractFromImage(buffer) {
  try {
    const { data: { text } } = await Tesseract.recognize(buffer, 'eng');
    return text;
  } catch (error) {
    throw new Error('Failed to extract text from image');
  }
}

function classifyDocument(text, fileName) {
  const lowerText = text.toLowerCase();
  const lowerFileName = fileName.toLowerCase();

  if (lowerText.includes('income statement') || lowerText.includes('profit and loss') || lowerText.includes('p&l')) {
    return 'income_statement';
  }
  if (lowerText.includes('balance sheet') || lowerText.includes('assets') || lowerText.includes('liabilities')) {
    return 'balance_sheet';
  }
  if (lowerText.includes('cash flow') || lowerText.includes('operating activities')) {
    return 'cash_flow';
  }
  if (lowerText.includes('budget') || lowerText.includes('forecast')) {
    return 'budget';
  }
  if (lowerText.includes('invoice') || lowerFileName.includes('invoice')) {
    return 'invoice';
  }
  if (lowerText.includes('contract') || lowerFileName.includes('contract')) {
    return 'contract';
  }

  return 'financial_document';
}