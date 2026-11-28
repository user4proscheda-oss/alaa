import React, { useEffect, useState } from 'react';
import { Upload, X } from 'lucide-react';
import type { CategoryInput, TransactionInput } from '../hooks/useFinanceStore';
import { CATEGORY_PALETTE, suggestCategoryId } from '../lib/defaults';
import { getTodayIso, parseCsvImport } from '../lib/format';
import {
  ALLOWED_PAYMENT_METHODS,
  LIMITS,
  sanitizeKeywords,
} from '../lib/validation';
import type {
  Category,
  CurrencyCode,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '../types/finance';

interface TransactionModalProps {
  open: boolean;
  initialTx: Transaction | null;
  categories: Category[];
  defaultMonth: string;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (input: TransactionInput, existingId?: string) => Promise<void>;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  initialTx,
  categories,
  defaultMonth,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [manualCategory, setManualCategory] = useState(false);
  const [date, setDate] = useState(getTodayIso());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [notes, setNotes] = useState('');
  const [autoMatchedName, setAutoMatchedName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAutoMatchedName(null);
    if (initialTx) {
      setType(initialTx.type);
      setAmount(String(initialTx.amount));
      setMerchant(initialTx.merchant);
      setDescription(initialTx.description);
      setCategoryId(initialTx.categoryId);
      setManualCategory(true);
      setDate(initialTx.date);
      setPaymentMethod(initialTx.paymentMethod);
      setNotes(initialTx.notes);
    } else {
      const defaultType: TransactionType = 'expense';
      const firstExpenseCat = categories.find((c) => c.type === defaultType) ?? categories[0];
      const today = getTodayIso();
      const targetDate = today.startsWith(defaultMonth) ? today : `${defaultMonth}-15`;
      setType(defaultType);
      setAmount('');
      setMerchant('');
      setDescription('');
      setCategoryId(firstExpenseCat?.id ?? '');
      setManualCategory(false);
      setDate(targetDate);
      setPaymentMethod('Card');
      setNotes('');
    }
  }, [open, initialTx, categories, defaultMonth]);

  // Smart keyword auto-categorization as user types merchant/description
  useEffect(() => {
    if (!open || manualCategory) return;
    if (!merchant.trim() && !description.trim()) return;
    const suggested = suggestCategoryId(merchant, description, type, categories);
    if (suggested) {
      setCategoryId(suggested);
      const matchedCat = categories.find((c) => c.id === suggested);
      const haystack = `${merchant} ${description}`.toLowerCase();
      const hit = matchedCat?.keywords.some((kw) => haystack.includes(kw.toLowerCase()));
      setAutoMatchedName(hit && matchedCat ? matchedCat.name : null);
    }
  }, [merchant, description, type, categories, manualCategory, open]);

  if (!open) return null;

  const filteredCategories = categories.filter((c) => c.type === type);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setManualCategory(false);
    const fallback = categories.find((c) => c.type === nextType) ?? categories[0];
    if (fallback) setCategoryId(fallback.id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }
    if (!merchant.trim()) {
      setError('Enter a merchant or payee name.');
      return;
    }
    if (!categoryId) {
      setError('Select a category.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          type,
          amount: parsedAmount,
          merchant,
          description,
          categoryId,
          date,
          paymentMethod,
          notes,
        },
        initialTx?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg max-h-[92dvh] overflow-y-auto shadow-lg pb-safe">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="tx-modal-title" className="text-base font-semibold text-slate-900">
            {initialTx ? 'Edit Transaction' : 'New Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={`py-2 text-xs font-medium rounded-md transition-colors capitalize ${
                  type === t
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Merchant / Payee
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.MERCHANT_MAX}
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder={type === 'expense' ? 'e.g. Whole Foods Market' : 'e.g. Monthly Payroll'}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-700">Category</label>
                {autoMatchedName && !manualCategory && (
                  <span className="text-[11px] text-teal-700 font-medium">
                    Auto-matched: {autoMatchedName}
                  </span>
                )}
              </div>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setManualCategory(true);
                  setAutoMatchedName(null);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                {ALLOWED_PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description (optional)
            </label>
            <input
              type="text"
              maxLength={LIMITS.DESCRIPTION_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short memo about the purchase or deposit"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              maxLength={LIMITS.NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reimbursement status, invoice reference, etc."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 resize-none"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving...' : initialTx ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface CategoryModalProps {
  open: boolean;
  initialCategory: Category | null;
  onClose: () => void;
  onSave: (input: CategoryInput, existingId?: string) => Promise<void>;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  open,
  initialCategory,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [color, setColor] = useState(CATEGORY_PALETTE[0]);
  const [monthlyBudget, setMonthlyBudget] = useState('0');
  const [keywordsText, setKeywordsText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialCategory) {
      setName(initialCategory.name);
      setType(initialCategory.type);
      setColor(initialCategory.color);
      setMonthlyBudget(String(initialCategory.monthlyBudget));
      setKeywordsText(initialCategory.keywords.join(', '));
    } else {
      setName('');
      setType('expense');
      setColor(CATEGORY_PALETTE[0]);
      setMonthlyBudget('250');
      setKeywordsText('');
    }
  }, [open, initialCategory]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const budgetVal = type === 'income' ? 0 : Number(monthlyBudget || 0);
    if (!Number.isFinite(budgetVal) || budgetVal < 0) {
      setError('Monthly budget must be 0 or greater.');
      return;
    }
    const keywords = sanitizeKeywords(keywordsText.split(','));

    setSaving(true);
    try {
      await onSave(
        {
          name,
          type,
          color,
          monthlyBudget: budgetVal,
          keywords,
        },
        initialCategory?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save category.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cat-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-md max-h-[92dvh] overflow-y-auto shadow-lg pb-safe">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="cat-modal-title" className="text-base font-semibold text-slate-900">
            {initialCategory ? 'Edit Category' : 'New Category'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`py-2 text-xs font-medium rounded-md transition-colors capitalize ${
                  type === t
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Category Name
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.CATEGORY_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Travel & Lodging"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          {type === 'expense' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Monthly Budget Limit (0 for unbudgeted)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Color Swatch
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_PALETTE.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={`w-7 h-7 rounded-md transition-transform ${
                    color === swatch ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Auto-Categorization Keywords (comma-separated, max 15)
            </label>
            <input
              type="text"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="e.g. airbnb, delta, hotel, flight"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Transactions matching these keywords are categorized automatically during entry and CSV import.
            </p>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving...' : initialCategory ? 'Save Category' : 'Create Category'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface CsvImportModalProps {
  open: boolean;
  categories: Category[];
  onClose: () => void;
  onImport: (items: TransactionInput[]) => Promise<void>;
}

interface PreviewRow {
  date: string;
  merchant: string;
  description: string;
  amount: number;
  type: TransactionType;
  categoryId: string;
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  open,
  categories,
  onClose,
  onImport,
}) => {
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRows([]);
    setError(null);
  }, [open]);

  if (!open) return null;

  const loadCsvText = (text: string) => {
    setError(null);
    const parsed = parseCsvImport(text);
    if (parsed.length === 0) {
      setError('No valid rows detected. Expected columns: Date, Merchant, Amount (optional Type, Description).');
      setRows([]);
      return;
    }
    const mapped: PreviewRow[] = parsed.slice(0, 100).map((r) => ({
      ...r,
      categoryId: suggestCategoryId(r.merchant, r.description, r.type, categories),
    }));
    setRows(mapped);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        loadCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (rows.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const payload: TransactionInput[] = rows.map((r) => ({
        type: r.type,
        amount: r.amount,
        merchant: r.merchant,
        description: r.description,
        categoryId: r.categoryId,
        date: r.date,
        paymentMethod: 'Card',
        notes: 'Imported via CSV',
      }));
      await onImport(payload);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import CSV rows.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-3xl max-h-[92dvh] overflow-y-auto shadow-lg pb-safe">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="csv-modal-title" className="text-base font-semibold text-slate-900">
            Import Bank Statement CSV
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 border border-dashed border-slate-300 rounded-lg bg-slate-50">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-slate-800">Upload a CSV file</p>
              <p className="text-xs text-slate-500">
                Include Date, Merchant/Description, and Amount columns. Categories are auto-matched from your rules.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose CSV File</span>
              <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
            </label>
          </div>

          {rows.length > 0 && (
            <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Date</th>
                    <th className="py-2.5 px-3 font-medium">Merchant</th>
                    <th className="py-2.5 px-3 font-medium">Category</th>
                    <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, idx) => (
                    <tr key={`${row.date}-${idx}`}>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="py-2 px-3 text-slate-900 font-medium truncate max-w-[180px]">
                        {row.merchant}
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={row.categoryId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRows((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, categoryId: val } : item))
                            );
                          }}
                          className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                        >
                          {categories
                            .filter((c) => c.type === row.type)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                          row.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {row.type === 'income' ? '+' : '-'}
                        {row.amount.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={rows.length === 0 || importing}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-50"
            >
              {importing ? 'Importing...' : `Import ${rows.length} Entries`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
