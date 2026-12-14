import React, { useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Save,
  Send,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import type {
  BusinessProfile,
  FaqEntry,
  FeedbackRating,
  GenerationItem,
  LanguageOption,
  ProductItem,
  ResponseLengthOption,
  SubscriptionInfo,
  ToneOption,
  UsageDaily,
} from '../../types.ts';
import { SpatialCard } from '../SpatialCard.tsx';

interface GeneratorPageProps {
  businesses: BusinessProfile[];
  selectedBusinessId: string;
  onSelectBusinessId: (id: string) => void;
  faqs: FaqEntry[];
  products: ProductItem[];
  subscription: SubscriptionInfo;
  usage: UsageDaily;
  activeLanguage: LanguageOption;
  onLanguageChange: (lang: LanguageOption) => void;
  onGenerate: (params: {
    businessId: string;
    customerMessage: string;
    language: LanguageOption;
    tone: ToneOption;
    responseLength: ResponseLengthOption;
  }) => Promise<GenerationItem>;
  onUpdateReplyText: (generationId: string, newReply: string) => Promise<void>;
  onSubmitFeedback: (
    generationId: string,
    rating: FeedbackRating,
    feedbackText: string,
  ) => Promise<void>;
}

const TONES: ToneOption[] = ['Friendly', 'Professional', 'Casual', 'Polite', 'Persuasive'];
const LANGUAGES: LanguageOption[] = ['English', 'Hindi', 'Telugu'];
const LENGTHS: ResponseLengthOption[] = ['Short', 'Medium', 'Detailed'];

export const GeneratorPage: React.FC<GeneratorPageProps> = ({
  businesses,
  selectedBusinessId,
  onSelectBusinessId,
  faqs,
  products,
  subscription,
  usage,
  activeLanguage,
  onLanguageChange,
  onGenerate,
  onUpdateReplyText,
  onSubmitFeedback,
}) => {
  const activeBusiness =
    businesses.find((b) => b.id === selectedBusinessId) || businesses[0];

  const [customerMessage, setCustomerMessage] = useState('');
  const [tone, setTone] = useState<ToneOption>(activeBusiness?.defaultTone ?? 'Friendly');
  const [responseLength, setResponseLength] = useState<ResponseLengthOption>('Medium');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [currentGeneration, setCurrentGeneration] = useState<GenerationItem | null>(null);
  const [editableReply, setEditableReply] = useState('');
  const [feedbackText, setFeedbackText] = useState('');
  const [copied, setCopied] = useState(false);

  const remaining = Math.max(0, subscription.dailyLimit - usage.count);
  const bizFaqs = faqs.filter((f) => f.businessId === activeBusiness?.id);
  const bizProducts = products.filter((p) => p.businessId === activeBusiness?.id);

  const runGeneration = async () => {
    if (!customerMessage.trim()) {
      setError('Please enter a customer message first.');
      return;
    }
    if (remaining <= 0) {
      setError(`Daily quota reached (${subscription.dailyLimit}/${subscription.dailyLimit}). Resets at midnight Asia/Kolkata.`);
      return;
    }

    setIsGenerating(true);
    setError(null);
    setStatusNotice(null);
    try {
      const result = await onGenerate({
        businessId: activeBusiness.id,
        customerMessage: customerMessage.trim(),
        language: activeLanguage,
        tone,
        responseLength,
      });
      setCurrentGeneration(result);
      setEditableReply(result.generatedReply);
      setFeedbackText(result.feedbackText || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate reply.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runGeneration();
  };

  const handleSaveEdit = async () => {
    if (!currentGeneration || !editableReply.trim()) return;
    setIsSavingEdit(true);
    setStatusNotice(null);
    try {
      await onUpdateReplyText(currentGeneration.id, editableReply.trim());
      setCurrentGeneration({ ...currentGeneration, generatedReply: editableReply.trim() });
      setStatusNotice('Edited reply saved to conversation history.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleCopy = async () => {
    if (!editableReply) return;
    try {
      await navigator.clipboard.writeText(editableReply);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handleFeedback = async (rating: FeedbackRating) => {
    if (!currentGeneration) return;
    try {
      await onSubmitFeedback(currentGeneration.id, rating, feedbackText);
      setCurrentGeneration({ ...currentGeneration, feedbackRating: rating, feedbackText });
      setStatusNotice('Feedback recorded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save feedback.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Input & Controls */}
      <div className="lg:col-span-6 pointer-events-auto">
        <SpatialCard intensity={5} className="p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h1 className="font-display text-xl font-bold text-white">
                  AI Reply Generator
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Grounded to {bizFaqs.length} FAQs &amp; {bizProducts.length} products ·{' '}
                  <span className="font-mono tabular-nums text-blue-300">{remaining}</span> replies remaining today
                </p>
              </div>
              {businesses.length > 1 && (
                <select
                  value={activeBusiness.id}
                  onChange={(e) => onSelectBusinessId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#050b18] px-3 py-1.5 text-xs font-medium text-white"
                  aria-label="Select business profile"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.businessName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label
                htmlFor="customer-message-input"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Customer Message
              </label>
              <textarea
                id="customer-message-input"
                rows={5}
                maxLength={2500}
                value={customerMessage}
                onChange={(e) => setCustomerMessage(e.target.value)}
                placeholder="Example: Hi! Do you deliver to Hyderabad and what is the return policy on festive kurtis?"
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              <div className="flex justify-between mt-1 text-[11px] text-slate-400 font-mono tabular-nums">
                <span>Prompt injection protection active</span>
                <span>{customerMessage.length} / 2500</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Language
                </span>
                <div className="flex gap-1 p-1 bg-[#050b18]/90 border border-slate-800 rounded-xl">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => onLanguageChange(lang)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        activeLanguage === lang
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Response Length
                </span>
                <div className="flex gap-1 p-1 bg-[#050b18]/90 border border-slate-800 rounded-xl">
                  {LENGTHS.map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => setResponseLength(len)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        responseLength === len
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {len}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                Tone
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TONES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      tone === t
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#050b18]/90 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-950/75 border border-rose-800/80 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isGenerating || remaining <= 0}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Reply...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Generate Reply</span>
                </>
              )}
            </button>
          </form>
        </SpatialCard>
      </div>

      {/* Right Generated Reply Output, Editor & Feedback */}
      <div className="lg:col-span-6 pointer-events-auto">
        <SpatialCard intensity={5} className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Customer-Ready Response
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {currentGeneration
                  ? `${currentGeneration.language} · ${currentGeneration.tone} · ${currentGeneration.model}`
                  : 'Your generated reply will appear here for editing and copying'}
              </p>
            </div>
            {currentGeneration && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={runGeneration}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                  <span>Regenerate</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
                >
                  {copied ? (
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
            )}
          </div>

          <div>
            <label
              htmlFor="editable-reply-box"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              Editable Reply Draft
            </label>
            <textarea
              id="editable-reply-box"
              rows={7}
              value={editableReply}
              onChange={(e) => setEditableReply(e.target.value)}
              placeholder="Generate a reply on the left to inspect, customize, copy, or save edits."
              className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-3 text-sm text-white placeholder:text-slate-500 leading-relaxed focus:outline-none focus:border-blue-500"
            />
          </div>

          {statusNotice && (
            <div className="rounded-xl bg-emerald-950/70 border border-emerald-700/80 px-3.5 py-2.5 text-xs text-emerald-200">
              {statusNotice}
            </div>
          )}

          {currentGeneration && (
            <div className="pt-2 border-t border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={isSavingEdit}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {isSavingEdit ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save Edited Response</span>
                </button>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Quality feedback:</span>
                  <button
                    type="button"
                    onClick={() => handleFeedback('up')}
                    aria-label="Helpful reply"
                    className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                      currentGeneration.feedbackRating === 'up'
                        ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                        : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <ThumbsUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFeedback('down')}
                    aria-label="Needs improvement"
                    className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                      currentGeneration.feedbackRating === 'down'
                        ? 'bg-rose-950 border-rose-500 text-rose-300'
                        : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <ThumbsDown className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={500}
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="Optional note on accuracy or tone..."
                  className="flex-1 rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleFeedback(
                      currentGeneration.feedbackRating === 'none'
                        ? 'up'
                        : currentGeneration.feedbackRating,
                    )
                  }
                  className="px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </div>
          )}
        </SpatialCard>
      </div>
    </div>
  );
};
