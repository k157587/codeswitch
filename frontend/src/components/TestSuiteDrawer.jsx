import { useState } from 'react';
import { Loader2, Plus, Sparkles, Trash2, X } from 'lucide-react';

const PRO_TAGS = [
  '<happy>',
  '<sad>',
  '<whisper>',
  '<LUST>',
  '[LAUGH]',
  '[CRY]',
  '[SIGH]',
  '[COUGH]',
];
const DEFAULT_CATEGORIES = [
  'OTP & Banking',
  'UPI & Acronyms',
  'Hinglish Code-Switch',
  'Medical Prescriptions',
  'Numbers & Dates',
];
const CUSTOM_OPTION = '__custom__';
const MAX_PROMPT_CHARS = 500;

export default function TestSuiteDrawer({
  open,
  prompts,
  categories,
  onClose,
  onGenerate,
  onAddPrompt,
  onDeletePrompt,
}) {
  const categoryOptions = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...(categories || [])])
  );

  const [genCategory, setGenCategory] = useState('OTP & Banking');
  const [genCustomCat, setGenCustomCat] = useState('');
  const [genLang, setGenLang] = useState('hi-IN');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const [newText, setNewText] = useState('');
  const [newCat, setNewCat] = useState('Hinglish Code-Switch');
  const [newCustomCat, setNewCustomCat] = useState('');
  const [newLang, setNewLang] = useState('hi-IN');

  if (!open) return null;

  const resolvedGenCategory =
    genCategory === CUSTOM_OPTION ? genCustomCat.trim() : genCategory;
  const resolvedNewCategory =
    newCat === CUSTOM_OPTION ? newCustomCat.trim() : newCat;

  const insertTag = (tag) => {
    setNewText((prev) => {
      if (!prev) return `${tag} `;
      const sep = prev.endsWith(' ') ? '' : ' ';
      return `${prev}${sep}${tag} `;
    });
  };

  const overLimit = newText.length > MAX_PROMPT_CHARS;

  const handleGenerate = async () => {
    if (!resolvedGenCategory) return;
    setError('');
    setGenerating(true);
    try {
      await onGenerate({
        category: resolvedGenCategory,
        language_code: genLang,
        count: 5,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newText.trim() || !resolvedNewCategory) return;
    setError('');
    try {
      await onAddPrompt({
        category: resolvedNewCategory,
        language_code: newLang,
        text: newText.trim(),
        notes: 'Custom prompt',
      });
      setNewText('');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Test Suite Manager
            </h2>
            <p className="font-mono text-[11px] text-zinc-500">
              {prompts.length} prompts across {categories.length} categories
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-xs text-rose-300">
              {error}
            </div>
          )}

          {/* Sarvam 105B Adversarial Generator */}
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Generate 5 Adversarial Cases (Sarvam 105B)
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={genCategory}
                onChange={(e) => setGenCategory(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none sm:col-span-2"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>+ Custom category...</option>
              </select>
              <select
                value={genLang}
                onChange={(e) => setGenLang(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:outline-none"
              >
                <option value="en-IN">en-IN</option>
                <option value="hi-IN">hi-IN</option>
                <option value="bn-IN">bn-IN</option>
                <option value="ta-IN">ta-IN</option>
                <option value="te-IN">te-IN</option>
                <option value="kn-IN">kn-IN</option>
                <option value="mr-IN">mr-IN</option>
              </select>
            </div>
            {genCategory === CUSTOM_OPTION && (
              <input
                type="text"
                value={genCustomCat}
                onChange={(e) => setGenCustomCat(e.target.value)}
                placeholder="Enter custom category name..."
                className="mt-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            )}
            <button
              onClick={handleGenerate}
              disabled={generating || !resolvedGenCategory}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {generating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating with Sarvam 105B...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate & Append 5 Prompts
                </>
              )}
            </button>
          </div>

          {/* Add Custom Prompt */}
          <form onSubmit={handleAdd} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-zinc-300">Add Custom Prompt</div>
              <span
                className={`font-mono text-[11px] font-medium ${
                  overLimit
                    ? 'text-rose-400'
                    : newText.length >= 450
                    ? 'text-amber-400'
                    : 'text-zinc-500'
                }`}
              >
                {newText.length} / {MAX_PROMPT_CHARS} chars
              </span>
            </div>

            {/* Tag Injector Toolbar */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-1.5">
              <span className="px-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Tags:
              </span>
              {PRO_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => insertTag(tag)}
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10.5px] transition ${
                    tag.startsWith('<')
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                  }`}
                  title={`Insert ${tag} into prompt`}
                >
                  {tag}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Enter tricky prompt with emotion/sound tags, OTPs, UPI IDs, Hinglish, Rx dosages..."
              className={`w-full rounded-lg border bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none ${
                overLimit
                  ? 'border-rose-500/60 focus:border-rose-500'
                  : 'border-zinc-800 focus:border-emerald-500/60'
              }`}
            />
            <div className="flex gap-2">
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>+ Custom category...</option>
              </select>
              <select
                value={newLang}
                onChange={(e) => setNewLang(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1.5 font-mono text-xs text-zinc-200"
              >
                <option value="en-IN">en-IN</option>
                <option value="hi-IN">hi-IN</option>
                <option value="bn-IN">bn-IN</option>
                <option value="ta-IN">ta-IN</option>
              </select>
              <button
                type="submit"
                disabled={overLimit || !newText.trim() || !resolvedNewCategory}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            {newCat === CUSTOM_OPTION && (
              <input
                type="text"
                value={newCustomCat}
                onChange={(e) => setNewCustomCat(e.target.value)}
                placeholder="Enter custom category name..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            )}
          </form>

          {/* Existing Prompts */}
          <div className="space-y-2">
            {prompts.map((p) => (
              <div
                key={p.id}
                className="group rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-3 hover:border-zinc-700"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-400">
                      {p.category}
                    </span>
                    <span className="font-mono text-[10px] text-emerald-400/90">
                      {p.language_code}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-600">{p.id}</span>
                  </div>
                  <button
                    onClick={() => onDeletePrompt(p.id)}
                    className="opacity-50 transition hover:text-rose-400 group-hover:opacity-100"
                    title="Delete prompt"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="font-mono text-xs leading-relaxed text-zinc-200">{p.text}</p>
                {p.notes && (
                  <p className="mt-1 text-[11px] text-zinc-500">{p.notes}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
