/**
 * Format a number as EUR currency
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount);
}

/**
 * Format a number as EUR currency without decimals (for large displays)
 */
export function formatCurrencyNoDecimals(amount: number): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format a number with euro symbol (for chart displays)
 */
export function formatAmount(amount: number): string {
  const formatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${formatted}€`;
}

/**
 * Format a percentage with one decimal place
 */
export function formatPercentage(percentage: number): string {
  return `${percentage.toFixed(1)}%`;
}

/**
 * Format currency for display with separate euro symbol and number
 * Returns { symbol, amount } for custom styling
 */
export function formatCurrencyParts(amount: number): { symbol: string; amount: string } {
  const formatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));

  const sign = amount < 0 ? '-' : '';

  return {
    symbol: '€',
    amount: `${sign}${formatted}`,
  };
}
