import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface SignInViewProps {
  onSignInGoogle: () => Promise<void>;
  onEnterDemo: () => void;
  authError: string | null;
}

export const SignInView: React.FC<SignInViewProps> = ({
  onSignInGoogle,
  onEnterDemo,
  authError,
}) => {
  const [signingIn, setSigningIn] = React.useState(false);

  const handleGoogle = async () => {
    setSigningIn(true);
    try {
      await onSignInGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <span className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0">
            ClearLedger
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={handleGoogle}
              disabled={signingIn}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 min-h-[40px]"
            >
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-xs font-medium text-teal-700 tracking-wide">
            Personal Finance & Budget Workspace
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
            Track every expense, categorize automatically, and stay ahead of monthly budgets.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            ClearLedger gives you a clean, private ledger for daily expenses, income streams,
            keyword-based categorization rules, and real-time budget pacing across months.
          </p>

          <ul className="space-y-3 pt-1 text-sm text-slate-700">
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
              <span>Automatic merchant keyword matching and one-click CSV statement import</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
              <span>Category-level monthly budget caps with daily pace indicators</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
              <span>Private cloud persistence scoped strictly to your Google account</span>
            </li>
          </ul>

          {authError && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
              {authError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleGoogle}
              disabled={signingIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <span>{signingIn ? 'Connecting...' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onEnterDemo}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Explore Sample Workspace
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs text-slate-500">Monthly Budget Utilization</p>
                <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  $3,262.84 <span className="text-sm font-normal text-slate-500">/ $3,910.00</span>
                </p>
              </div>
              <span className="text-xs font-medium text-emerald-700">On Track · 83%</span>
            </div>

            <div className="space-y-4">
              {[
                { name: 'Housing & Rent', spent: '$1,850.00', cap: '$1,850.00', pct: 100, color: '#1D4ED8', status: 'At Limit' },
                { name: 'Groceries', spent: '$454.85', cap: '$600.00', pct: 76, color: '#0F766E', status: 'On Track' },
                { name: 'Dining & Coffee', spent: '$247.20', cap: '$320.00', pct: 77, color: '#B45309', status: 'On Track' },
                { name: 'Shopping', spent: '$314.00', cap: '$300.00', pct: 105, color: '#DC2626', status: 'Over Budget' },
              ].map((row) => (
                <div key={row.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="font-medium text-slate-800">{row.name}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span className="text-slate-700">{row.spent}</span>
                      <span className="text-slate-400">/ {row.cap}</span>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, row.pct)}%`,
                        backgroundColor: row.pct > 100 ? '#DC2626' : row.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Sample workspace ledger</span>
              <span className="font-mono tabular-nums">Net Cashflow +$2,787.16</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
