import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  PieChart,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { BudgetsView } from './components/BudgetsView';
import { CategoriesView } from './components/CategoriesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HouseholdSettingsModal } from './components/HouseholdSettingsModal';
import { CategoryModal, CsvImportModal, TransactionModal } from './components/Modals';
import { OverviewView } from './components/OverviewView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SignInView } from './components/SignInView';
import { TransactionsView } from './components/TransactionsView';
import { useFinanceStore } from './hooks/useFinanceStore';
import { formatMonthLabel, getCurrentMonth, shiftMonth } from './lib/format';
import { ALLOWED_CURRENCIES } from './lib/validation';
import type {
  ActiveSectionView,
  Category,
  CategoryBudgetStatus,
  CurrencyCode,
  NavSection,
  Transaction,
} from './types/finance';

function ClearLedgerWorkspace() {
  const store = useFinanceStore();
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [activeSection, setActiveSection] = useState<ActiveSectionView>('mine');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonth());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modal states
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [householdModalOpen, setHouseholdModalOpen] = useState(false);

  const isHusband = store.profile?.role === 'husband';
  const linkedWife = store.wifeLinks[0] ?? null;

  // Enforce asymmetric visibility: Wife can ONLY ever stay on 'mine'
  useEffect(() => {
    if (!isHusband && activeSection !== 'mine') {
      setActiveSection('mine');
    }
  }, [isHusband, activeSection]);

  const effectiveSection: ActiveSectionView = isHusband ? activeSection : 'mine';
  const isReadOnly = effectiveSection !== 'mine';
  const showOwnerName = effectiveSection === 'combined';

  const viewCategories = useMemo(() => {
    if (effectiveSection === 'wife') return store.wifeCategories;
    if (effectiveSection === 'combined') {
      return [...store.categories, ...store.wifeCategories].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
    }
    return store.categories;
  }, [effectiveSection, store.categories, store.wifeCategories]);

  const viewTransactions = useMemo(() => {
    if (effectiveSection === 'wife') return store.wifeTransactions;
    if (effectiveSection === 'combined') {
      return [...store.transactions, ...store.wifeTransactions].sort((a, b) =>
        b.date.localeCompare(a.date)
      );
    }
    return store.transactions;
  }, [effectiveSection, store.transactions, store.wifeTransactions]);

  const currency: CurrencyCode = store.profile?.currency ?? 'USD';

  const budgetStatuses: CategoryBudgetStatus[] = useMemo(() => {
    const expenseCats = viewCategories.filter((c) => c.type === 'expense');
    const spentByCat = new Map<string, number>();
    const countByCat = new Map<string, number>();

    for (const tx of viewTransactions) {
      if (tx.month === selectedMonth && tx.type === 'expense') {
        spentByCat.set(tx.categoryId, (spentByCat.get(tx.categoryId) ?? 0) + tx.amount);
        countByCat.set(tx.categoryId, (countByCat.get(tx.categoryId) ?? 0) + 1);
      }
    }

    return expenseCats.map((category) => {
      const spent = spentByCat.get(category.id) ?? 0;
      const budget = category.monthlyBudget;
      const remaining = budget - spent;
      const percentUsed = budget > 0 ? Math.round((spent / budget) * 100) : 0;

      let status: CategoryBudgetStatus['status'] = 'nominal';
      if (budget <= 0) {
        status = 'unbudgeted';
      } else if (spent > budget) {
        status = 'over';
      } else if (percentUsed >= 85) {
        status = 'warning';
      }

      return {
        category,
        spent,
        budget,
        remaining,
        percentUsed,
        status,
        transactionCount: countByCat.get(category.id) ?? 0,
      };
    });
  }, [viewCategories, viewTransactions, selectedMonth]);

  if (!store.authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500">Initializing workspace...</div>
      </div>
    );
  }

  if (!store.isAuthenticatedOrDemo) {
    return (
      <SignInView
        onSignInGoogle={store.signInWithGoogle}
        onEnterDemo={store.enterDemoMode}
        authError={store.authError}
      />
    );
  }

  const navItems: Array<{ id: NavSection; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'transactions', label: 'Transactions', icon: <ListOrdered className="w-4 h-4" /> },
    { id: 'budgets', label: 'Budgets', icon: <PieChart className="w-4 h-4" /> },
    { id: 'categories', label: 'Categories', icon: <FolderKanban className="w-4 h-4" /> },
  ];

  const activeNavLabel = navItems.find((n) => n.id === activeNav)?.label ?? 'Overview';

  const openNewTransaction = () => {
    setEditingTx(null);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    if (isReadOnly) return;
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  const openNewCategory = () => {
    if (isReadOnly) return;
    setEditingCat(null);
    setCatModalOpen(true);
  };

  const openEditCategory = (cat: Category) => {
    if (isReadOnly) return;
    setEditingCat(cat);
    setCatModalOpen(true);
  };

  const handleNavClick = (id: NavSection) => {
    setActiveNav(id);
    setMobileMenuOpen(false);
  };

  const memberDisplayName = store.profile?.displayName || 'Member';
  const roleLabel = store.profile?.role === 'wife' ? 'Wife' : 'Husband';

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between bg-white border-r border-slate-200">
      <div className="p-5 space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0">
            ClearLedger
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-800 rounded-md"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Reporting Month Switcher */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
            aria-label="Previous month"
            className="p-1 text-slate-500 hover:text-slate-900 rounded transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-medium text-slate-800 font-mono tabular-nums whitespace-nowrap">
            {formatMonthLabel(selectedMonth)}
          </span>
          <button
            type="button"
            onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
            aria-label="Next month"
            className="p-1 text-slate-500 hover:text-slate-900 rounded transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Workspace sections">
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className={active ? 'text-teal-700' : 'text-slate-400'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setHouseholdModalOpen(true);
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Users className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <span className="truncate">
                {memberDisplayName} · {roleLabel}
              </span>
            </span>
            <span className="text-teal-700 shrink-0">Edit</span>
          </button>
        </div>
      </div>

      {/* Account & Currency Footer */}
      <div className="p-5 border-t border-slate-200 space-y-4">
        <PWAInstallButton variant="sidebar" />

        <div className="flex items-center justify-between gap-2">
          <label htmlFor="currency-select" className="text-xs text-slate-500">
            Currency
          </label>
          <select
            id="currency-select"
            value={currency}
            onChange={(e) => void store.updateCurrency(e.target.value as CurrencyCode)}
            className="px-2 py-1 text-xs font-mono border border-slate-200 rounded-md bg-white text-slate-800 focus:outline-none focus:border-teal-700"
          >
            {ALLOWED_CURRENCIES.map((cur) => (
              <option key={cur} value={cur}>
                {cur}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-900 truncate">
              {memberDisplayName}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {store.demoMode && !store.user ? `Sample (${roleLabel})` : store.profile?.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void store.signOutUser()}
            title={store.demoMode && !store.user ? 'Exit sample mode' : 'Sign out'}
            aria-label="Sign out"
            className="p-2 text-slate-400 hover:text-slate-800 rounded-md transition-colors shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-50">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Bar */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-20 pt-safe">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="font-semibold text-slate-900 whitespace-nowrap">
                  {activeNavLabel}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  /
                </span>
                <span className="text-slate-600 text-xs font-medium truncate">
                  {effectiveSection === 'wife'
                    ? `${linkedWife?.wifeName || 'Wife'} · Read-only`
                    : effectiveSection === 'combined'
                    ? 'Combined Household'
                    : `${memberDisplayName} (${roleLabel})`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="hidden sm:block lg:hidden">
                <PWAInstallButton variant="compact" />
              </div>
              {store.demoMode && !store.user && (
                <button
                  type="button"
                  onClick={() => void store.signInWithGoogle()}
                  className="hidden sm:inline-flex px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px] items-center"
                >
                  Sign in to Save
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (isReadOnly) setActiveSection('mine');
                  openNewTransaction();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Entry</span>
              </button>
            </div>
          </div>
        </header>

        <OfflineIndicator />

        {/* Demo Mode Asymmetric Role Switcher */}
        {store.demoMode && !store.user && (
          <div className="bg-teal-50 border-b border-teal-200 px-4 sm:px-6 py-2">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-teal-900">
              <div className="flex items-center gap-3 flex-wrap">
                <span>Sample Preview:</span>
                <div className="inline-flex items-center gap-1 p-0.5 bg-white border border-teal-200 rounded-md">
                  {(['husband', 'wife'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => store.switchDemoRole(r)}
                      className={`px-2.5 py-1 text-xs font-medium rounded capitalize transition-colors ${
                        store.demoRole === r
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {r === 'husband' ? 'Husband (Omar)' : 'Wife (Sara)'}
                    </button>
                  ))}
                </div>
                <span className="text-teal-800">
                  {store.demoRole === 'husband'
                    ? 'Husband can see his section + Sara’s section.'
                    : 'Wife sees only her own section.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void store.signInWithGoogle()}
                className="font-medium underline underline-offset-2 hover:text-teal-700 whitespace-nowrap"
              >
                Connect Google Account
              </button>
            </div>
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 pb-24 lg:py-6 lg:pb-6">
          {/* Initial Role Setup Prompt (Non-Blocking) */}
          {store.profile && !store.profile.roleConfigured && (
            <div className="mb-4 bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Configure your household name and role
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Choose whether this account is Husband (can view wife's linked section) or Wife (private from husband's ledger).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHouseholdModalOpen(true)}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Set Name & Role
              </button>
            </div>
          )}

          {/* Mobile Reporting Month Switcher & Install Trigger */}
          <div className="lg:hidden flex items-center justify-between gap-3 mb-4">
            <div className="flex-1 bg-white border border-slate-200 rounded-lg px-2 py-1 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
                aria-label="Previous month"
                className="p-2 text-slate-500 hover:text-slate-900 rounded min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-medium text-slate-800 font-mono tabular-nums whitespace-nowrap">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
                aria-label="Next month"
                className="p-2 text-slate-500 hover:text-slate-900 rounded min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="sm:hidden">
              <PWAInstallButton variant="compact" />
            </div>
          </div>

          {/* Household Section Bar: 2-Section Switcher for Husband ONLY; Private Banner for Wife */}
          {isHusband ? (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto max-w-full">
                <button
                  type="button"
                  onClick={() => setActiveSection('mine')}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    effectiveSection === 'mine'
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {memberDisplayName} (Husband)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('wife')}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    effectiveSection === 'wife'
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {linkedWife ? `${linkedWife.wifeName} (Wife)` : "Wife's Section"}
                </button>
                {linkedWife && (
                  <button
                    type="button"
                    onClick={() => setActiveSection('combined')}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      effectiveSection === 'combined'
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Combined
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setHouseholdModalOpen(true)}
                className="text-xs font-medium text-slate-600 hover:text-teal-700 whitespace-nowrap"
              >
                Household Settings
              </button>
            </div>
          ) : (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3">
              <div className="text-xs text-slate-700">
                <span className="font-semibold text-slate-900">{memberDisplayName}'s Section</span>
                <span className="text-slate-400"> · </span>
                <span>
                  {store.profile?.authorizedViewerEmail
                    ? `View access granted to ${store.profile.authorizedViewerEmail}`
                    : 'Private section (not shared yet)'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setHouseholdModalOpen(true)}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
              >
                Manage Husband Access
              </button>
            </div>
          )}

          {store.actionError && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-3">
              <span>{store.actionError}</span>
              <button
                type="button"
                onClick={() => store.setActionError(null)}
                className="text-red-700 hover:text-red-900 font-medium"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Unlinked Wife Section Empty State for Husband */}
          {effectiveSection === 'wife' && !linkedWife ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-xl mx-auto text-center space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Wife's Section Not Connected Yet
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Ask your wife to open ClearLedger on her iPhone, sign in with her own Google account, set her role to <strong>Wife</strong>, and enter your email (<span className="font-mono text-slate-900">{store.profile?.email}</span>) under Household Settings.
              </p>
              <button
                type="button"
                onClick={() => setHouseholdModalOpen(true)}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
              >
                View Connection Details
              </button>
            </div>
          ) : (
            <>
              {activeNav === 'overview' && (
                <OverviewView
                  selectedMonth={selectedMonth}
                  onSelectMonth={setSelectedMonth}
                  currency={currency}
                  categories={viewCategories}
                  transactions={viewTransactions}
                  budgetStatuses={budgetStatuses}
                  loading={store.dataLoading}
                  readOnly={isReadOnly}
                  showOwnerName={showOwnerName}
                  onNavigate={setActiveNav}
                  onAddTransaction={openNewTransaction}
                  onEditTransaction={openEditTransaction}
                  onLoadSampleData={store.loadSampleTransactions}
                />
              )}

              {activeNav === 'transactions' && (
                <TransactionsView
                  selectedMonth={selectedMonth}
                  currency={currency}
                  categories={viewCategories}
                  transactions={viewTransactions}
                  readOnly={isReadOnly}
                  showOwnerName={showOwnerName}
                  onAddTransaction={openNewTransaction}
                  onEditTransaction={openEditTransaction}
                  onDeleteTransaction={store.deleteTransaction}
                  onReassignCategory={store.reassignTransactionCategory}
                  onOpenCsvImport={() => setCsvModalOpen(true)}
                />
              )}

              {activeNav === 'budgets' && (
                <BudgetsView
                  selectedMonth={selectedMonth}
                  currency={currency}
                  budgetStatuses={budgetStatuses}
                  readOnly={isReadOnly}
                  showOwnerName={showOwnerName}
                  onUpdateBudget={store.updateCategoryBudget}
                  onCreateCategory={openNewCategory}
                />
              )}

              {activeNav === 'categories' && (
                <CategoriesView
                  currency={currency}
                  categories={viewCategories}
                  transactions={viewTransactions}
                  readOnly={isReadOnly}
                  showOwnerName={showOwnerName}
                  onCreateCategory={openNewCategory}
                  onEditCategory={openEditCategory}
                  onDeleteCategory={store.deleteCategoryAndReassign}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Thumb Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active ? 'text-teal-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span className="text-[11px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals (always operate on own writable section) */}
      <TransactionModal
        open={txModalOpen}
        initialTx={editingTx}
        categories={store.categories}
        defaultMonth={selectedMonth}
        currency={currency}
        onClose={() => setTxModalOpen(false)}
        onSave={async (input, existingId) => {
          if (existingId) {
            await store.updateTransaction(existingId, input);
          } else {
            await store.addTransaction(input);
          }
        }}
      />

      <CategoryModal
        open={catModalOpen}
        initialCategory={editingCat}
        onClose={() => setCatModalOpen(false)}
        onSave={async (input, existingId) => {
          if (existingId) {
            await store.updateCategory(existingId, input);
          } else {
            await store.addCategory(input);
          }
        }}
      />

      <CsvImportModal
        open={csvModalOpen}
        categories={store.categories}
        onClose={() => setCsvModalOpen(false)}
        onImport={store.batchImportTransactions}
      />

      <HouseholdSettingsModal
        open={householdModalOpen}
        profile={store.profile}
        wifeLinks={store.wifeLinks}
        onClose={() => setHouseholdModalOpen(false)}
        onSave={store.updateHouseholdSettings}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClearLedgerWorkspace />
    </ErrorBoundary>
  );
}
