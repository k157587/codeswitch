import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';

export default function VoiceChart({ results = [] }) {
  const bySpeaker = {};
  for (const r of results) {
    if (r.error || r.wer === null || r.wer === undefined) continue;
    if (!bySpeaker[r.speaker]) {
      bySpeaker[r.speaker] = { speaker: r.speaker, wers: [], lats: [], digits: [] };
    }
    bySpeaker[r.speaker].wers.push(r.wer);
    bySpeaker[r.speaker].lats.push(r.tts_latency_ms || 0);
    bySpeaker[r.speaker].digits.push(r.digit_retention ?? 100);
  }

  const data = Object.values(bySpeaker).map((g) => ({
    speaker: g.speaker,
    avgWer: Number((g.wers.reduce((a, b) => a + b, 0) / g.wers.length).toFixed(2)),
    avgLatency: Math.round(g.lats.reduce((a, b) => a + b, 0) / g.lats.length),
    digitAcc: Number((g.digits.reduce((a, b) => a + b, 0) / g.digits.length).toFixed(1)),
    count: g.wers.length,
  }));

  return (
    <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-3.5 w-3.5 text-emerald-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Voice Comparison — Avg WER vs. Avg Latency
          </h2>
        </div>
        <span className="font-mono text-[11px] text-zinc-500">
          Lower is better on both axes
        </span>
      </div>

      {data.length === 0 ? (
        <div className="flex h-52 items-center justify-center rounded-lg border border-dashed border-zinc-800 font-mono text-xs text-zinc-500">
          Run a benchmark to compare speaker WER and latency side-by-side.
        </div>
      ) : (
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis
                dataKey="speaker"
                tick={{ fill: '#a1a1aa', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: '#3f3f46' }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: '#10b981', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
                unit="%"
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: '#60a5fa', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
                unit="ms"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#18181b',
                  borderColor: '#3f3f46',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontFamily: 'JetBrains Mono',
                }}
                labelStyle={{ color: '#f4f4f5', marginBottom: '4px' }}
              />
              <Legend
                wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', color: '#a1a1aa' }}
              />
              <Bar
                yAxisId="left"
                dataKey="avgWer"
                name="Avg WER (%)"
                fill="#10b981"
                radius={[4, 4, 0, 0]}
                maxBarSize={48}
              />
              <Bar
                yAxisId="right"
                dataKey="avgLatency"
                name="Avg Latency (ms)"
                fill="#3b82f6"
                radius={[4, 4, 0, 0]}
                maxBarSize={48}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
