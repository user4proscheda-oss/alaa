import type { Category, Transaction, TransactionType } from '../types/finance';
import { getCurrentMonth, shiftMonth } from './format';

export interface DefaultCategorySeed {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  monthlyBudget: number;
  keywords: string[];
}

export const CATEGORY_PALETTE: string[] = [
  '#0F766E', // Deep Teal
  '#1D4ED8', // Cobalt
  '#B45309', // Warm Ochre
  '#4338CA', // Indigo
  '#0E7490', // Cyan Slate
  '#BE123C', // Rose Crimson
  '#4D7C0F', // Olive Green
  '#7C2D12', // Umber
  '#6D28D9', // Plum
  '#334155', // Charcoal Slate
];

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  {
    id: 'cat_housing',
    name: 'Housing & Rent',
    type: 'expense',
    color: '#1D4ED8',
    monthlyBudget: 1850,
    keywords: ['rent', 'mortgage', 'hoa', 'apartment', 'lease', 'property'],
  },
  {
    id: 'cat_groceries',
    name: 'Groceries',
    type: 'expense',
    color: '#0F766E',
    monthlyBudget: 600,
    keywords: ['whole foods', 'trader joe', 'kroger', 'aldi', 'safeway', 'market', 'grocery'],
  },
  {
    id: 'cat_dining',
    name: 'Dining & Coffee',
    type: 'expense',
    color: '#B45309',
    monthlyBudget: 320,
    keywords: ['coffee', 'starbucks', 'cafe', 'restaurant', 'bistro', 'chipotle', 'uber eats', 'doordash'],
  },
  {
    id: 'cat_transport',
    name: 'Transportation',
    type: 'expense',
    color: '#0E7490',
    monthlyBudget: 260,
    keywords: ['uber', 'lyft', 'metro', 'transit', 'shell', 'chevron', 'gas', 'parking', 'train'],
  },
  {
    id: 'cat_utilities',
    name: 'Utilities & Bills',
    type: 'expense',
    color: '#4338CA',
    monthlyBudget: 240,
    keywords: ['electric', 'water', 'internet', 'comcast', 'verizon', 'at&t', 'pg&e', 'phone'],
  },
  {
    id: 'cat_healthcare',
    name: 'Healthcare',
    type: 'expense',
    color: '#BE123C',
    monthlyBudget: 180,
    keywords: ['pharmacy', 'cvs', 'walgreens', 'dental', 'clinic', 'doctor', 'medical'],
  },
  {
    id: 'cat_shopping',
    name: 'Shopping',
    type: 'expense',
    color: '#6D28D9',
    monthlyBudget: 300,
    keywords: ['amazon', 'target', 'uniqlo', 'apple', 'best buy', 'ikea', 'store'],
  },
  {
    id: 'cat_entertainment',
    name: 'Entertainment',
    type: 'expense',
    color: '#4D7C0F',
    monthlyBudget: 160,
    keywords: ['netflix', 'spotify', 'cinema', 'theater', 'steam', 'hbo', 'concert'],
  },
  {
    id: 'cat_salary',
    name: 'Salary & Payroll',
    type: 'income',
    color: '#0F766E',
    monthlyBudget: 0,
    keywords: ['payroll', 'salary', 'direct deposit', 'employer', 'paycheck'],
  },
  {
    id: 'cat_freelance',
    name: 'Freelance & Dividends',
    type: 'income',
    color: '#1D4ED8',
    monthlyBudget: 0,
    keywords: ['invoice', 'client', 'dividend', 'interest', 'refund', 'consulting'],
  },
];

export function suggestCategoryId(
  merchant: string,
  description: string,
  type: TransactionType,
  categories: Category[]
): string {
  const matchingType = categories.filter((c) => c.type === type);
  if (matchingType.length === 0) return categories[0]?.id ?? '';

  const haystack = `${merchant} ${description}`.toLowerCase();
  for (const cat of matchingType) {
    for (const kw of cat.keywords) {
      if (kw && haystack.includes(kw.toLowerCase())) {
        return cat.id;
      }
    }
  }
  return matchingType[0].id;
}

