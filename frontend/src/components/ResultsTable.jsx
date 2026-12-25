import { useMemo, useState } from 'react';
import { AlertTriangle, Search, Star } from 'lucide-react';
import DiffText from './DiffText.jsx';
import { resolveAssetUrl } from '../api.js';

const FAILURE_TAGS = [
  'Dropped Digit',
  'Wrong Pronunciation',
  'Bad Prosody',
  'Accent Slip',
];

function metricBadgeClass(value, thresholds, invert = false) {
  if (value === null || value === undefined) {
    return 'border-zinc-700 bg-zinc-800 text-zinc-400';
  }
  const [good, warn] = thresholds;
  const isGood = invert ? value >= good : value <= good;
  const isWarn = invert ? value >= warn : value <= warn;
  if (isGood) return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
  if (isWarn) return 'border-amber-500/30 bg-amber-500/10 text-amber-300';
  return 'border-rose-500/30 bg-rose-500/10 text-rose-300';
}

export default function ResultsTable({ results = [], onUpdateFeedback }) {
  const [query, setQuery] = useState('');
  const [speakerFilter, setSpeakerFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [expandedWarnings, setExpandedWarnings] = useState({});

  const toggleWarnings = (rowId) => {
    setExpandedWarnings((prev) => ({ ...prev, [rowId]: !prev[rowId] }));
  };

  const speakers = useMemo(
    () => Array.from(new Set(results.map((r) => r.speaker))),
    [results]
  );
  const categories = useMemo(
    () => Array.from(new Set(results.map((r) => r.category))),
    [results]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return results.filter((r) => {
      if (speakerFilter !== 'All' && r.speaker !== speakerFilter) return false;
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.original_text.toLowerCase().includes(q) ||
        (r.transcript || '').toLowerCase().includes(q) ||
        r.speaker.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [results, query, speakerFilter, categoryFilter]);

  const toggleTag = (row, tag) => {
    const current = row.failure_tags || [];
    const next = current.includes(tag)
      ? current.filter((t) => t !== tag)
      : [...current, tag];
    onUpdateFeedback(row.id, { failure_tags: next });
  };

  return (
    <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/60">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 px-4 py-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Interactive QA Results{' '}
            <span className="ml-1 font-mono text-zinc-500">({filtered.length}/{results.length})</span>
          </h2>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Inline diff: <span className="text-emerald-400">match</span> ·{' '}
            <span className="text-rose-400 line-through">missing</span> ·{' '}
            <span className="text-rose-300 underline decoration-amber-400 decoration-wavy">substituted</span> ·{' '}
            <span className="text-amber-300">+inserted</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search text or transcript..."
              className="w-48 rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 pl-8 pr-2.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none"
            />
          </div>

          {speakers.length > 1 && (
            <select
              value={speakerFilter}
              onChange={(e) => setSpeakerFilter(e.target.value)}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:outline-none"
            >
              <option value="All">All voices</option>
              {speakers.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}

          {categories.length > 1 && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
            >
              <option value="All">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="flex h-44 items-center justify-center font-mono text-xs text-zinc-500">
            No results to display yet. Configure a run above and click Run Benchmark.
          </div>
        ) : (
          <table className="w-full min-w-[1060px] border-collapse text-left">
            <thead>
              <tr className="border-b border-zinc-800/80 bg-zinc-950/60 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="px-4 py-2.5 w-[135px]">Voice / Category</th>
                <th className="px-4 py-2.5 w-[240px]">Original Prompt</th>
                <th className="px-4 py-2.5 w-[270px]">Saaras v4 Diff Transcript</th>
                <th className="px-4 py-2.5 w-[205px]">Audio & Metrics</th>
                <th className="px-4 py-2.5 w-[210px]">MOS & Failure Tags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {filtered.map((row) => (
                <tr key={row.id} className="align-top transition hover:bg-zinc-800/25">
                  {/* Voice & Category */}
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-medium text-emerald-300 break-all">
                      {row.speaker}
                    </div>
                    <div className="mt-1 inline-block rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-400">
                      {row.category}
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-zinc-600">
                      {row.language_code} · {row.prompt_id}
                    </div>
                  </td>

                  {/* Original Prompt */}
                  <td className="px-4 py-3">
                    <p className="font-mono text-[11.5px] leading-relaxed text-zinc-200">
                      {row.original_text}
                    </p>
                  </td>

                  {/* Transcript + Diff */}
                  <td className="px-4 py-3">
                    {row.error ? (
                      <div className="flex items-start gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 font-mono text-[11px] text-rose-300">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span className="break-words">{row.error}</span>
                      </div>
                    ) : (
                      <DiffText tokens={row.diff_tokens} fallback={row.transcript} />
                    )}
                  </td>

                  {/* Audio + Badges */}
                  <td className="px-4 py-3">
                    {row.audio_url ? (
                      <audio
                        controls
                        preload="none"
                        src={resolveAssetUrl(row.audio_url)}
                        className="bench-audio mb-2"
                      />
                    ) : (
                      <span className="mb-2 block font-mono text-[11px] text-zinc-600">
                        No audio saved
                      </span>
                    )}
                    <div className="flex flex-wrap gap-1">
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-medium ${metricBadgeClass(
                          row.wer,
                          [8, 20]
                        )}`}
                      >
                        WER {row.wer !== null ? `${row.wer}%` : '—'}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-medium ${metricBadgeClass(
                          row.digit_retention,
                          [100, 90],
                          true
                        )}`}
                      >
                        DIG {row.digit_retention !== null ? `${row.digit_retention}%` : '—'}
                      </span>
                      <span className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-300">
                        {row.tts_latency_ms !== null ? `${Math.round(row.tts_latency_ms)}ms` : '—'}
                      </span>
                      {Array.isArray(row.warnings) && row.warnings.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleWarnings(row.id)}
                          title={row.warnings.join(' | ')}
                          className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-amber-300 transition hover:bg-amber-500/25"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {row.warnings.length} warn
                        </button>
                      )}
                    </div>
                    {expandedWarnings[row.id] &&
                      Array.isArray(row.warnings) &&
                      row.warnings.length > 0 && (
                        <div className="mt-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-2 font-mono text-[10.5px] leading-relaxed text-amber-200">
                          {row.warnings.map((w, i) => (
                            <div key={i}>• {w}</div>
                          ))}
                        </div>
                      )}
                  </td>

                  {/* Human MOS Rating + Failure Tag Pills */}
                  <td className="px-4 py-3">
                    <div className="mb-2 flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = (row.mos_rating || 0) >= star;
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() => onUpdateFeedback(row.id, { mos_rating: star })}
                            className="p-0.5 transition hover:scale-110"
                            title={`Rate ${star} / 5 MOS`}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                active
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-zinc-600 hover:text-zinc-400'
                              }`}
                            />
                          </button>
                        );
                      })}
                      <span className="ml-1.5 font-mono text-[10px] text-zinc-500">
                        {row.mos_rating ? `${row.mos_rating}/5` : 'MOS'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {FAILURE_TAGS.map((tag) => {
                        const active = (row.failure_tags || []).includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag(row, tag)}
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition ${
                              active
                                ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                                : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
