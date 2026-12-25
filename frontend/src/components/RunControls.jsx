import { useState } from 'react';
import { Loader2, Play, Plus, Sliders, X } from 'lucide-react';

const LANGUAGES = [
  { code: 'auto', label: 'Auto (prompt lang)' },
  { code: 'en-IN', label: 'en-IN · English' },
  { code: 'hi-IN', label: 'hi-IN · Hindi' },
  { code: 'bn-IN', label: 'bn-IN · Bengali' },
  { code: 'ta-IN', label: 'ta-IN · Tamil' },
  { code: 'te-IN', label: 'te-IN · Telugu' },
  { code: 'kn-IN', label: 'kn-IN · Kannada' },
  { code: 'ml-IN', label: 'ml-IN · Malayalam' },
  { code: 'mr-IN', label: 'mr-IN · Marathi' },
  { code: 'gu-IN', label: 'gu-IN · Gujarati' },
  { code: 'pa-IN', label: 'pa-IN · Punjabi' },
  { code: 'od-IN', label: 'od-IN · Odia' },
];

const QUICK_SPEAKERS = [
  'shubh_enhi_ads',
  'simran_en_customer',
  'kavya_hi_conversational',
];

export default function RunControls({
  categories,
  defaultTtsModel,
  isRunning,
  onStartRun,
}) {
  const [category, setCategory] = useState('All');
  const [languageCode, setLanguageCode] = useState('auto');
  const [speakers, setSpeakers] = useState(['shubh_enhi_ads', 'simran_en_customer']);
  const [speakerInput, setSpeakerInput] = useState('');
  const [sttMode, setSttMode] = useState('codemix');
  const [pace, setPace] = useState(1.0);
  const [pitch, setPitch] = useState(0.0);
  const [temperature, setTemperature] = useState(0.6);
  const [loudness, setLoudness] = useState(1.0);
  const [ttsModelOverride, setTtsModelOverride] = useState('');
  const [maxPrompts, setMaxPrompts] = useState('');

  const addSpeaker = (val) => {
    const clean = (val || speakerInput).trim();
    if (!clean) return;
    if (speakers.length >= 3) return;
    if (speakers.includes(clean)) {
      setSpeakerInput('');
      return;
    }
    setSpeakers([...speakers, clean]);
    setSpeakerInput('');
  };

  const removeSpeaker = (sp) => {
    if (speakers.length <= 1) return;
    setSpeakers(speakers.filter((s) => s !== sp));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!speakers.length || isRunning) return;
    onStartRun({
      category,
      language_code: languageCode,
      speakers,
      stt_mode: sttMode,
      pace: Number(pace),
      pitch: Number(pitch),
      loudness: Number(loudness),
      temperature: Number(temperature),
      tts_model: ttsModelOverride.trim() || undefined,
      max_prompts: maxPrompts ? Number(maxPrompts) : undefined,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-zinc-800/90 bg-zinc-900/60 p-4"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sliders className="h-3.5 w-3.5 text-emerald-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Run Controls
          </h2>
        </div>
        <span className="font-mono text-[11px] text-zinc-500">
          Model: <span className="text-zinc-300">{ttsModelOverride || defaultTtsModel || 'bulbul:v4-flash'}</span>
        </span>
      </div>

      {/* Top row: Category, Language, STT Mode, Max Prompts */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
          >
            <option value="All">All Categories (20+)</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            Language Code
          </label>
          <select
            value={languageCode}
            onChange={(e) => setLanguageCode(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 font-mono text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            Saaras v4 STT Mode
          </label>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
            {['codemix', 'verbatim'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSttMode(mode)}
                className={`rounded-md py-1 font-mono text-[11px] font-medium transition ${
                  sttMode === mode
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            TTS Model Override
          </label>
          <input
            type="text"
            value={ttsModelOverride}
            onChange={(e) => setTtsModelOverride(e.target.value)}
            placeholder={defaultTtsModel || 'bulbul:v4-flash'}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            Prompt Cap (optional)
          </label>
          <input
            type="number"
            min="1"
            max="50"
            value={maxPrompts}
            onChange={(e) => setMaxPrompts(e.target.value)}
            placeholder="All in filter"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Middle row: Speaker IDs (1-3 editable chips) */}
      <div className="mt-3 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-zinc-400">
            Speaker IDs <span className="font-mono text-zinc-600">({speakers.length}/3)</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-zinc-600">Presets:</span>
            {QUICK_SPEAKERS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={speakers.includes(preset) || speakers.length >= 3}
                onClick={() => addSpeaker(preset)}
                className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200 disabled:opacity-35"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {speakers.map((sp) => (
            <span
              key={sp}
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs text-emerald-300"
            >
              {sp}
              {speakers.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeSpeaker(sp)}
                  className="text-emerald-400/70 hover:text-emerald-200"
                  aria-label={`Remove ${sp}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
          {speakers.length < 3 && (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={speakerInput}
                onChange={(e) => setSpeakerInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSpeaker();
                  }
                }}
                placeholder="Add Bulbul v4 speaker ID..."
                className="w-52 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => addSpeaker()}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                title="Add speaker"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom row: Prosody Sliders + Run CTA */}
      <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <div className="mb-1 flex justify-between font-mono text-[11px]">
              <span className="text-zinc-400">pace</span>
              <span className="text-emerald-400">{Number(pace).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.05"
              value={pace}
              onChange={(e) => setPace(e.target.value)}
              className="bench-slider w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between font-mono text-[11px]">
              <span className="text-zinc-400">pitch</span>
              <span className="text-emerald-400">{Number(pitch).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="-0.5"
              max="0.5"
              step="0.05"
              value={pitch}
              onChange={(e) => setPitch(e.target.value)}
              className="bench-slider w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between font-mono text-[11px]">
              <span className="text-zinc-400">temperature</span>
              <span className="text-emerald-400">{Number(temperature).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.05"
              max="1.0"
              step="0.05"
              value={temperature}
              onChange={(e) => setTemperature(e.target.value)}
              className="bench-slider w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between font-mono text-[11px]">
              <span className="text-zinc-400">loudness</span>
              <span className="text-emerald-400">{Number(loudness).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.05"
              value={loudness}
              onChange={(e) => setLoudness(e.target.value)}
              className="bench-slider w-full"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isRunning || speakers.length === 0}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-zinc-950 shadow-sm shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isRunning ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Running Bench...
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" />
              Run Benchmark
            </>
          )}
        </button>
      </div>
    </form>
  );
}
