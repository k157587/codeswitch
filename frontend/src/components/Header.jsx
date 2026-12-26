import { Activity, Database, FileText, Sparkles, Terminal, Trash2, X } from 'lucide-react';

export default function Header({
  health,
  activeTtsModel,
  runs,
  activeRunId,
  onSelectRun,
  onClearView,
  onDeleteRun,
  onOpenSuite,
  onOpenExport,
}) {
  const apiReady = health?.api_key_configured;
  const rawModel = (activeTtsModel || health?.tts_model || '').toLowerCase();
  const badgeModel = rawModel.includes('v4-pro')
    ? 'Latest TTS'
    : rawModel.includes('v4-flash')
      ? 'Baseline TTS'
      : 'Sarvam TTS';

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Terminal className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
                CodeSwitch Bench
              </h1>
              <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-400">
                {badgeModel}
              </span>
            </div>
            <p className="font-mono text-[11px] text-zinc-500">
              Round-trip QA · {health?.stt_model || 'saaras:v4'} · {health?.llm_model || 'sarvam-105b'}
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] ${
              apiReady
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
            title={
              apiReady
                ? 'SARVAM_API_KEY detected in backend environment'
                : 'Set SARVAM_API_KEY in .env to run live benchmarks'
            }
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                apiReady ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {apiReady ? 'API Ready' : 'API Key Missing'}
          </span>

          {runs.length > 0 && (
            <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5">
              <Activity className="h-3.5 w-3.5 text-zinc-500" />
              <select
                value={activeRunId || ''}
                onChange={(e) => onSelectRun(e.target.value)}
                className="bg-transparent font-mono text-xs text-zinc-200 focus:outline-none"
              >
                <option value="" className="bg-zinc-900 text-zinc-400">
                  Select a run ({runs.length})...
                </option>
                {runs.map((r) => (
                  <option key={r.id} value={r.id} className="bg-zinc-900 text-zinc-200">
                    {r.id} · {r.category} ({r.prompt_count})
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeRunId && (
            <>
              <button
                onClick={onClearView}
                title="Clear current results from view (keeps saved run)"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5 text-zinc-400" />
                Clear View
              </button>

              <button
                onClick={onDeleteRun}
                title="Permanently delete this run and its audio files"
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:border-rose-500/50 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Run
              </button>
            </>
          )}

          <button
            onClick={onOpenSuite}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
          >
            <Database className="h-3.5 w-3.5 text-zinc-400" />
            Test Suite
          </button>

          <button
            onClick={onOpenExport}
            disabled={!activeRunId}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI QA Report
            <FileText className="h-3 w-3 opacity-70" />
          </button>
        </div>
      </div>
    </header>
  );
}
