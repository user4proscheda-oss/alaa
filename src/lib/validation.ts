import type { CurrencyCode, PaymentMethod, TransactionType } from '../types/finance';

// Verbatim constants synchronized with firebase-blueprint.json & firestore.rules
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_REGEX = /^\d{4}-\d{2}$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export const ALLOWED_CURRENCIES: readonly CurrencyCode[] = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'];
export const ALLOWED_PAYMENT_METHODS: readonly PaymentMethod[] = [
  'Card',
  'Bank Transfer',
  'Cash',
  'Direct Debit',
  'Other',
];
export const ALLOWED_TYPES: readonly TransactionType[] = ['expense', 'income'];

export const LIMITS = {
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 160,
  CATEGORY_NAME_MAX: 48,
  KEYWORDS_MAX_COUNT: 15,
  KEYWORD_MAX_LEN: 40,
  MONTHLY_BUDGET_MAX: 10000000,
  AMOUNT_MAX: 100000000,
  MERCHANT_MAX: 80,
  DESCRIPTION_MAX: 160,
  NOTES_MAX: 300,
} as const;

export function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function sanitizeKeywords(raw: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    const trimmed = item.trim().toLowerCase().slice(0, LIMITS.KEYWORD_MAX_LEN);
    if (trimmed.length >= 1 && !seen.has(trimmed)) {
      seen.add(trimmed);
      cleaned.push(trimmed);
      if (cleaned.length >= LIMITS.KEYWORDS_MAX_COUNT) break;
    }
  }
  return cleaned;
}

export function validateCategoryInput(input: {
  name: string;
  type: TransactionType;
  color: string;
  monthlyBudget: number;
  keywords: string[];
}): { valid: boolean; error?: string } {
  const name = input.name.trim();
  if (name.length < 1 || name.length > LIMITS.CATEGORY_NAME_MAX) {
    return { valid: false, error: `Category name must be 1–${LIMITS.CATEGORY_NAME_MAX} characters.` };
  }
  if (!ALLOWED_TYPES.includes(input.type)) {
    return { valid: false, error: 'Category type must be expense or income.' };
  }
  if (!HEX_COLOR_REGEX.test(input.color)) {
    return { valid: false, error: 'Color must be a valid 6-digit hex code.' };
  }
  if (!Number.isFinite(input.monthlyBudget) || input.monthlyBudget < 0 || input.monthlyBudget > LIMITS.MONTHLY_BUDGET_MAX) {
    return { valid: false, error: 'Monthly budget must be between 0 and 10,000,000.' };
  }
  if (input.keywords.length > LIMITS.KEYWORDS_MAX_COUNT) {
    return { valid: false, error: `Maximum ${LIMITS.KEYWORDS_MAX_COUNT} keywords allowed.` };
  }
  return { valid: true };
}

export function validateTransactionInput(input: {
  type: TransactionType;
  amount: number;
  merchant: string;
  description: string;
  categoryId: string;
  date: string;
  paymentMethod: PaymentMethod;
  notes: string;
}): { valid: boolean; error?: string } {
  if (!ALLOWED_TYPES.includes(input.type)) {
    return { valid: false, error: 'Invalid transaction type.' };
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > LIMITS.AMOUNT_MAX) {
    return { valid: false, error: 'Amount must be greater than 0.' };
  }
  const merchant = input.merchant.trim();
  if (merchant.length < 1 || merchant.length > LIMITS.MERCHANT_MAX) {
    return { valid: false, error: `Merchant must be 1–${LIMITS.MERCHANT_MAX} characters.` };
  }
  if (input.description.trim().length > LIMITS.DESCRIPTION_MAX) {
    return { valid: false, error: `Description cannot exceed ${LIMITS.DESCRIPTION_MAX} characters.` };
  }
  if (!VALID_ID_REGEX.test(input.categoryId) || input.categoryId.length > LIMITS.ID_MAX) {
    return { valid: false, error: 'Please select a valid category.' };
  }
  if (!DATE_REGEX.test(input.date)) {
    return { valid: false, error: 'Date must use YYYY-MM-DD format.' };
  }
  if (!ALLOWED_PAYMENT_METHODS.includes(input.paymentMethod)) {
    return { valid: false, error: 'Invalid payment method.' };
  }
  if (input.notes.trim().length > LIMITS.NOTES_MAX) {
    return { valid: false, error: `Notes cannot exceed ${LIMITS.NOTES_MAX} characters.` };
  }
  return { valid: true };
}
