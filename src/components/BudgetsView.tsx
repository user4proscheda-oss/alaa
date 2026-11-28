import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, Check, CheckCircle2, Pencil, Plus, X } from 'lucide-react';
import { formatCurrency, formatMonthLabel, getCurrentMonth, getDaysInMonth } from '../lib/format';
import type { CategoryBudgetStatus, CurrencyCode } from '../types/finance';

interface BudgetsViewProps {
  selectedMonth: string;
  currency: CurrencyCode;
  budgetStatuses: CategoryBudgetStatus[];
  readOnly?: boolean;
  showOwnerName?: boolean;
  onUpdateBudget: (categoryId: string, monthlyBudget: number) => Promise<void>;
  onCreateCategory: () => void;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  selectedMonth,
  currency,
  budgetStatuses,
  readOnly = false,
  showOwnerName = false,
  onUpdateBudget,
  onCreateCategory,
}) => {
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [draftAmount, setDraftAmount] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const totalBudget = budgetStatuses.reduce((acc, s) => acc + s.budget, 0);
  const totalSpent = budgetStatuses.reduce((acc, s) => acc + s.spent, 0);
  const totalRemaining = totalBudget - totalSpent;
  const overallPct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  const daysInMonth = getDaysInMonth(selectedMonth);
  const isCurrent = selectedMonth === getCurrentMonth();
  const remainingDays = isCurrent ? Math.max(1, daysInMonth - new Date().getDate() + 1) : daysInMonth;
  const safeDaily = totalRemaining > 0 ? totalRemaining / remainingDays : 0;

  const startEdit = (catId: string, currentBudget: number) => {
    setEditingCatId(catId);
    setDraftAmount(String(currentBudget));
  };

  const saveEdit = async (catId: string) => {
    const val = Number(draftAmount);
    if (!Number.isFinite(val) || val < 0) return;
    setSavingId(catId);
    try {
      await onUpdateBudget(catId, val);
      setEditingCatId(null);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Overall Monthly Budget Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Monthly Budget Plan · {formatMonthLabel(selectedMonth)}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {readOnly
                ? 'Read-only budget overview for this section'
                : 'Adjust any category limit inline to rebalance your monthly spending targets'}
            </p>
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={onCreateCategory}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Expense Category</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2 border-t border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Total Monthly Budget</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {formatCurrency(totalBudget, currency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Spent This Month</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {formatCurrency(totalSpent, currency)}{' '}
              <span className="text-xs font-normal text-slate-500">({overallPct}%)</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">
              {totalRemaining >= 0 ? 'Remaining Headroom' : 'Over Monthly Plan'}
            </p>
            <p
              className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                totalRemaining >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {formatCurrency(Math.abs(totalRemaining), currency)}
            </p>
            {isCurrent && totalRemaining > 0 && (
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                {formatCurrency(safeDaily, currency)} / day for {remainingDays} days left
              </p>
            )}
          </div>
        </div>

        {totalBudget > 0 && (
          <div className="space-y-1.5">
            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${Math.min(100, overallPct)}%`,
                  backgroundColor:
                    totalSpent > totalBudget
                      ? '#DC2626'
                      : overallPct >= 85
                      ? '#D97706'
                      : '#0F766E',
                }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Category-by-Category Budget Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-6 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Utilization</th>
                <th className="py-3 px-4 font-medium text-right">Spent</th>
                <th className="py-3 px-4 font-medium text-right">Monthly Limit</th>
                <th className="py-3 px-4 font-medium text-right">Remaining</th>
                <th className="py-3 px-6 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {budgetStatuses.map((item) => {
                const isEditing = editingCatId === item.category.id;
                const barColor =
                  item.status === 'over'
                    ? '#DC2626'
                    : item.status === 'warning'
                    ? '#D97706'
                    : item.category.color;

                return (
                  <tr key={item.category.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: item.category.color }}
                        />
                        <div>
                          <div className="font-medium text-slate-900">
                            {item.category.name}
                            {showOwnerName && (
                              <span className="text-xs font-normal text-slate-500">
                                {' '}· {item.category.ownerName}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {item.transactionCount} entries
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 min-w-[180px]">
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${item.budget > 0 ? Math.min(100, item.percentUsed) : 0}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                        <span className="text-xs font-mono tabular-nums text-slate-600 w-10 text-right">
                          {item.budget > 0 ? `${item.percentUsed}%` : '—'}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                      {formatCurrency(item.spent, currency)}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {readOnly ? (
                        <span className="font-mono tabular-nums text-slate-700">
                          {formatCurrency(item.budget, currency)}
                        </span>
                      ) : isEditing ? (
                        <div className="inline-flex items-center gap-1 justify-end">
                          <input
                            type="number"
                            min="0"
                            step="10"
                            value={draftAmount}
                            onChange={(e) => setDraftAmount(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void saveEdit(item.category.id);
                              if (e.key === 'Escape') setEditingCatId(null);
                            }}
                            autoFocus
                            className="w-24 px-2 py-1 text-xs text-right font-mono tabular-nums border border-teal-700 rounded focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={savingId === item.category.id}
                            onClick={() => void saveEdit(item.category.id)}
                            aria-label="Save budget limit"
                            className="p-1 text-emerald-700 hover:bg-emerald-50 rounded"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCatId(null)}
                            aria-label="Cancel budget edit"
                            className="p-1 text-slate-400 hover:text-slate-700 rounded"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(item.category.id, item.budget)}
                          className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-700 hover:text-teal-700 group"
                        >
                          <span>{formatCurrency(item.budget, currency)}</span>
                          <Pencil className="w-3 h-3 text-slate-300 group-hover:text-teal-700" />
                        </button>
                      )}
                    </td>

                    <td
                      className={`py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                        item.budget === 0
                          ? 'text-slate-400'
                          : item.remaining < 0
                          ? 'text-red-700 font-medium'
                          : 'text-slate-700'
                      }`}
                    >
                      {item.budget === 0
                        ? '—'
                        : `${item.remaining < 0 ? '-' : ''}${formatCurrency(
                            Math.abs(item.remaining),
                            currency
                          )}`}
                    </td>

                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      {item.status === 'over' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Over Budget
                        </span>
                      ) : item.status === 'warning' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Near Limit
                        </span>
                      ) : item.status === 'unbudgeted' ? (
                        <span className="text-xs text-slate-500">Unbudgeted</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          On Track
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
