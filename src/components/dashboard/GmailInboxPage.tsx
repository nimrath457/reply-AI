import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  Inbox,
  Loader2,
  Mail,
  MailCheck,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearGmailAccessToken,
  connectGmailWithGoogle,
  getGmailAccessToken,
} from '../../lib/firebase.ts';
import {
  GmailAuthError,
  type GmailMessageItem,
  createGmailDraft,
  fetchGmailMessages,
  fetchGmailProfileEmail,
  markGmailMessageRead,
  sendGmailReply,
  trashGmailMessage,
} from '../../lib/gmailService.ts';
import type {
  BusinessProfile,
  FaqEntry,
  GenerationItem,
  LanguageOption,
  ProductItem,
  ResponseLengthOption,
  SubscriptionInfo,
  ToneOption,
  UsageDaily,
} from '../../types.ts';
import { SpatialCard } from '../SpatialCard.tsx';

interface GmailInboxPageProps {
  business: BusinessProfile;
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
}

interface PendingAction {
  title: string;
  description: string;
  preview?: string;
  confirmLabel: string;
  danger?: boolean;
  execute: (token: string) => Promise<void>;
}

const LANGUAGES: LanguageOption[] = ['English', 'Hindi', 'Telugu'];
const TONES: ToneOption[] = ['Friendly', 'Professional', 'Polite', 'Casual', 'Persuasive'];
const LENGTHS: ResponseLengthOption[] = ['Short', 'Medium', 'Detailed'];

