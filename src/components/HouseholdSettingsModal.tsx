import React, { useEffect, useState } from 'react';
import { Check, Copy, Shield, UserCheck, X } from 'lucide-react';
import type { HouseholdSettingsInput } from '../hooks/useFinanceStore';
import { LIMITS } from '../lib/validation';
import type { HouseholdLink, HouseholdRole, UserProfile } from '../types/finance';

interface HouseholdSettingsModalProps {
  open: boolean;
  profile: UserProfile | null;
  wifeLinks: HouseholdLink[];
  onClose: () => void;
  onSave: (input: HouseholdSettingsInput) => Promise<void>;
}

export const HouseholdSettingsModal: React.FC<HouseholdSettingsModalProps> = ({
  open,
  profile,
  wifeLinks,
  onClose,
  onSave,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<HouseholdRole>('husband');
  const [authorizedViewerEmail, setAuthorizedViewerEmail] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !profile) return;
    setError(null);
    setDisplayName(profile.displayName);
    setRole(profile.role);
    setAuthorizedViewerEmail(profile.authorizedViewerEmail || '');
  }, [open, profile]);

  if (!open || !profile) return null;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave({
        displayName,
        role,
        authorizedViewerEmail: role === 'wife' ? authorizedViewerEmail : '',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save household settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="household-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg max-h-[92dvh] overflow-y-auto shadow-lg pb-safe">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="household-modal-title" className="text-base font-semibold text-slate-900">
            Household Member & Access Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-md min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Your Name (shown on your entries & payments)
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Omar or Sara"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Household Section Role
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('husband')}
                className={`p-3.5 text-left rounded-xl border transition-colors ${
                  role === 'husband'
                    ? 'border-teal-700 bg-teal-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">Husband</span>
                  {role === 'husband' && <UserCheck className="w-4 h-4 text-teal-700" />}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Private section for your entries, plus view access to your wife's section when linked.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setRole('wife')}
                className={`p-3.5 text-left rounded-xl border transition-colors ${
                  role === 'wife'
                    ? 'border-teal-700 bg-teal-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">Wife</span>
                  {role === 'wife' && <UserCheck className="w-4 h-4 text-teal-700" />}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Your own section under your name. You never see the husband's section.
                </p>
              </button>
            </div>
          </div>

          {role === 'wife' ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-800">
                <Shield className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Grant Read-Only Access to Husband</span>
              </div>
              <input
                type="email"
                maxLength={LIMITS.EMAIL_MAX}
                value={authorizedViewerEmail}
                onChange={(e) => setAuthorizedViewerEmail(e.target.value)}
                placeholder="husband@gmail.com"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Enter your husband's Google account email so he can view your spending and budgets. Leave blank to keep your section completely private.
              </p>
            </div>
          ) : (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-800">
                <Shield className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Connecting Your Wife's Section</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Ask your wife to sign in on her phone, set her role to <strong>Wife</strong>, and enter your email below in her Household Settings:
              </p>
              <div className="flex items-center justify-between gap-2 p-2.5 bg-white border border-slate-200 rounded-lg">
                <span className="text-xs font-mono text-slate-800 truncate">{profile.email}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyEmail()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-700" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              {wifeLinks.length > 0 && (
                <p className="text-xs text-emerald-700 font-medium">
                  Connected: {wifeLinks.map((w) => w.wifeName).join(', ')}
                </p>
              )}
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
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
