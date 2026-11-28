import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { formatCurrency } from '../lib/format';
import type { Category, CurrencyCode, Transaction } from '../types/finance';

interface CategoriesViewProps {
  currency: CurrencyCode;
  categories: Category[];
  transactions: Transaction[];
  readOnly?: boolean;
  showOwnerName?: boolean;
  onCreateCategory: () => void;
  onEditCategory: (category: Category) => void;
  onDeleteCategory: (catId: string, fallbackCategoryId: string | null) => Promise<void>;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  currency,
  categories,
  transactions,
  readOnly = false,
  showOwnerName = false,
  onCreateCategory,
  onEditCategory,
  onDeleteCategory,
}) => {
  const [confirmDeleteCat, setConfirmDeleteCat] = useState<Category | null>(null);
  const [fallbackId, setFallbackId] = useState<string>('');
  const [deleting, setDeleting] = useState(false);

  const txCountByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of transactions) {
      counts.set(tx.categoryId, (counts.get(tx.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [transactions]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === 'income'),
    [categories]
  );

  const openDeleteDialog = (cat: Category) => {
    const siblings = categories.filter((c) => c.type === cat.type && c.id !== cat.id);
    setFallbackId(siblings[0]?.id ?? '');
    setConfirmDeleteCat(cat);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteCat) return;
    const count = txCountByCategory.get(confirmDeleteCat.id) ?? 0;
    setDeleting(true);
    try {
      await onDeleteCategory(confirmDeleteCat.id, count > 0 ? fallbackId : null);
      setConfirmDeleteCat(null);
    } finally {
      setDeleting(false);
    }
  };

  const renderSection = (title: string, items: Category[], isExpense: boolean) => (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {items.length} active {isExpense ? 'expense' : 'income'} categories
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="px-6 py-8 text-sm text-slate-500 text-center">No categories configured.</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((cat) => {
            const count = txCountByCategory.get(cat.id) ?? 0;
            const sameTypeSiblings = categories.filter(
              (c) => c.type === cat.type && c.id !== cat.id
            );
            const canDelete = sameTypeSiblings.length > 0 || count === 0;

            return (
              <div
                key={cat.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="font-medium text-slate-900">{cat.name}</span>
                    {showOwnerName && (
                      <span className="text-xs text-slate-500">· {cat.ownerName}</span>
                    )}
                    <span className="text-xs text-slate-400 font-mono tabular-nums">
                      · {count} entries
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate pl-5">
                    {cat.keywords.length > 0
                      ? `Auto-match keywords: ${cat.keywords.join(', ')}`
                      : 'No auto-categorization keywords set'}
                  </p>
                </div>

                <div className="flex items-center gap-4 pl-5 sm:pl-0 shrink-0">
                  {isExpense && (
                    <div className="text-right">
                      <span className="text-xs text-slate-500 block">Monthly Cap</span>
                      <span className="text-sm font-mono tabular-nums font-medium text-slate-900">
                        {cat.monthlyBudget > 0 ? formatCurrency(cat.monthlyBudget, currency) : 'Unbudgeted'}
                      </span>
                    </div>
                  )}

                  {!readOnly && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditCategory(cat)}
                        aria-label={`Edit ${cat.name}`}
                        className="p-2 text-slate-400 hover:text-slate-800 rounded-md transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={!canDelete}
                        onClick={() => openDeleteDialog(cat)}
                        title={
                          canDelete
                            ? `Delete ${cat.name}`
                            : 'Create another category before deleting the last one with transactions'
                        }
                        aria-label={`Delete ${cat.name}`}
                        className="p-2 text-slate-400 hover:text-red-700 rounded-md transition-colors disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Categorization Rules</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {readOnly
              ? 'Read-only category rules for this section'
              : 'Define spending categories, default monthly limits, and merchant keyword rules'}
          </p>
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={onCreateCategory}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Category</span>
          </button>
        )}
      </div>

      {renderSection('Expense Categories', expenseCategories, true)}
      {renderSection('Income Categories', incomeCategories, false)}

      {confirmDeleteCat && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4 shadow-lg">
            <h3 className="text-base font-semibold text-slate-900">
              Delete "{confirmDeleteCat.name}"?
            </h3>
            {(txCountByCategory.get(confirmDeleteCat.id) ?? 0) > 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  This category has{' '}
                  <span className="font-mono font-medium text-slate-900">
                    {txCountByCategory.get(confirmDeleteCat.id)}
                  </span>{' '}
                  existing transactions. Choose a replacement category to preserve your ledger history:
                </p>
                <select
                  value={fallbackId}
                  onChange={(e) => setFallbackId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {categories
                    .filter((c) => c.type === confirmDeleteCat.type && c.id !== confirmDeleteCat.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <p className="text-sm text-slate-600">
                No transactions are assigned to this category. This action cannot be undone.
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteCat(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
