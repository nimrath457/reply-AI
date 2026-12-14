import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  History,
  Loader2,
  Search,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import type { GenerationItem, LanguageOption, ToneOption } from '../../types.ts';
import { SpatialCard } from '../SpatialCard.tsx';

interface HistoryPageProps {
  generations: GenerationItem[];
  onDeleteGeneration: (id: string) => Promise<void>;
}

function formatKolkataTimestamp(raw: unknown): string {
  try {
    let date: Date;
    if (raw && typeof raw === 'object' && 'toDate' in raw && typeof (raw as { toDate: () => Date }).toDate === 'function') {
      date = (raw as { toDate: () => Date }).toDate();
    } else if (raw instanceof Date) {
      date = raw;
    } else if (typeof raw === 'string' || typeof raw === 'number') {
      date = new Date(raw);
    } else {
      return 'Just now';
    }
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return 'Recent';
  }
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  generations,
  onDeleteGeneration,
}) => {
  const [search, setSearch] = useState('');
  const [languageFilter, setLanguageFilter] = useState<string>('ALL');
  const [toneFilter, setToneFilter] = useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return generations.filter((g) => {
      if (languageFilter !== 'ALL' && g.language !== (languageFilter as LanguageOption)) {
        return false;
      }
      if (toneFilter !== 'ALL' && g.tone !== (toneFilter as ToneOption)) {
        return false;
      }
      if (!q) return true;
      return (
        g.customerMessage.toLowerCase().includes(q) ||
        g.generatedReply.toLowerCase().includes(q)
      );
    });
  }, [generations, search, languageFilter, toneFilter]);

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
    <div className="space-y-6 pointer-events-auto">
      <SpatialCard intensity={4} className="p-6">
        <h1 className="font-display text-2xl font-bold text-white">
          Conversation History
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Search, filter, copy, or clean up your saved customer messages and generated replies ({generations.length} total).
        </p>
      </SpatialCard>

      {/* Filters */}
      <SpatialCard
        intensity={3}
        className="p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer inquiries or generated replies..."
            className="w-full rounded-xl bg-[#050b18]/90 border border-slate-700/80 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            aria-label="Filter by language"
            className="rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3 py-2 text-xs font-medium text-white"
          >
            <option value="ALL">All Languages</option>
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Telugu">Telugu</option>
          </select>

          <select
            value={toneFilter}
            onChange={(e) => setToneFilter(e.target.value)}
            aria-label="Filter by tone"
            className="rounded-xl bg-[#050b18]/90 border border-slate-700/80 px-3 py-2 text-xs font-medium text-white"
          >
            <option value="ALL">All Tones</option>
            <option value="Friendly">Friendly</option>
            <option value="Professional">Professional</option>
            <option value="Polite">Polite</option>
            <option value="Casual">Casual</option>
            <option value="Persuasive">Persuasive</option>
          </select>
        </div>
      </SpatialCard>

      {filtered.length === 0 ? (
        <SpatialCard intensity={4} className="p-10 text-center">
          <History className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="font-display text-base font-semibold text-white">
            No matching reply history
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Try clearing your search filters or generate a new reply in the AI Reply Studio.
          </p>
        </SpatialCard>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <SpatialCard key={item.id} intensity={4} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-blue-300">{item.language}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.tone}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.responseLength}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatKolkataTimestamp(item.createdAt)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {item.feedbackRating === 'up' && (
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  {item.feedbackRating === 'down' && (
                    <ThumbsDown className="w-3.5 h-3.5 text-rose-400" />
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.generatedReply)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-blue-300 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Reply</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={async () => {
                      setDeletingId(item.id);
                      try {
                        await onDeleteGeneration(item.id);
                      } finally {
                        setDeletingId(null);
                      }
                    }}
                    aria-label="Delete generation"
                    className="p-1.5 rounded-lg border border-slate-700 hover:bg-rose-950 hover:border-rose-700 text-slate-300 hover:text-rose-300 cursor-pointer"
                  >
                    {deletingId === item.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#050b18]/90 border border-slate-800 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-400 mb-1">
                    Customer Message
                  </p>
                  <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {item.customerMessage}
                  </p>
                </div>

                <div className="rounded-xl bg-blue-950/35 border border-blue-800/60 p-3.5">
                  <p className="text-[11px] font-semibold text-blue-300 mb-1">
                    Generated Reply
                  </p>
                  <p className="text-sm text-white whitespace-pre-wrap leading-relaxed">
                    {item.generatedReply}
                  </p>
                </div>
              </div>
            </SpatialCard>
          ))}
        </div>
      )}
    </div>
  );
};