export const GmailInboxPage: React.FC<GmailInboxPageProps> = ({
  business,
  faqs,
  products,
  subscription,
  usage,
  activeLanguage,
  onLanguageChange,
  onGenerate,
}) => {
  const [accessToken, setAccessToken] = useState<string | null>(() => getGmailAccessToken());
  const [mailboxEmail, setMailboxEmail] = useState<string>('');
  const [isConnecting, setIsConnecting] = useState(false);

  const [messages, setMessages] = useState<GmailMessageItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);

  const [tone, setTone] = useState<ToneOption>(business.defaultTone);
  const [responseLength, setResponseLength] = useState<ResponseLengthOption>('Medium');
  const [replyDraft, setReplyDraft] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isExecutingAction, setIsExecutingAction] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const remainingQuota = Math.max(0, subscription.dailyLimit - usage.count);
  const selectedMessage = messages.find((m) => m.id === selectedId) || messages[0] || null;

  const loadInbox = useCallback(
    async (token: string, queryText = searchQuery) => {
      setIsLoadingMessages(true);
      setError(null);
      try {
        const [emailAddr, items] = await Promise.all([
          fetchGmailProfileEmail(token),
          fetchGmailMessages(token, queryText, 12),
        ]);
        setMailboxEmail(emailAddr);
        setMessages(items);
        if (items.length > 0) {
          setSelectedId((prev) => (prev && items.some((i) => i.id === prev) ? prev : items[0].id));
        } else {
          setSelectedId(null);
        }
      } catch (err) {
        if (err instanceof GmailAuthError) {
          clearGmailAccessToken();
          setAccessToken(null);
        }
        setError(err instanceof Error ? err.message : 'Unable to load Gmail messages.');
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [searchQuery],
  );

  useEffect(() => {
    if (accessToken) {
      void loadInbox(accessToken, '');
    }
  }, [accessToken, loadInbox]);

  const handleConnectGmail = async () => {
    setIsConnecting(true);
    setError(null);
    try {
      const token = await connectGmailWithGoogle();
      setAccessToken(token);
      setStatusNotice('Gmail connected cleanly for this session.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect Gmail.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnectGmail = () => {
    clearGmailAccessToken();
    setAccessToken(null);
    setMessages([]);
    setMailboxEmail('');
    setSelectedId(null);
    setReplyDraft('');
    setStatusNotice(null);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (accessToken) {
      void loadInbox(accessToken, searchQuery);
    }
  };

  const handleGenerateFromEmail = async () => {
    if (!selectedMessage) return;
    if (remainingQuota <= 0) {
      setError(
        `Daily quota reached (${subscription.dailyLimit}/${subscription.dailyLimit}). Resets at midnight Asia/Kolkata.`,
      );
      return;
    }

    setIsGenerating(true);
    setError(null);
    setStatusNotice(null);
    try {
      const promptInput = `Email Subject: ${selectedMessage.subject}\nFrom: ${selectedMessage.from}\n\nMessage:\n${selectedMessage.bodyText.slice(0, 2000)}`;
      const saved = await onGenerate({
        businessId: business.id,
        customerMessage: promptInput,
        language: activeLanguage,
        tone,
        responseLength,
      });
      setReplyDraft(saved.generatedReply);
      setStatusNotice('Grounded AI reply generated and saved to your history.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate email reply.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyReply = async () => {
    if (!replyDraft) return;
    try {
      await navigator.clipboard.writeText(replyDraft);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard blocked
    }
  };

  const runConfirmedAction = async () => {
    if (!pendingAction || !accessToken) return;
    setIsExecutingAction(true);
    setError(null);
    setStatusNotice(null);
    try {
      await pendingAction.execute(accessToken);
      setPendingAction(null);
    } catch (err) {
      if (err instanceof GmailAuthError) {
        clearGmailAccessToken();
        setAccessToken(null);
      }
      setError(err instanceof Error ? err.message : 'Gmail action failed.');
      setPendingAction(null);
    } finally {
      setIsExecutingAction(false);
    }
  };

  const requestSendReply = () => {
    if (!selectedMessage || !replyDraft.trim()) return;
    setPendingAction({
      title: 'Send Reply via Gmail?',
      description: `This will send an email from ${mailboxEmail || 'your Gmail account'} to ${selectedMessage.replyToEmail} in thread "${selectedMessage.subject}".`,
      preview: replyDraft.trim(),
      confirmLabel: 'Send Email Now',
      execute: async (token) => {
        await sendGmailReply(token, {
          to: selectedMessage.replyToEmail,
          subject: selectedMessage.subject,
          body: replyDraft.trim(),
          threadId: selectedMessage.threadId,
          inReplyTo: selectedMessage.messageIdHeader,
        });
        setStatusNotice(`Email reply sent to ${selectedMessage.replyToEmail}.`);
      },
    });
  };

  const requestSaveDraft = () => {
    if (!selectedMessage || !replyDraft.trim()) return;
    setPendingAction({
      title: 'Save Draft in Gmail?',
      description: `This will create a new reply draft in your Gmail mailbox addressed to ${selectedMessage.replyToEmail}.`,
      preview: replyDraft.trim(),
      confirmLabel: 'Save Draft',
      execute: async (token) => {
        await createGmailDraft(token, {
          to: selectedMessage.replyToEmail,
          subject: selectedMessage.subject,
          body: replyDraft.trim(),
          threadId: selectedMessage.threadId,
          inReplyTo: selectedMessage.messageIdHeader,
        });
        setStatusNotice('Reply draft saved to your Gmail Drafts folder.');
      },
    });
  };

  const requestMarkRead = () => {
    if (!selectedMessage || !selectedMessage.isUnread) return;
    const msgId = selectedMessage.id;
    setPendingAction({
      title: 'Mark Message as Read?',
      description: `Remove the UNREAD label from "${selectedMessage.subject}"?`,
      confirmLabel: 'Mark as Read',
      execute: async (token) => {
        await markGmailMessageRead(token, msgId);
        setMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, isUnread: false } : m)),
        );
        setStatusNotice('Message marked as read in Gmail.');
      },
    });
  };

  const requestTrashMessage = () => {
    if (!selectedMessage) return;
    const msgId = selectedMessage.id;
    const subj = selectedMessage.subject;
    setPendingAction({
      title: 'Move Email to Gmail Trash?',
      description: `Are you sure you want to move "${subj}" from ${selectedMessage.replyToEmail} to Trash?`,
      confirmLabel: 'Move to Trash',
      danger: true,
      execute: async (token) => {
        await trashGmailMessage(token, msgId);
        setMessages((prev) => {
          const next = prev.filter((m) => m.id !== msgId);
          setSelectedId(next[0]?.id ?? null);
          return next;
        });
        setReplyDraft('');
        setStatusNotice('Email moved to Gmail Trash.');
      },
    });
  };

  // Unconnected state: show official "Sign in with Google" button per Workspace Integration guidelines
  if (!accessToken) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 pointer-events-auto">
        <SpatialCard intensity={5} className="p-8 space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-blue-400 mb-1">
                Gmail Customer Inbox
              </p>
              <h1 className="font-display text-2xl font-bold text-white">
                Connect Gmail to ReplyPilot AI
              </h1>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                With your permission, ReplyPilot AI reads incoming customer inquiries from your Gmail inbox, drafts accurate replies grounded strictly in <span className="text-white font-semibold">{business.businessName}</span>&apos;s catalog and policies, and lets you review and confirm every draft or email before sending.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-950/75 border border-rose-800/80 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="rounded-xl bg-[#050b18]/90 border border-slate-800 p-4 text-xs text-slate-300 space-y-1.5">
            <p className="font-semibold text-white">Client-Side Privacy &amp; Control</p>
            <p>Access tokens stay strictly in browser memory for this session and clear automatically on sign-out.</p>
            <p>Sending emails, saving drafts, marking messages read, or moving emails to trash always require your explicit confirmation.</p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleConnectGmail}
              disabled={isConnecting}
              className="gsi-material-button inline-flex items-center justify-center gap-3 px-5 py-3 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 font-semibold text-sm shadow-lg transition-colors cursor-pointer"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                  <span>Connecting Gmail...</span>
                </>
              ) : (
                <>
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    className="w-5 h-5 block"
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                  <span>Sign in with Google</span>
                </>
              )}
            </button>
          </div>
        </SpatialCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Search Bar */}
      <div className="pointer-events-auto">
        <SpatialCard
          intensity={4}
          className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div>
            <p className="text-xs font-medium text-blue-400">
              Connected Mailbox · {mailboxEmail || 'Gmail'}
            </p>
            <h1 className="font-display text-2xl font-bold text-white mt-0.5">
              Gmail Customer Inbox
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customer emails..."
                className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </form>

            <button
              type="button"
              onClick={() => void loadInbox(accessToken, searchQuery)}
              disabled={isLoadingMessages}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMessages ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleDisconnectGmail}
              className="px-3 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 cursor-pointer"
            >
              Disconnect
            </button>
          </div>
        </SpatialCard>
      </div>

      {error && (
        <div className="pointer-events-auto rounded-xl bg-rose-950/80 border border-rose-800/80 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {statusNotice && (
        <div className="pointer-events-auto rounded-xl bg-emerald-950/80 border border-emerald-700/80 px-4 py-3 text-xs text-emerald-200">
          {statusNotice}
        </div>
      )}

      {/* Split-Pane Inbox & AI Grounded Email Composer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Inbox Thread List */}
        <div className="lg:col-span-5 pointer-events-auto">
          <SpatialCard intensity={4} className="p-4">
            <div className="flex items-center justify-between px-2 pb-3 mb-3 border-b border-slate-800">
              <span className="text-xs font-semibold text-slate-300 inline-flex items-center gap-2">
                <Inbox className="w-4 h-4 text-blue-400" />
                <span>Inbox Messages ({messages.length})</span>
              </span>
            </div>

            {isLoadingMessages ? (
              <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                <span>Fetching inbox messages...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                No inbox messages matched your query.
              </div>
            ) : (
              <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
                {messages.map((msg) => {
                  const isActive = selectedMessage?.id === msg.id;
                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(msg.id);
                        setReplyDraft('');
                        setStatusNotice(null);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-950/60 border-blue-500/80'
                          : 'bg-[#050b18]/80 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={`text-xs truncate ${
                            msg.isUnread ? 'font-bold text-white' : 'font-medium text-slate-300'
                          }`}
                        >
                          {msg.from}
                        </span>
                        {msg.isUnread && (
                          <span className="text-[10px] font-semibold text-blue-300 shrink-0">
                            Unread
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-white truncate">{msg.subject}</p>
                      <p className="text-xs text-slate-400 line-clamp-2 mt-1">{msg.snippet}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </SpatialCard>
        </div>

        {/* Right: Selected Email + ReplyPilot AI Composer */}
        <div className="lg:col-span-7 pointer-events-auto">
          {selectedMessage ? (
            <SpatialCard intensity={4} className="p-6 space-y-5">
              {/* Message Header & Actions */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-white">
                    {selectedMessage.subject}
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    From: <span className="text-white">{selectedMessage.from}</span>
                  </p>
                  {selectedMessage.date && (
                    <p className="text-[11px] text-slate-400 mt-0.5">{selectedMessage.date}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {selectedMessage.isUnread && (
                    <button
                      type="button"
                      onClick={requestMarkRead}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
                    >
                      <MailCheck className="w-3.5 h-3.5" />
                      <span>Mark Read</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={requestTrashMessage}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-800/70 bg-rose-950/50 hover:bg-rose-900/70 text-xs font-medium text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Trash</span>
                  </button>
                </div>
              </div>

              {/* Customer Email Body */}
              <div className="rounded-xl bg-[#050b18]/90 border border-slate-800 p-4 max-h-48 overflow-y-auto">
                <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
                  Customer Email Body
                </p>
                <p className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {selectedMessage.bodyText || selectedMessage.snippet}
                </p>
              </div>

              {/* AI Grounded Generation Controls */}
              <div className="space-y-4 pt-2 border-t border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      ReplyPilot AI Grounded Composer
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Grounded in {business.businessName} · {faqs.length} FAQs · {products.length} products · {remainingQuota} replies left today
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Language
                    </label>
                    <select
                      value={activeLanguage}
                      onChange={(e) => onLanguageChange(e.target.value as LanguageOption)}
                      className="w-full rounded-lg bg-[#050b18]/90 border border-slate-700/80 px-2.5 py-2 text-xs text-white"
                    >
                      {LANGUAGES.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Tone
                    </label>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value as ToneOption)}
                      className="w-full rounded-lg bg-[#050b18]/90 border border-slate-700/80 px-2.5 py-2 text-xs text-white"
                    >
                      {TONES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Length
                    </label>
                    <select
                      value={responseLength}
                      onChange={(e) => setResponseLength(e.target.value as ResponseLengthOption)}
                      className="w-full rounded-lg bg-[#050b18]/90 border border-slate-700/80 px-2.5 py-2 text-xs text-white"
                    >
                      {LENGTHS.map((len) => (
                        <option key={len} value={len}>
                          {len}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateFromEmail}
                  disabled={isGenerating || remainingQuota <= 0}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generating Grounded Email Reply...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Generate Grounded Reply</span>
                    </>
                  )}
                </button>

                <textarea
                  rows={6}
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder="Generate an AI reply above or write your own reply to send via Gmail..."
                  className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3.5 py-3 text-sm text-white placeholder:text-slate-500 leading-relaxed focus:outline-none focus:border-blue-500"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleCopyReply}
                    disabled={!replyDraft.trim()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={requestSaveDraft}
                      disabled={!replyDraft.trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Save Draft</span>
                    </button>

                    <button
                      type="button"
                      onClick={requestSendReply}
                      disabled={!replyDraft.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send via Gmail</span>
                    </button>
                  </div>
                </div>
              </div>
            </SpatialCard>
          ) : (
            <SpatialCard intensity={4} className="p-10 text-center">
              <Mail className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <p className="font-display text-base font-semibold text-white">
                Select an email from your Gmail inbox
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Pick a customer message on the left to generate a policy-accurate reply or send a response.
              </p>
            </SpatialCard>
          )}
        </div>
      </div>

      {/* Mandatory Explicit Confirmation Modal for Gmail Write / Destructive Operations */}
      {pendingAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gmail-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 pointer-events-auto"
        >
          <SpatialCard intensity={3} className="w-full max-w-lg p-6 space-y-4 border-slate-600">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 ${
                    pendingAction.danger ? 'text-rose-400' : 'text-blue-400'
                  }`}
                />
                <h2 id="gmail-confirm-title" className="font-display text-lg font-bold text-white">
                  {pendingAction.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                disabled={isExecutingAction}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Cancel confirmation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">{pendingAction.description}</p>

            {pendingAction.preview && (
              <div className="rounded-xl bg-[#050b18]/95 border border-slate-800 p-3.5 max-h-40 overflow-y-auto text-xs text-slate-200 whitespace-pre-wrap">
                {pendingAction.preview}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                disabled={isExecutingAction}
                className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={runConfirmedAction}
                disabled={isExecutingAction}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer ${
                  pendingAction.danger
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-blue-600 hover:bg-blue-500'
                }`}
              >
                {isExecutingAction && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{pendingAction.confirmLabel}</span>
              </button>
            </div>
          </SpatialCard>
        </div>
      )}
    </div>
  );
};
