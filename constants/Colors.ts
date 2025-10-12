/**
 * MoneyHoney Color System
 * Centralized color constants for consistent theming
 */

// Primary Brand Colors
export const Colors = {
  primary: {
    600: '#6D28D9',
    500: '#7C3AED',
    400: '#8B5CF6',
  },

  // Background & Surface Colors
  background: {
    main: '#F6F3FF',
    surface: '#FBFAFF',
    card: '#F4F1FF',
  },

  // Text Colors
  text: {
    primary: '#231B32',
    muted: '#6B6480',
    onPrimary: '#FFFFFF',
  },

  // Semantic Colors
  semantic: {
    danger: '#EF4444',
    warning: '#F59E0B',
    success: '#10B981',
    info: '#3B82F6',
  },

  // Category Colors (for spending categories)
  // High-contrast palette optimized for visual distinction at small sizes
  categories: {
    'Transfers & Debt Payments': '#7C3AED',
    'Housing & Rent': '#2563EB',
    'Online Shopping & Retail': '#F59E0B',
    'Food & Groceries': '#EF4444',
    'Transport & Mobility': '#10B981',
    'Entertainment & Leisure': '#EC4899',
    'Subscriptions & Digital Services': '#0EA5E9',
    'Personal Care & Clothing': '#9333EA',
    'Healthcare & Pharmacy': '#22C55E',
    'Business & API SaaS': '#F97316',
    'Insurance & Bills': '#3B82F6',
    'Misc': '#6B7280',
  },
} as const;

/**
 * Get color for a specific category
 * Falls back to Misc color if category not found
 */
export function getCategoryColor(category: string): string {
  return Colors.categories[category as keyof typeof Colors.categories] || Colors.categories['Misc'];
}

/**
 * Category color array (for fallback when category name not matched)
 * High-contrast palette optimized for visual distinction
 */
export const CATEGORY_COLORS = [
  '#7C3AED', // Transfers & Debt Payments
  '#2563EB', // Housing & Rent
  '#F59E0B', // Online Shopping & Retail
  '#EF4444', // Food & Groceries
  '#10B981', // Transport & Mobility
  '#EC4899', // Entertainment & Leisure
  '#0EA5E9', // Subscriptions & Digital Services
  '#9333EA', // Personal Care & Clothing
  '#22C55E', // Healthcare & Pharmacy
  '#F97316', // Business & API SaaS
  '#3B82F6', // Insurance & Bills
  '#6B7280', // Misc (always last)
];
