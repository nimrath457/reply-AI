import React, { useState } from 'react';
import { CheckCircle2, CreditCard, Loader2, LogOut, Save, ShieldCheck } from 'lucide-react';
import type { SubscriptionInfo, UsageDaily, UserProfile } from '../../types.ts';
import { SpatialCard } from '../SpatialCard.tsx';

interface BillingPageProps {
  subscription: SubscriptionInfo;
  usage: UsageDaily;
}

export const BillingPage: React.FC<BillingPageProps> = ({ subscription, usage }) => {
  const usagePct =
    subscription.dailyLimit > 0
      ? Math.min(100, Math.round((usage.count / subscription.dailyLimit) * 100))
      : 0;
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="space-y-6 max-w-5xl pointer-events-auto">
      <SpatialCard intensity={4} className="p-6">
        <h1 className="font-display text-2xl font-bold text-white">
          Billing &amp; Usage Quota
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Track your daily reply allowance in Asia/Kolkata time and compare INR subscription tiers.
        </p>
      </SpatialCard>

      {/* Current Usage Card */}
      <SpatialCard intensity={4} className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-400">Active Plan</p>
            <p className="font-display text-2xl font-bold text-white mt-0.5">
              {subscription.planName} Plan
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-slate-400">
              Daily Quota ({usage.dateKey})
            </p>
            <p className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
              {usage.count} / {subscription.dailyLimit} replies
            </p>
          </div>
        </div>

        <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-blue-500 transition-all"
            style={{ width: `${usagePct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>{usagePct}% of daily allowance used</span>
          <span>Resets daily at 00:00 IST (Asia/Kolkata)</span>
        </div>
      </SpatialCard>

      {notice && (
        <div className="rounded-xl bg-blue-950/75 border border-blue-700/80 px-4 py-3 text-xs text-blue-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0 text-blue-400" />
          <span>{notice}</span>
        </div>
      )}

      {/* Plans Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          {
            id: 'FREE',
            name: 'Free',
            price: '₹0 / month',
            limit: '10 replies / day',
            profiles: '1 business profile',
            support: 'Standard generation',
          },
          {
            id: 'STARTER',
            name: 'Starter',
            price: '₹199 / month',
            limit: '100 replies / day',
            profiles: 'Full knowledge base',
            support: 'All 5 tones + history',
          },
          {
            id: 'PRO',
            name: 'Pro',
            price: '₹499 / month',
            limit: '500 replies / day',
            profiles: 'Multiple business profiles',
            support: 'Priority support',
          },
        ].map((plan) => {
          const isCurrent = subscription.planName === plan.id;
          return (
            <SpatialCard
              key={plan.id}
              intensity={7}
              glowColor={isCurrent ? 'rgba(59, 130, 246, 0.28)' : 'rgba(59, 130, 246, 0.16)'}
              className={`p-6 flex flex-col justify-between ${
                isCurrent ? 'border-blue-500/80 bg-[#0f1d38]/92' : ''
              }`}
            >
              <div>
                <h2 className="font-display text-lg font-bold text-white">{plan.name}</h2>
                <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2 mb-4">
                  {plan.price}
                </p>
                <div className="space-y-2 text-xs pt-4 border-t border-slate-800 text-slate-300">
                  <p>{plan.limit}</p>
                  <p>{plan.profiles}</p>
                  <p>{plan.support}</p>
                </div>
              </div>

              <button
                type="button"
                disabled={isCurrent}
                onClick={() =>
                  setNotice(
                    `Razorpay UPI/Card checkout for ${plan.name} (${plan.price}) activates only after configuring RAZORPAY_KEY_ID and verified webhook confirmation (/api/billing/verify-webhook). Subscriptions are never simulated without payment confirmation.`,
                  )
                }
                className={`mt-6 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40 cursor-default'
                    : 'bg-blue-600 hover:bg-blue-500 text-white'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{isCurrent ? 'Current Plan' : `Upgrade to ${plan.name}`}</span>
              </button>
            </SpatialCard>
          );
        })}
      </div>
    </div>
  );
};

interface SettingsPageProps {
  profile: UserProfile;
  onUpdateProfile: (updates: {
    fullName: string;
    timezone: string;
    currency: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  profile,
  onUpdateProfile,
  onSignOut,
}) => {
  const [fullName, setFullName] = useState(profile.fullName);
  const [timezone, setTimezone] = useState(profile.timezone || 'Asia/Kolkata');
  const [currency, setCurrency] = useState(profile.currency || 'INR');
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    setIsSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      await onUpdateProfile({
        fullName: fullName.trim(),
        timezone,
        currency,
      });
      setSavedNotice('Account preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6 pointer-events-auto">
      <SpatialCard intensity={4} className="p-6">
        <h1 className="font-display text-2xl font-bold text-white">
          Account Settings
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Manage your profile identity, regional timezone, currency format, and active session.
        </p>
      </SpatialCard>

      <SpatialCard intensity={4} className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          {savedNotice && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-950/70 border border-emerald-700/80 px-4 py-3 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}
          {error && (
            <div className="rounded-xl bg-rose-950/75 border border-rose-800/80 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Account Email
              </label>
              <input
                type="email"
                value={profile.email}
                disabled
                className="w-full rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-sm text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Timezone
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York</option>
                <option value="Europe/London">Europe/London</option>
                <option value="Asia/Singapore">Asia/Singapore</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Display Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-800/80 bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save Preferences</span>
            </button>
          </div>
        </form>
      </SpatialCard>
    </div>
  );
};
