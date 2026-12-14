import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Database,
  Loader2,
  Mail,
  MessageSquare,
  Send,
  Store,
} from 'lucide-react';
import type {
  AppRoute,
  BusinessProfile,
  FaqEntry,
  GenerationItem,
  LanguageOption,
  ProductItem,
  SubscriptionInfo,
  ToneOption,
  UsageDaily,
  UserProfile,
} from '../../types.ts';
import { SpatialCard } from '../SpatialCard.tsx';

interface OverviewPageProps {
  profile: UserProfile;
  business: BusinessProfile;
  faqs: FaqEntry[];
  products: ProductItem[];
  generations: GenerationItem[];
  subscription: SubscriptionInfo;
  usage: UsageDaily;
  onNavigate: (route: AppRoute) => void;
  onQuickGenerate: (params: {
    customerMessage: string;
    language: LanguageOption;
    tone: ToneOption;
  }) => Promise<GenerationItem>;
  onLoadSample: () => Promise<void>;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  profile,
  business,
  faqs,
  products,
  generations,
  subscription,
  usage,
  onNavigate,
  onQuickGenerate,
  onLoadSample,
}) => {
  const [quickMessage, setQuickMessage] = useState('');
  const [quickReply, setQuickReply] = useState<string | null>(null);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const remainingQuota = Math.max(0, subscription.dailyLimit - usage.count);
  const recentGenerations = generations.slice(0, 4);

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMessage.trim()) return;
    setIsGenerating(true);
    setQuickError(null);
    try {
      const saved = await onQuickGenerate({
        customerMessage: quickMessage.trim(),
        language: business.defaultLanguage,
        tone: business.defaultTone,
      });
      setQuickReply(saved.generatedReply);
      setQuickMessage('');
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'Unable to generate quick reply.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSampleClick = async () => {
    setIsLoadingSample(true);
    try {
      await onLoadSample();
    } finally {
      setIsLoadingSample(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome & Onboarding Strip */}
      <div className="pointer-events-auto">
        <SpatialCard
          intensity={4}
          className="p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
        >
          <div>
            <p className="text-xs font-medium text-blue-400 mb-1">
              {business.businessName} · {business.location || 'India'}
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              Welcome back, {profile.fullName}
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Your 3D business workspace is synced with {faqs.length} FAQs and {products.length} catalog items.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {faqs.length === 0 && products.length === 0 && (
              <button
                type="button"
                onClick={handleSampleClick}
                disabled={isLoadingSample}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isLoadingSample ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Database className="w-3.5 h-3.5" />
                )}
                <span>Load Nimrath Fashion Sample</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/gmail')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mail className="w-4 h-4 text-blue-400" />
              <span>Gmail Inbox</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/generate')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open Full Reply Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </SpatialCard>
      </div>

      {/* Real Database Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pointer-events-auto">
        <SpatialCard intensity={7} className="p-5">
          <p className="text-xs font-medium text-slate-400 mb-2">Total Generated Replies</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-white">
            {generations.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">Saved in conversation archive</p>
        </SpatialCard>

        <SpatialCard intensity={7} className="p-5">
          <p className="text-xs font-medium text-slate-400 mb-2">Daily Usage ({usage.dateKey})</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-white">
            {usage.count}{' '}
            <span className="text-sm font-normal text-slate-400">/ {subscription.dailyLimit}</span>
          </p>
          <p className="text-xs text-slate-400 mt-1">Resets midnight Asia/Kolkata</p>
        </SpatialCard>

        <SpatialCard intensity={7} className="p-5">
          <p className="text-xs font-medium text-slate-400 mb-2">Remaining Today</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-blue-400">
            {remainingQuota}
          </p>
          <p className="text-xs text-slate-400 mt-1">Available replies today</p>
        </SpatialCard>

        <SpatialCard
          intensity={7}
          glowColor="rgba(59, 130, 246, 0.25)"
          className="p-5 border-blue-500/60"
        >
          <p className="text-xs font-medium text-slate-400 mb-2">Subscription Plan</p>
          <p className="font-display text-2xl font-bold text-white">
            {subscription.planName}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard/billing')}
            className="text-xs text-blue-400 hover:text-blue-300 font-medium mt-2 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Manage plan &amp; limits</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </SpatialCard>
      </div>

      {/* Quick Reply Generator + Recent Conversations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 pointer-events-auto">
          <SpatialCard intensity={5} className="p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Quick Reply Generator
                </h2>
                <p className="text-xs text-slate-400">
                  Uses {business.defaultLanguage} · {business.defaultTone} tone by default
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/dashboard/business')}
                className="text-xs font-medium text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            </div>

            <form onSubmit={handleQuickSubmit} className="space-y-3">
              <textarea
                rows={3}
                value={quickMessage}
                onChange={(e) => setQuickMessage(e.target.value)}
                placeholder="Paste a customer WhatsApp or Instagram message..."
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              {quickError && (
                <p className="text-xs text-rose-200 bg-rose-950/75 border border-rose-800/80 rounded-lg px-3 py-2">
                  {quickError}
                </p>
              )}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/knowledge')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{faqs.length} FAQs · {products.length} Products</span>
                </button>
                <button
                  type="submit"
                  disabled={isGenerating || !quickMessage.trim() || remainingQuota <= 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Generate &amp; Save</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {quickReply && (
              <div className="mt-4 pt-4 border-t border-slate-800">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-slate-400">Latest Quick Reply</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('quick', quickReply)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    {copiedId === 'quick' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm text-slate-100 bg-[#050b18]/90 border border-slate-800 rounded-xl p-3.5 leading-relaxed">
                  {quickReply}
                </p>
              </div>
            )}
          </SpatialCard>
        </div>

        <div className="lg:col-span-6 pointer-events-auto">
          <SpatialCard intensity={5} className="p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-lg font-semibold text-white">
                Recent Conversations
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('/dashboard/history')}
                className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                View All
              </button>
            </div>

            {recentGenerations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center">
                <MessageSquare className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-200">No replies generated yet</p>
                <p className="text-xs text-slate-400 mt-1 mb-4">
                  Generate your first business-grounded customer reply to start building your history.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/generate')}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 cursor-pointer"
                >
                  Open Reply Studio
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800">
                {recentGenerations.map((gen) => (
                  <div key={gen.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-1">
                      <span>
                        {gen.language} · {gen.tone} · {gen.responseLength}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(gen.id, gen.generatedReply)}
                        className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
                      >
                        {copiedId === gen.id ? (
                          <>
                            <Check className="w-3 h-3" />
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
                    <p className="text-xs font-medium text-slate-200 line-clamp-1">
                      Customer: &ldquo;{gen.customerMessage}&rdquo;
                    </p>
                    <p className="text-xs text-slate-400 line-clamp-2 mt-1">
                      {gen.generatedReply}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </SpatialCard>
        </div>
      </div>
    </div>
  );
};
