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
  'shubh_enhi_banking',
  'simran_enhi_banking_expressive',
  'aparna_en_companion',
  'ishita_hi_banking',
  'dev_en_conversational',
  'ashok_hi_news',
  'roopa_hi_recovery',
];

const SAMPLE_RATES = [8000, 16000, 22050, 24000, 32000, 44100, 48000];

export default function RunControls({
  categories,
  ttsModel,
  onTtsModelChange,
  isRunning,
  onStartRun,
}) {
  const [category, setCategory] = useState('All');
  const [languageCode, setLanguageCode] = useState('auto');
  const [speakers, setSpeakers] = useState([
    'shubh_enhi_banking',
    'simran_enhi_banking_expressive',
  ]);
  const [speakerInput, setSpeakerInput] = useState('');
  const [sttMode, setSttMode] = useState('codemix');
  const [pace, setPace] = useState(1.0);
  const [pitch, setPitch] = useState(0.0);
  const [temperature, setTemperature] = useState(0.6);
  const [loudness, setLoudness] = useState(1.0);
  const [sampleRate, setSampleRate] = useState(22050);
  const [dictId, setDictId] = useState('');
  const [maxPrompts, setMaxPrompts] = useState('');

  const [overrideInput, setOverrideInput] = useState('');
  const activeModel = (overrideInput || ttsModel || '').trim();
  const isPro = activeModel ? activeModel.toLowerCase().includes('v4-pro') : true;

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
      temperature: isPro ? undefined : Number(temperature),
      speech_sample_rate: Number(sampleRate),
      dict_id: dictId.trim() || undefined,
      tts_model: activeModel,
      max_prompts: maxPrompts ? Number(maxPrompts) : undefined,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-zinc-800/90 bg-zinc-900/60 p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sliders className="h-3.5 w-3.5 text-emerald-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Run Controls
          </h2>
        </div>

        {/* Quick A/B toggle between Sarvam's latest TTS model and baseline */}
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            A/B Model
          </span>
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
            {[
              { id: 'bulbul:v4-pro', label: 'Latest TTS' },
              { id: 'bulbul:v4-flash', label: 'Baseline TTS' },
            ].map(({ id, label }) => {
              const selected = isPro ? id === 'bulbul:v4-pro' : id === 'bulbul:v4-flash';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setOverrideInput('');
                    onTtsModelChange(id);
                  }}
                  className={`rounded-md px-2 py-1 font-mono text-[10.5px] font-medium transition ${
                    selected
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top row: Category, Language, STT Mode, TTS Model Override, Prompt Cap */}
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
            value={overrideInput}
            onChange={(e) => setOverrideInput(e.target.value)}
            placeholder="Optional model override"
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

      {/* Audio Codec / Sample Rate / Dict ID row */}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            Speech Sample Rate (Hz)
          </label>
          <select
            value={sampleRate}
            onChange={(e) => setSampleRate(Number(e.target.value))}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
          >
            {SAMPLE_RATES.map((sr) => (
              <option key={sr} value={sr}>
                {sr} Hz{sr === 22050 ? ' (default)' : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            Pronunciation Dict ID (optional)
          </label>
          <input
            type="text"
            value={dictId}
            onChange={(e) => setDictId(e.target.value)}
            placeholder="e.g. p_5cb7faa6"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>
        <div className="flex items-end">
          <div className="w-full rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-1.5 font-mono text-[11px] text-zinc-500">
            Codec: <span className="text-zinc-300">wav</span> · Limit:{' '}
            <span className={isPro ? 'text-amber-300' : 'text-zinc-300'}>
              {isPro ? '500 chars (incl. tags)' : 'standard'}
            </span>
          </div>
        </div>
      </div>

      {/* Middle row: Speaker IDs (1-3 editable chips) */}
      <div className="mt-3 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-zinc-400">
            Speaker IDs <span className="font-mono text-zinc-600">({speakers.length}/3)</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-zinc-600">Voice Presets:</span>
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
                placeholder="Add speaker ID..."
                className="w-56 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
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
          <div
            className={isPro ? 'opacity-45' : ''}
            title={isPro ? "Controlled via tags in Sarvam's latest TTS model" : undefined}
          >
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
              disabled={isPro}
              onChange={(e) => setPace(e.target.value)}
              className="bench-slider w-full disabled:cursor-not-allowed"
            />
          </div>

          <div
            className={isPro ? 'opacity-45' : ''}
            title={isPro ? "Controlled via tags in Sarvam's latest TTS model" : undefined}
          >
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
              disabled={isPro}
              onChange={(e) => setPitch(e.target.value)}
              className="bench-slider w-full disabled:cursor-not-allowed"
            />
          </div>

          <div
            className={isPro ? 'opacity-45' : ''}
            title={
              isPro
                ? "Ignored by Sarvam's latest TTS model — use tags instead"
                : 'Controls expressiveness / randomness for baseline TTS'
            }
          >
            <div className="mb-1 flex justify-between font-mono text-[11px]">
              <span className="text-zinc-400">
                temperature{isPro ? ' (n/a)' : ''}
              </span>
              <span className="text-emerald-400">
                {isPro ? 'tags' : Number(temperature).toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="0.05"
              max="1.0"
              step="0.05"
              value={temperature}
              disabled={isPro}
              onChange={(e) => setTemperature(e.target.value)}
              className="bench-slider w-full disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between font-mono text-[11px]">
              <span className="text-zinc-400">loudness</span>
              <span className="text-emerald-400">{Number(loudness).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="2.5"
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
