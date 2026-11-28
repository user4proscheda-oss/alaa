export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY';

export type TransactionType = 'expense' | 'income';

export type PaymentMethod = 'Card' | 'Bank Transfer' | 'Cash' | 'Direct Debit' | 'Other';

export type NavSection = 'overview' | 'transactions' | 'budgets' | 'categories';

export type HouseholdRole = 'husband' | 'wife';

export type ActiveSectionView = 'mine' | 'wife' | 'combined';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  role: HouseholdRole;
  roleConfigured: boolean;
  authorizedViewerEmail: string;
}

export interface HouseholdLink {
  wifeUid: string;
  wifeName: string;
  husbandEmail: string;
}

export interface Category {
  id: string;
  userId: string;
  ownerName: string;
  authorizedViewerEmail: string;
  name: string;
  type: TransactionType;
  color: string;
  monthlyBudget: number;
  keywords: string[];
}

export interface Transaction {
  id: string;
  userId: string;
  ownerName: string;
  authorizedViewerEmail: string;
  type: TransactionType;
  amount: number;
  merchant: string;
  description: string;
  categoryId: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  paymentMethod: PaymentMethod;
  notes: string;
}

export interface CategoryBudgetStatus {
  category: Category;
  spent: number;
  budget: number;
  remaining: number;
  percentUsed: number;
  status: 'nominal' | 'warning' | 'over' | 'unbudgeted';
  transactionCount: number;
}
