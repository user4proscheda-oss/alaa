import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import {
  formatCurrency,
  formatDisplayDate,
  formatMonthLabel,
  getMonthSequence,
} from '../lib/format';
import type {
  Category,
  CategoryBudgetStatus,
  CurrencyCode,
  NavSection,
  Transaction,
} from '../types/finance';
import { CashflowBarChart, SpendingPaceChart } from './Charts';

interface OverviewViewProps {
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  currency: CurrencyCode;
  categories: Category[];
  transactions: Transaction[];
  budgetStatuses: CategoryBudgetStatus[];
  loading: boolean;
  readOnly?: boolean;
  showOwnerName?: boolean;
  onNavigate: (section: NavSection) => void;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onLoadSampleData: () => Promise<void>;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  selectedMonth,
  onSelectMonth,
  currency,
  categories,
  transactions,
  budgetStatuses,
  loading,
  readOnly = false,
  showOwnerName = false,
  onNavigate,
  onAddTransaction,
  onEditTransaction,
  onLoadSampleData,
}) => {
  const [chartTab, setChartTab] = useState<'cashflow' | 'pace'>('cashflow');
  const [seeding, setSeeding] = useState(false);

  const categoryMap = useMemo(() => {
    const m = new Map<string, Category>();
    for (const c of categories) m.set(c.id, c);
    return m;
  }, [categories]);

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.month === selectedMonth),
    [transactions, selectedMonth]
  );

  const monthIncome = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === 'income')
        .reduce((acc, t) => acc + t.amount, 0),
    [monthTransactions]
  );

  const monthExpense = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === 'expense')
        .reduce((acc, t) => acc + t.amount, 0),
    [monthTransactions]
  );

  const netCashflow = monthIncome - monthExpense;
  const savingsRate = monthIncome > 0 ? Math.round((netCashflow / monthIncome) * 100) : 0;

  const totalBudget = useMemo(
    () =>
      categories
        .filter((c) => c.type === 'expense' && c.monthlyBudget > 0)
        .reduce((acc, c) => acc + c.monthlyBudget, 0),
    [categories]
  );

  const budgetRemaining = totalBudget - monthExpense;
  const budgetPct = totalBudget > 0 ? Math.round((monthExpense / totalBudget) * 100) : 0;

  const cashflowSeries = useMemo(() => {
    const seq = getMonthSequence(selectedMonth, 6);
    return seq.map((m) => {
      let inc = 0;
      let exp = 0;
      for (const tx of transactions) {
        if (tx.month === m) {
          if (tx.type === 'income') inc += tx.amount;
          else exp += tx.amount;
        }
      }
      return { month: m, income: inc, expense: exp };
    });
  }, [selectedMonth, transactions]);

  const topBudgetWatch = useMemo(() => {
    return [...budgetStatuses]
      .filter((b) => b.budget > 0 || b.spent > 0)
      .sort((a, b) => b.percentUsed - a.percentUsed || b.spent - a.spent)
      .slice(0, 6);
  }, [budgetStatuses]);

  const recentTransactions = useMemo(
    () => monthTransactions.slice(0, 8),
    [monthTransactions]
  );

  const handleSeedSamples = async () => {
    setSeeding(true);
    try {
      await onLoadSampleData();
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 h-24 animate-pulse" />
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 h-72 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Monthly financial summary">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Monthly Income</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
            {formatCurrency(monthIncome, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {monthTransactions.filter((t) => t.type === 'income').length} inflow entries
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Monthly Expenses</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
            {formatCurrency(monthExpense, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {totalBudget > 0 ? `${budgetPct}% of monthly budget` : `${monthTransactions.filter((t) => t.type === 'expense').length} expense entries`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Net Cashflow</p>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-1.5 ${
              netCashflow >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {netCashflow >= 0 ? '+' : ''}
            {formatCurrency(netCashflow, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {monthIncome > 0 ? `${savingsRate}% savings rate` : 'No income recorded'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Budget Remaining</p>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-1.5 ${
              totalBudget === 0
                ? 'text-slate-900'
                : budgetRemaining >= 0
                ? 'text-slate-900'
                : 'text-red-700'
            }`}
          >
            {totalBudget === 0
              ? formatCurrency(0, currency)
              : formatCurrency(Math.abs(budgetRemaining), currency)}
          </p>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs">
            {totalBudget === 0 ? (
              <span className="text-slate-500">No category limits set</span>
            ) : budgetRemaining < 0 ? (
              <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                Over Budget
              </span>
            ) : budgetPct >= 85 ? (
              <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                Near Limit
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                On Track
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Empty State Onboarding Banner if zero transactions across whole ledger */}
      {!readOnly && transactions.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Your ledger is ready for {formatMonthLabel(selectedMonth)}
            </h2>
            <p className="text-sm text-slate-600">
              Default expense and income categories are configured. Log your first transaction or load 6 months of realistic sample entries to test the charts and budget pacing.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleSeedSamples}
              disabled={seeding}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {seeding ? 'Loading...' : 'Load Sample Data'}
            </button>
            <button
              type="button"
              onClick={onAddTransaction}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log First Entry</span>
            </button>
          </div>
        </div>
      )}

      {/* 2-Column Analytical Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {chartTab === 'cashflow' ? '6-Month Cashflow Trend' : 'Daily Spending Pace'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {chartTab === 'cashflow'
                    ? 'Click any month bar to switch the active reporting period'
                    : `Cumulative expenses against ${formatMonthLabel(selectedMonth)} budget target`}
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setChartTab('cashflow')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    chartTab === 'cashflow'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cashflow
                </button>
                <button
                  type="button"
                  onClick={() => setChartTab('pace')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    chartTab === 'pace'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Spending Pace
                </button>
              </div>
            </div>

            {chartTab === 'cashflow' ? (
              <CashflowBarChart
                data={cashflowSeries}
                currency={currency}
                selectedMonth={selectedMonth}
                onSelectMonth={onSelectMonth}
              />
            ) : (
              <SpendingPaceChart
                month={selectedMonth}
                transactions={transactions}
                totalBudget={totalBudget}
                currency={currency}
              />
            )}
          </div>

          {chartTab === 'cashflow' && (
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-teal-700 inline-block" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-600 inline-block" />
                Expenses
              </span>
            </div>
          )}
        </div>

        {/* Category Budget Watchlist */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Budget Allocation</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Top categories for {formatMonthLabel(selectedMonth)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
              >
                <span>Manage Budgets</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {topBudgetWatch.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No budgeted expense categories yet.
              </p>
            ) : (
              <div className="space-y-4">
                {topBudgetWatch.map((item) => {
                  const barColor =
                    item.status === 'over'
                      ? '#DC2626'
                      : item.status === 'warning'
                      ? '#D97706'
                      : item.category.color;
                  return (
                    <div key={item.category.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: item.category.color }}
                          />
                          <span className="font-medium text-slate-800 truncate">
                            {item.category.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                          <span className="text-slate-900 font-medium">
                            {formatCurrency(item.spent, currency)}
                          </span>
                          {item.budget > 0 && (
                            <span className="text-slate-400">
                              / {formatCurrency(item.budget, currency)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${item.budget > 0 ? Math.min(100, item.percentUsed) : 100}%`,
                            backgroundColor: barColor,
                            opacity: item.budget > 0 ? 1 : 0.35,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          {item.status === 'over'
                            ? `Over by ${formatCurrency(Math.abs(item.remaining), currency)}`
                            : item.status === 'warning'
                            ? `Near limit · ${formatCurrency(item.remaining, currency)} left`
                            : item.status === 'unbudgeted'
                            ? 'Unbudgeted'
                            : `${formatCurrency(item.remaining, currency)} remaining`}
                        </span>
                        {item.budget > 0 && (
                          <span
                            className={`font-mono tabular-nums ${
                              item.status === 'over'
                                ? 'text-red-700 font-medium'
                                : item.status === 'warning'
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-500'
                            }`}
                          >
                            {item.percentUsed}%
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Transactions Ledger Preview */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recent Activity · {formatMonthLabel(selectedMonth)}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {readOnly ? 'Read-only member entries' : 'Click any entry to inspect or edit categorization'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
          >
            <span>View Full Ledger</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-3">
            <p className="text-sm text-slate-500">
              No transactions recorded for {formatMonthLabel(selectedMonth)}.
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={onAddTransaction}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Transaction</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-2.5 px-6 font-medium">Date</th>
                  <th className="py-2.5 px-4 font-medium">Merchant</th>
                  {showOwnerName && <th className="py-2.5 px-4 font-medium">Member</th>}
                  <th className="py-2.5 px-4 font-medium">Category</th>
                  <th className="py-2.5 px-4 font-medium">Method</th>
                  <th className="py-2.5 px-6 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTransactions.map((tx) => {
                  const cat = categoryMap.get(tx.categoryId);
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => {
                        if (!readOnly) onEditTransaction(tx);
                      }}
                      className={`${
                        readOnly ? '' : 'hover:bg-slate-50 cursor-pointer'
                      } transition-colors`}
                    >
                      <td className="py-2.5 px-6 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatDisplayDate(tx.date)}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{tx.merchant}</div>
                        {tx.description && (
                          <div className="text-xs text-slate-500 truncate max-w-xs">
                            {tx.description}
                          </div>
                        )}
                      </td>
                      {showOwnerName && (
                        <td className="py-2.5 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                          {tx.ownerName}
                        </td>
                      )}
                      <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-sm shrink-0"
                            style={{ backgroundColor: cat?.color ?? '#64748B' }}
                          />
                          <span>{cat?.name ?? 'Uncategorized'}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {tx.paymentMethod}
                      </td>
                      <td
                        className={`py-2.5 px-6 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          tx.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