export function buildSampleTransactions(
  userId: string,
  ownerName = 'Omar',
  authorizedViewerEmail = ''
): Omit<Transaction, 'id'>[] {
  const curr = getCurrentMonth();
  const prev1 = shiftMonth(curr, -1);
  const prev2 = shiftMonth(curr, -2);
  const prev3 = shiftMonth(curr, -3);
  const prev4 = shiftMonth(curr, -4);
  const prev5 = shiftMonth(curr, -5);

  const entries: Array<Omit<Transaction, 'id' | 'userId' | 'ownerName' | 'authorizedViewerEmail' | 'month'>> = [
    // Current month
    { type: 'income', amount: 5400, merchant: 'Northstar Systems Payroll', description: 'Bi-monthly salary deposit', categoryId: 'cat_salary', date: `${curr}-01`, paymentMethod: 'Direct Debit', notes: 'Primary paycheck' },
    { type: 'expense', amount: 1850, merchant: 'Oakwood Residences', description: 'Monthly apartment rent', categoryId: 'cat_housing', date: `${curr}-01`, paymentMethod: 'Bank Transfer', notes: '' },
    { type: 'expense', amount: 138.40, merchant: 'Trader Joe\'s', description: 'Weekly groceries & produce', categoryId: 'cat_groceries', date: `${curr}-03`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 94.20, merchant: 'City Fiber & Electric', description: 'High-speed internet and power', categoryId: 'cat_utilities', date: `${curr}-05`, paymentMethod: 'Direct Debit', notes: '' },
    { type: 'expense', amount: 46.80, merchant: 'Blue Bottle & Lunch', description: 'Coffee beans and midday lunch', categoryId: 'cat_dining', date: `${curr}-06`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 68.50, merchant: 'Metro Transit Pass', description: 'Monthly commuter rail pass', categoryId: 'cat_transport', date: `${curr}-07`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 164.15, merchant: 'Whole Foods Market', description: 'Pantry restock and fresh fish', categoryId: 'cat_groceries', date: `${curr}-10`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 129.00, merchant: 'Amazon Marketplace', description: 'Desk lamp and USB-C hub', categoryId: 'cat_shopping', date: `${curr}-12`, paymentMethod: 'Card', notes: 'Home office setup' },
    { type: 'income', amount: 650, merchant: 'Design Advisory Invoice', description: 'UX audit milestone payment', categoryId: 'cat_freelance', date: `${curr}-14`, paymentMethod: 'Bank Transfer', notes: 'Invoice #104' },
    { type: 'expense', amount: 112.00, merchant: 'Osteria Verde', description: 'Dinner with friends', categoryId: 'cat_dining', date: `${curr}-15`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 42.50, merchant: 'CVS Pharmacy', description: 'Prescription & vitamins', categoryId: 'cat_healthcare', date: `${curr}-16`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 152.30, merchant: 'Whole Foods Market', description: 'Weekend groceries', categoryId: 'cat_groceries', date: `${curr}-18`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 19.99, merchant: 'Spotify & Streaming', description: 'Monthly media subscriptions', categoryId: 'cat_entertainment', date: `${curr}-19`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 185.00, merchant: 'Uniqlo', description: 'Winter coat & knitwear', categoryId: 'cat_shopping', date: `${curr}-21`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 88.40, merchant: 'Bistro Marais', description: 'Sunday brunch', categoryId: 'cat_dining', date: `${curr}-23`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 54.00, merchant: 'Shell Station', description: 'Fuel refill', categoryId: 'cat_transport', date: `${curr}-24`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 118.90, merchant: 'Municipal Water & Gas', description: 'Monthly utility statement', categoryId: 'cat_utilities', date: `${curr}-25`, paymentMethod: 'Direct Debit', notes: '' },

    // Previous 5 months for cashflow history
    { type: 'income', amount: 5400, merchant: 'Northstar Systems Payroll', description: 'Monthly salary', categoryId: 'cat_salary', date: `${prev1}-01`, paymentMethod: 'Direct Debit', notes: '' },
    { type: 'income', amount: 420, merchant: 'Client Retainer', description: 'Advisory hours', categoryId: 'cat_freelance', date: `${prev1}-18`, paymentMethod: 'Bank Transfer', notes: '' },
    { type: 'expense', amount: 1850, merchant: 'Oakwood Residences', description: 'Rent', categoryId: 'cat_housing', date: `${prev1}-01`, paymentMethod: 'Bank Transfer', notes: '' },
    { type: 'expense', amount: 545, merchant: 'Whole Foods & Trader Joe\'s', description: 'Monthly groceries', categoryId: 'cat_groceries', date: `${prev1}-12`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 290, merchant: 'Restaurants & Cafes', description: 'Dining total', categoryId: 'cat_dining', date: `${prev1}-19`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 225, merchant: 'Utilities & Internet', description: 'Monthly bills', categoryId: 'cat_utilities', date: `${prev1}-06`, paymentMethod: 'Direct Debit', notes: '' },
    { type: 'expense', amount: 340, merchant: 'Target & Amazon', description: 'Household goods', categoryId: 'cat_shopping', date: `${prev1}-22`, paymentMethod: 'Card', notes: '' },

    { type: 'income', amount: 5400, merchant: 'Northstar Systems Payroll', description: 'Monthly salary', categoryId: 'cat_salary', date: `${prev2}-01`, paymentMethod: 'Direct Debit', notes: '' },
    { type: 'expense', amount: 1850, merchant: 'Oakwood Residences', description: 'Rent', categoryId: 'cat_housing', date: `${prev2}-01`, paymentMethod: 'Bank Transfer', notes: '' },
    { type: 'expense', amount: 510, merchant: 'Whole Foods Market', description: 'Monthly groceries', categoryId: 'cat_groceries', date: `${prev2}-14`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 240, merchant: 'City Transit & Uber', description: 'Commute & rides', categoryId: 'cat_transport', date: `${prev2}-16`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 215, merchant: 'Electric & Fiber', description: 'Monthly bills', categoryId: 'cat_utilities', date: `${prev2}-07`, paymentMethod: 'Direct Debit', notes: '' },
    { type: 'expense', amount: 265, merchant: 'Dining Out', description: 'Cafes & restaurants', categoryId: 'cat_dining', date: `${prev2}-20`, paymentMethod: 'Card', notes: '' },

    { type: 'income', amount: 5200, merchant: 'Northstar Systems Payroll', description: 'Monthly salary', categoryId: 'cat_salary', date: `${prev3}-01`, paymentMethod: 'Direct Debit', notes: '' },
    { type: 'income', amount: 900, merchant: 'Consulting Project', description: 'Workshop delivery', categoryId: 'cat_freelance', date: `${prev3}-15`, paymentMethod: 'Bank Transfer', notes: '' },
    { type: 'expense', amount: 1850, merchant: 'Oakwood Residences', description: 'Rent', categoryId: 'cat_housing', date: `${prev3}-01`, paymentMethod: 'Bank Transfer', notes: '' },
    { type: 'expense', amount: 580, merchant: 'Trader Joe\'s', description: 'Groceries', categoryId: 'cat_groceries', date: `${prev3}-11`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 310, merchant: 'Dining & Takeout', description: 'Monthly dining', categoryId: 'cat_dining', date: `${prev3}-21`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 210, merchant: 'Utilities', description: 'Monthly bills', categoryId: 'cat_utilities', date: `${prev3}-05`, paymentMethod: 'Direct Debit', notes: '' },

    { type: 'income', amount: 5200, merchant: 'Northstar Systems Payroll', description: 'Monthly salary', categoryId: 'cat_salary', date: `${prev4}-01`, paymentMethod: 'Direct Debit', notes: '' },
    { type: 'expense', amount: 1850, merchant: 'Oakwood Residences', description: 'Rent', categoryId: 'cat_housing', date: `${prev4}-01`, paymentMethod: 'Bank Transfer', notes: '' },
    { type: 'expense', amount: 495, merchant: 'Whole Foods', description: 'Groceries', categoryId: 'cat_groceries', date: `${prev4}-10`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 380, merchant: 'Dental Checkup & Rx', description: 'Routine dental care', categoryId: 'cat_healthcare', date: `${prev4}-14`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 230, merchant: 'Utilities', description: 'Monthly bills', categoryId: 'cat_utilities', date: `${prev4}-05`, paymentMethod: 'Direct Debit', notes: '' },

    { type: 'income', amount: 5200, merchant: 'Northstar Systems Payroll', description: 'Monthly salary', categoryId: 'cat_salary', date: `${prev5}-01`, paymentMethod: 'Direct Debit', notes: '' },
    { type: 'expense', amount: 1850, merchant: 'Oakwood Residences', description: 'Rent', categoryId: 'cat_housing', date: `${prev5}-01`, paymentMethod: 'Bank Transfer', notes: '' },
    { type: 'expense', amount: 520, merchant: 'Grocery Runs', description: 'Groceries', categoryId: 'cat_groceries', date: `${prev5}-12`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 270, merchant: 'Dining & Coffee', description: 'Monthly dining', categoryId: 'cat_dining', date: `${prev5}-17`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 195, merchant: 'Utilities', description: 'Monthly bills', categoryId: 'cat_utilities', date: `${prev5}-06`, paymentMethod: 'Direct Debit', notes: '' },
  ];

  return entries.map((item) => ({
    ...item,
    userId,
    ownerName,
    authorizedViewerEmail,
    month: item.date.slice(0, 7),
  }));
}

