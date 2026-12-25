export default function DiffText({ tokens = [], fallback = '' }) {
  if (!tokens || tokens.length === 0) {
    return <span className="font-mono text-xs text-zinc-400">{fallback || '—'}</span>;
  }

  return (
    <div className="flex flex-wrap gap-x-1 gap-y-1 font-mono text-[11.5px] leading-relaxed">
      {tokens.map((t, idx) => {
        if (t.status === 'match') {
          return (
            <span
              key={idx}
              className="rounded bg-emerald-500/10 px-1 py-0.5 text-emerald-300/95"
            >
              {t.token}
            </span>
          );
        }
        if (t.status === 'missing') {
          return (
            <span
              key={idx}
              title={`Missing from transcript (expected: "${t.expected}")`}
              className="rounded border border-rose-500/30 bg-rose-500/15 px-1 py-0.5 text-rose-300 line-through decoration-rose-400"
            >
              {t.token}
            </span>
          );
        }
        if (t.status === 'substituted') {
          return (
            <span
              key={idx}
              title={`Substituted (expected: "${t.expected}")`}
              className="rounded border border-rose-500/40 bg-rose-500/20 px-1 py-0.5 text-rose-200 underline decoration-amber-400 decoration-wavy underline-offset-2"
            >
              {t.token}
            </span>
          );
        }
        // inserted
        return (
          <span
            key={idx}
            title="Extra token inserted in STT transcript"
            className="rounded border border-amber-500/30 bg-amber-500/15 px-1 py-0.5 text-amber-200"
          >
            +{t.token}
          </span>
        );
      })}
    </div>
  );
}
