import React, { useEffect, useState } from 'react';
import { CheckCircle2, Database, Loader2, Save } from 'lucide-react';
import type { BusinessProfile, LanguageOption, ToneOption } from '../../types.ts';
import { SpatialCard } from '../SpatialCard.tsx';

interface BusinessProfilePageProps {
  business: BusinessProfile;
  onSaveBusiness: (updated: Omit<BusinessProfile, 'createdAt' | 'updatedAt'>) => Promise<void>;
  onLoadSample: () => Promise<void>;
}

export const BusinessProfilePage: React.FC<BusinessProfilePageProps> = ({
  business,
  onSaveBusiness,
  onLoadSample,
}) => {
  const [form, setForm] = useState({
    businessName: business.businessName,
    businessType: business.businessType,
    description: business.description,
    location: business.location,
    website: business.website,
    contactInformation: business.contactInformation,
    defaultLanguage: business.defaultLanguage,
    defaultTone: business.defaultTone,
    deliveryPolicy: business.deliveryPolicy,
    returnPolicy: business.returnPolicy,
    refundPolicy: business.refundPolicy,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm({
      businessName: business.businessName,
      businessType: business.businessType,
      description: business.description,
      location: business.location,
      website: business.website,
      contactInformation: business.contactInformation,
      defaultLanguage: business.defaultLanguage,
      defaultTone: business.defaultTone,
      deliveryPolicy: business.deliveryPolicy,
      returnPolicy: business.returnPolicy,
      refundPolicy: business.refundPolicy,
    });
  }, [business]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.businessName.trim() || !form.businessType.trim()) {
      setError('Business name and category are required.');
      return;
    }
    setIsSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      await onSaveBusiness({
        id: business.id,
        userId: business.userId,
        ...form,
      });
      setSavedNotice('Business profile and store policies saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save business profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadSampleClick = async () => {
    setIsLoadingSample(true);
    setSavedNotice(null);
    setError(null);
    try {
      await onLoadSample();
      setSavedNotice('Nimrath Fashion sample profile, FAQs, and catalog loaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load sample data.');
    } finally {
      setIsLoadingSample(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6 pointer-events-auto">
      <SpatialCard
        intensity={4}
        className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Business Profile</h1>
          <p className="text-sm text-slate-300 mt-1">
            Configure your isolated store identity and official policies used to ground AI replies.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLoadSampleClick}
          disabled={isLoadingSample}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isLoadingSample ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Database className="w-3.5 h-3.5" />
          )}
          <span>Load Nimrath Fashion Sample</span>
        </button>
      </SpatialCard>

      <SpatialCard intensity={3} className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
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
                Business Name *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Business Category *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={form.businessType}
                onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                placeholder="e.g. Clothing Boutique, Electronics Shop"
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Location / City
              </label>
              <input
                type="text"
                maxLength={160}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Hyderabad, Telangana"
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Website or Store Link
              </label>
              <input
                type="text"
                maxLength={240}
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://yourstore.in"
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Contact Information (WhatsApp / Phone / Support Email)
              </label>
              <input
                type="text"
                maxLength={240}
                value={form.contactInformation}
                onChange={(e) => setForm({ ...form, contactInformation: e.target.value })}
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Business Description
              </label>
              <textarea
                rows={3}
                maxLength={1200}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe what you sell, specialties, and store hours..."
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Default Language
              </label>
              <select
                value={form.defaultLanguage}
                onChange={(e) =>
                  setForm({ ...form, defaultLanguage: e.target.value as LanguageOption })
                }
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Telugu">Telugu</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Default Communication Tone
              </label>
              <select
                value={form.defaultTone}
                onChange={(e) => setForm({ ...form, defaultTone: e.target.value as ToneOption })}
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              >
                <option value="Friendly">Friendly</option>
                <option value="Professional">Professional</option>
                <option value="Polite">Polite</option>
                <option value="Casual">Casual</option>
                <option value="Persuasive">Persuasive</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">
              Official Store Policies
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Delivery Policy
              </label>
              <textarea
                rows={2}
                maxLength={1200}
                value={form.deliveryPolicy}
                onChange={(e) => setForm({ ...form, deliveryPolicy: e.target.value })}
                placeholder="e.g. Same-day delivery in Hyderabad; 4-6 business days Pan-India."
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Return &amp; Exchange Policy
              </label>
              <textarea
                rows={2}
                maxLength={1200}
                value={form.returnPolicy}
                onChange={(e) => setForm({ ...form, returnPolicy: e.target.value })}
                placeholder="e.g. 7-day return window for unworn products with tags intact."
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Refund Policy
              </label>
              <textarea
                rows={2}
                maxLength={1200}
                value={form.refundPolicy}
                onChange={(e) => setForm({ ...form, refundPolicy: e.target.value })}
                placeholder="e.g. Refunds processed within 5-7 business days after inspection."
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save Business Profile</span>
            </button>
          </div>
        </form>
      </SpatialCard>
    </div>
  );
};
