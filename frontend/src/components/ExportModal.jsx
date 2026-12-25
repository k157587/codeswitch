import { useEffect, useState } from 'react';
import { Check, Copy, Download, Loader2, Sparkles, X } from 'lucide-react';
import { api } from '../api.js';

export default function ExportModal({ open, run, onClose }) {
  const [markdown, setMarkdown] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && run) {
      setMarkdown(run.latest_report?.markdown || '');
      setError('');
      setCopied(false);
    }
  }, [open, run]);

  if (!open || !run) return null;

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const rep = await api.generateReport(run.id);
      setMarkdown(rep.markdown);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!markdown) return;
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadJson = async () => {
    const data = await api.exportRun(run.id);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `codeswitch-${run.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Export & AI QA Report
            </h2>
            <p className="font-mono text-[11px] text-zinc-500">
              {run.id} ·{' '}
              {(run.tts_model || '').toLowerCase().includes('v4-pro')
                ? 'Latest TTS'
                : (run.tts_model || '').toLowerCase().includes('v4-flash')
                  ? 'Baseline TTS'
                  : 'Sarvam TTS'}{' '}
              · {run.results?.length || 0} rows
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800/80 bg-zinc-900/40 px-5 py-3">
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analyzing Failed Rows...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Generate AI QA Report (Sarvam 105B)
              </>
            )}
          </button>

          <button
            onClick={handleCopy}
            disabled={!markdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-40"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied for Discord
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Markdown
              </>
            )}
          </button>

          <button
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            Download JSON
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-xs text-rose-300">
              {error}
            </div>
          )}

          {markdown ? (
            <pre className="whitespace-pre-wrap rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 font-mono text-xs leading-relaxed text-zinc-200">
              {markdown}
            </pre>
          ) : (
            <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-zinc-800 text-center">
              <Sparkles className="mb-2 h-6 w-6 text-zinc-600" />
              <p className="text-xs text-zinc-400">
                Click <span className="font-semibold text-zinc-200">Generate AI QA Report</span> to let Sarvam 105B analyze failed rows
              </p>
              <p className="mt-1 font-mono text-[11px] text-zinc-600">
                Produces copyable Discord Markdown with root causes & fixes.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