export function buildWifeSampleTransactions(
  wifeUserId: string,
  wifeName = 'Sara',
  authorizedViewerEmail = 'omar@example.com'
): Omit<Transaction, 'id'>[] {
  const curr = getCurrentMonth();
  const prev1 = shiftMonth(curr, -1);

  const entries: Array<Omit<Transaction, 'id' | 'userId' | 'ownerName' | 'authorizedViewerEmail' | 'month'>> = [
    { type: 'income', amount: 3200, merchant: 'Studio Creative Payroll', description: 'Monthly salary', categoryId: 'wife_cat_salary', date: `${curr}-02`, paymentMethod: 'Direct Debit', notes: 'Direct deposit' },
    { type: 'expense', amount: 245.50, merchant: 'Whole Foods Market', description: 'Organic groceries & home pantry', categoryId: 'wife_cat_groceries', date: `${curr}-04`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 78.00, merchant: 'Care Pharmacy', description: 'Skincare & clinic copay', categoryId: 'wife_cat_healthcare', date: `${curr}-08`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 142.00, merchant: 'Zara & Home Goods', description: 'Seasonal wardrobe & linens', categoryId: 'wife_cat_shopping', date: `${curr}-11`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 64.50, merchant: 'Veranda Cafe', description: 'Coffee & pastry with friends', categoryId: 'wife_cat_dining', date: `${curr}-15`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 45.00, merchant: 'Uber Rides', description: 'City errands', categoryId: 'wife_cat_transport', date: `${curr}-19`, paymentMethod: 'Card', notes: '' },
    { type: 'income', amount: 3200, merchant: 'Studio Creative Payroll', description: 'Monthly salary', categoryId: 'wife_cat_salary', date: `${prev1}-02`, paymentMethod: 'Direct Debit', notes: '' },
    { type: 'expense', amount: 310.00, merchant: 'Whole Foods Market', description: 'Monthly groceries', categoryId: 'wife_cat_groceries', date: `${prev1}-12`, paymentMethod: 'Card', notes: '' },
    { type: 'expense', amount: 120.00, merchant: 'Boutique & Gifts', description: 'Family birthday gift', categoryId: 'wife_cat_shopping', date: `${prev1}-20`, paymentMethod: 'Card', notes: '' },
  ];

  return entries.map((item) => ({
    ...item,
    userId: wifeUserId,
    ownerName: wifeName,
    authorizedViewerEmail,
    month: item.date.slice(0, 7),
  }));
}
