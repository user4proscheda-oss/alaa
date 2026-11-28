import type { Category, CurrencyCode, Transaction } from '../types/finance';

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD', compact = false): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: currency === 'JPY' ? 0 : compact && Math.abs(amount) >= 1000 ? 0 : 2,
      maximumFractionDigits: currency === 'JPY' ? 0 : compact && Math.abs(amount) >= 1000 ? 0 : 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

export function getCurrentMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMonthLabel(monthStr: string): string {
  const [y, m] = monthStr.split('-').map(Number);
  if (!y || !m) return monthStr;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatShortMonth(monthStr: string): string {
  const [y, m] = monthStr.split('-').map(Number);
  if (!y || !m) return monthStr;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split('-').map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthSequence(endMonth: string, count: number): string[] {
  const months: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    months.push(shiftMonth(endMonth, -i));
  }
  return months;
}

export function getDaysInMonth(monthStr: string): number {
  const [y, m] = monthStr.split('-').map(Number);
  if (!y || !m) return 30;
  return new Date(y, m, 0).getDate();
}

export function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function transactionsToCsv(transactions: Transaction[], categoryMap: Map<string, Category>): string {
  const headers = ['Date', 'Type', 'Merchant', 'Description', 'Category', 'Payment Method', 'Amount', 'Notes'];
  const escape = (val: string) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = transactions.map((tx) => {
    const catName = categoryMap.get(tx.categoryId)?.name ?? 'Uncategorized';
    return [
      tx.date,
      tx.type,
      tx.merchant,
      tx.description,
      catName,
      tx.paymentMethod,
      tx.type === 'expense' ? `-${tx.amount.toFixed(2)}` : tx.amount.toFixed(2),
      tx.notes,
    ]
      .map(escape)
      .join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

export interface ParsedCsvRow {
  date: string;
  merchant: string;
  description: string;
  amount: number;
  type: 'expense' | 'income';
}

export function parseCsvImport(csvText: string): ParsedCsvRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = headers.findIndex((h) => h.includes('date'));
  const merchantIdx = headers.findIndex((h) => h.includes('merchant') || h.includes('payee') || h.includes('name'));
  const descIdx = headers.findIndex((h) => h.includes('desc') || h.includes('memo') || h.includes('note'));
  const amountIdx = headers.findIndex((h) => h.includes('amount') || h.includes('value') || h.includes('total'));
  const typeIdx = headers.findIndex((h) => h.includes('type'));

  const results: ParsedCsvRow[] = [];
  const today = getTodayIso();

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 2) continue;

    const rawAmount = cols[amountIdx >= 0 ? amountIdx : cols.length - 1] ?? '0';
    const numericAmount = Number(rawAmount.replace(/[^0-9.-]/g, ''));
    if (!Number.isFinite(numericAmount) || numericAmount === 0) continue;

    const rawType = typeIdx >= 0 ? cols[typeIdx]?.toLowerCase() : '';
    const isIncome = rawType === 'income' || rawType === 'credit' || (rawType === '' && numericAmount > 0 && typeIdx === -1 && rawAmount.includes('+'));
    const type: 'expense' | 'income' =
      rawType === 'income' || rawType === 'credit'
        ? 'income'
        : rawType === 'expense' || rawType === 'debit'
        ? 'expense'
        : numericAmount < 0
        ? 'expense'
        : isIncome
        ? 'income'
        : 'expense';

    let date = dateIdx >= 0 ? cols[dateIdx] : today;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const parsed = new Date(date);
      if (!Number.isNaN(parsed.getTime())) {
        date = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
      } else {
        date = today;
      }
    }

    const merchant = (merchantIdx >= 0 ? cols[merchantIdx] : cols[descIdx >= 0 ? descIdx : 1]) || 'Imported Entry';
    const description = descIdx >= 0 && descIdx !== merchantIdx ? cols[descIdx] || '' : '';

    results.push({
      date,
      merchant: merchant.slice(0, 80),
      description: description.slice(0, 160),
      amount: Math.abs(numericAmount),
      type,
    });
  }
  return results;
}
