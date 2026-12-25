import { CheckCircle2, Clock, Hash, Layers } from 'lucide-react';

export default function KpiStrip({ run }) {
  const results = run?.results || [];
  const validResults = results.filter((r) => !r.error && r.wer !== null);

  const avgWer =
    run?.avg_wer !== undefined && run !== null
      ? Number(run.avg_wer).toFixed(2)
      : validResults.length
      ? (validResults.reduce((a, b) => a + b.wer, 0) / validResults.length).toFixed(2)
      : '—';

  const avgLatency =
    run?.avg_latency_ms !== undefined && run !== null
      ? Math.round(run.avg_latency_ms)
      : validResults.length
      ? Math.round(
          validResults.reduce((a, b) => a + (b.tts_latency_ms || 0), 0) / validResults.length
        )
      : '—';

  const avgDigit =
    run?.avg_digit_retention !== undefined && run !== null
      ? Number(run.avg_digit_retention).toFixed(1)
      : validResults.length
      ? (
          validResults.reduce((a, b) => a + (b.digit_retention ?? 100), 0) /
          validResults.length
        ).toFixed(1)
      : '—';

  const testsRun = run ? results.length : 0;
  const errorCount = results.filter((r) => r.error).length;

  const werNum = Number(avgWer);
  const werColor = Number.isNaN(werNum)
    ? 'text-zinc-400'
    : werNum <= 8
    ? 'text-emerald-400'
    : werNum <= 20
    ? 'text-amber-400'
    : 'text-rose-400';

  const digitNum = Number(avgDigit);
  const digitColor = Number.isNaN(digitNum)
    ? 'text-zinc-400'
    : digitNum >= 98
    ? 'text-emerald-400'
    : digitNum >= 90
    ? 'text-amber-400'
    : 'text-rose-400';

  const cards = [
    {
      label: 'Avg WER',
      value: avgWer === '—' ? '—' : `${avgWer}%`,
      sub: run ? `Avg CER ${Number(run.avg_cer || 0).toFixed(2)}%` : 'Word error rate',
      icon: CheckCircle2,
      valueClass: werColor,
    },
    {
      label: 'Avg Latency',
      value: avgLatency === '—' ? '—' : `${avgLatency} ms`,
      sub: 'TTS wall-clock time',
      icon: Clock,
      valueClass: 'text-zinc-100',
    },
    {
      label: 'Digit Accuracy',
      value: avgDigit === '—' ? '—' : `${avgDigit}%`,
      sub: 'Exact digit retention',
      icon: Hash,
      valueClass: digitColor,
    },
    {
      label: 'Tests Run',
      value: testsRun,
      sub: errorCount > 0 ? `${errorCount} failed API calls` : run ? `${run.speakers.length} voice(s) · ${run.stt_mode}` : 'Select config & run',
      icon: Layers,
      valueClass: 'text-zinc-100',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.label}
            className="rounded-xl border border-zinc-800/90 bg-zinc-900/60 p-4 transition hover:border-zinc-700"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                {c.label}
              </span>
              <Icon className="h-3.5 w-3.5 text-zinc-500" />
            </div>
            <div className={`mt-2 font-mono text-2xl font-semibold tracking-tight ${c.valueClass}`}>
              {c.value}
            </div>
            <div className="mt-1 font-mono text-[11px] text-zinc-500">{c.sub}</div>
          </div>
        );
      })}
    </div>
  );
}
