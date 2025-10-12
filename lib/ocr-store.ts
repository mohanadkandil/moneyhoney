let globalOCRData: string | null = null;

export function setGlobalOCRData(data: string | null) {
  globalOCRData = data;
  console.log('OCR data stored globally, length:', data?.length || 0);
}

export function getGlobalOCRData(): string | null {
  return globalOCRData;
}

export function clearGlobalOCRData() {
  globalOCRData = null;
  console.log('OCR data cleared from global store');
}