import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { api } from './api.js';
import Header from './components/Header.jsx';
import KpiStrip from './components/KpiStrip.jsx';
import RunControls from './components/RunControls.jsx';
import VoiceChart from './components/VoiceChart.jsx';
import ResultsTable from './components/ResultsTable.jsx';
import TestSuiteDrawer from './components/TestSuiteDrawer.jsx';
import ExportModal from './components/ExportModal.jsx';

export default function App() {
  const [health, setHealth] = useState(null);
  const [ttsModel, setTtsModel] = useState('bulbul:v4-pro');
  const [prompts, setPrompts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [runs, setRuns] = useState([]);
  const [activeRun, setActiveRun] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [bannerError, setBannerError] = useState('');
  const [suiteOpen, setSuiteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const loadSuite = useCallback(async () => {
    const data = await api.getTestSuite();
    setPrompts(data.prompts || []);
    setCategories(data.categories || []);
  }, []);

  const loadRuns = useCallback(async (selectId) => {
    const data = await api.listRuns();
    const list = data.runs || [];
    setRuns(list);
    if (selectId) {
      const full = await api.getRun(selectId);
      setActiveRun(full);
    } else {
      setActiveRun(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [h] = await Promise.all([api.getHealth(), loadSuite(), loadRuns()]);
        setHealth(h);
        if (h?.tts_model) {
          setTtsModel(h.tts_model);
        }
      } catch (err) {
        setBannerError(`Backend connection error: ${err.message}. Is FastAPI running on port 8000?`);
      }
    })();
  }, [loadSuite, loadRuns]);

  const handleSelectRun = async (runId) => {
    if (!runId) {
      setActiveRun(null);
      return;
    }
    try {
      const full = await api.getRun(runId);
      setActiveRun(full);
    } catch (err) {
      setBannerError(err.message);
    }
  };

  const handleClearView = () => {
    setActiveRun(null);
    setBannerError('');
  };

  const handleDeleteRun = async () => {
    if (!activeRun?.id) return;
    const confirmed = window.confirm(
      `Permanently delete run ${activeRun.id} and its generated audio files?`
    );
    if (!confirmed) return;
    setBannerError('');
    try {
      await api.deleteRun(activeRun.id);
      const listData = await api.listRuns();
      setRuns(listData.runs || []);
      setActiveRun(null);
    } catch (err) {
      setBannerError(err.message);
    }
  };

  const handleStartRun = async (payload) => {
    setBannerError('');
    setIsRunning(true);
    try {
      const run = await api.createRun(payload);
      setActiveRun(run);
      const listData = await api.listRuns();
      setRuns(listData.runs || []);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setIsRunning(false);
    }
  };

  const handleUpdateFeedback = async (resultId, patch) => {
    try {
      const updated = await api.updateResult(resultId, patch);
      setActiveRun((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          results: prev.results.map((r) => (r.id === resultId ? updated : r)),
        };
      });
    } catch (err) {
      setBannerError(err.message);
    }
  };

  const handleGeneratePrompts = async (payload) => {
    await api.generatePrompts(payload);
    await loadSuite();
  };

  const handleAddPrompt = async (payload) => {
    await api.addPrompt(payload);
    await loadSuite();
  };

  const handleDeletePrompt = async (id) => {
    await api.deletePrompt(id);
    await loadSuite();
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Header
        health={health}
        activeTtsModel={ttsModel}
        runs={runs}
        activeRunId={activeRun?.id}
        onSelectRun={handleSelectRun}
        onClearView={handleClearView}
        onDeleteRun={handleDeleteRun}
        onOpenSuite={() => setSuiteOpen(true)}
        onOpenExport={() => setExportOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {bannerError && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span className="font-mono leading-relaxed">{bannerError}</span>
            </div>
            <button
              onClick={() => setBannerError('')}
              className="text-rose-400 hover:text-rose-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <KpiStrip run={activeRun} />

        <RunControls
          categories={categories}
          ttsModel={ttsModel}
          onTtsModelChange={setTtsModel}
          isRunning={isRunning}
          onStartRun={handleStartRun}
        />

        <VoiceChart results={activeRun?.results || []} />

        <ResultsTable
          results={activeRun?.results || []}
          onUpdateFeedback={handleUpdateFeedback}
        />
      </main>

      <TestSuiteDrawer
        open={suiteOpen}
        prompts={prompts}
        categories={categories}
        onClose={() => setSuiteOpen(false)}
        onGenerate={handleGeneratePrompts}
        onAddPrompt={handleAddPrompt}
        onDeletePrompt={handleDeletePrompt}
      />

      <ExportModal
        open={exportOpen}
        run={activeRun}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}
