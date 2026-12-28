import { useCallback, useEffect, useState } from 'react';
import {
  Database,
  FileUp,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wand2,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Admin() {
  const { user } = useAuth();
  const [tab, setTab] = useState('import');
  const [sources, setSources] = useState([]);
  const [problems, setProblems] = useState([]);
  const [search, setSearch] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  // Remote import state
  const [remoteSource, setRemoteSource] = useState('apps');
  const [remoteLimit, setRemoteLimit] = useState(25);
  const [remoteOffset, setRemoteOffset] = useState(0);

  // File/text import state
  const [uploadFormat, setUploadFormat] = useState('json');
  const [uploadSourceKey, setUploadSourceKey] = useState('custom_upload');
  const [uploadLicense, setUploadLicense] = useState('MIT License');
  const [uploadAttribution, setUploadAttribution] = useState('Verified Dataset Upload');
  const [uploadTestsAllowed, setUploadTestsAllowed] = useState(true);
  const [uploadContent, setUploadContent] = useState('');

  // Manual problem / editor state
  const [editingId, setEditingId] = useState(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDifficulty, setFormDifficulty] = useState('Easy');
  const [formCategory, setFormCategory] = useState('Algorithms');
  const [formTags, setFormTags] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formTestCases, setFormTestCases] = useState([
    { input: '', expectedOutput: '', isHidden: false },
  ]);

  const isAuthorized = user && (user.role === 'admin' || user.role === 'instructor');

  const loadData = useCallback(async () => {
    if (!isAuthorized) return;
    const [srcRes, probRes] = await Promise.all([
      api.get('/admin/sources'),
      api.get('/admin/problems', { params: { search, limit: 150 } }),
    ]);
    setSources(srcRes.data.sources || []);
    setProblems(probRes.data.problems || []);
  }, [isAuthorized, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!isAuthorized) {
    return (
      <div className="mx-auto mt-14 max-w-xl rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-amber-200">
        <div className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="h-5 w-5" />
          Instructor or Admin Role Required
        </div>
        <p className="mt-2 text-sm text-amber-100/80">
          Your current account role is <strong>{user?.role || 'student'}</strong>. Create an
          account with the <strong>Instructor</strong> role on the registration page to test
          dataset importing, problem authoring, test-case management, and deduplication.
        </p>
      </div>
    );
  }

  const handleRemoteImport = async (e) => {
    e.preventDefault();
    setBusy(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const { data } = await api.post('/admin/import/remote', {
        sourceKey: remoteSource,
        limit: Number(remoteLimit),
        offset: Number(remoteOffset),
      });
      const s = data.summary;
      setStatusMessage(
        `[${remoteSource}] Fetched ${data.fetched}: imported ${s.importedCount}, skipped ${s.skippedDuplicates} duplicates, ${s.invalidCount} invalid.`
      );
      await loadData();
    } catch (err) {
      setErrorMessage(err.response?.data?.error || 'Remote import failed');
    } finally {
      setBusy(false);
    }
  };

  const handleFileUploadSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'csv') setUploadFormat('csv');
    else if (ext === 'jsonl') setUploadFormat('jsonl');
    else setUploadFormat('json');

    const reader = new FileReader();
    reader.onload = () => setUploadContent(String(reader.result || ''));
    reader.readAsText(file);
  };

  const handleFileImport = async (e) => {
    e.preventDefault();
    setBusy(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const { data } = await api.post('/admin/import/file', {
        format: uploadFormat,
        content: uploadContent,
        sourceKey: uploadSourceKey,
        licenseName: uploadLicense,
        attribution: uploadAttribution,
        testCasesRedistributionPermitted: uploadTestsAllowed,
      });
      const s = data.summary;
      setStatusMessage(
        `Imported ${s.importedCount} problems (${s.skippedDuplicates} duplicates skipped, ${s.invalidCount} invalid).`
      );
      await loadData();
    } catch (err) {
      setErrorMessage(err.response?.data?.error || 'Dataset file import failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDeduplicate = async () => {
    setBusy(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const { data } = await api.post('/admin/problems/deduplicate');
      setStatusMessage(`Duplicate scan complete: removed ${data.removedCount} duplicate record(s).`);
      await loadData();
    } catch (err) {
      setErrorMessage(err.response?.data?.error || 'Deduplication failed');
    } finally {
      setBusy(false);
    }
  };

  const startEditProblem = async (id) => {
    const { data } = await api.get(`/admin/problems/${id}`);
    const p = data.problem;
    setEditingId(p._id);
    setFormTitle(p.title);
    setFormDifficulty(p.difficulty);
    setFormCategory(p.category);
    setFormTags((p.tags || []).join(', '));
    setFormDesc(p.descriptionMarkdown);
    setFormTestCases(
      (p.testCases || []).length > 0
        ? p.testCases
        : [{ input: '', expectedOutput: '', isHidden: false }]
    );
    setTab('manage');
  };

  const resetForm = () => {
    setEditingId(null);
    setFormTitle('');
    setFormDifficulty('Easy');
    setFormCategory('Algorithms');
    setFormTags('');
    setFormDesc('');
    setFormTestCases([{ input: '', expectedOutput: '', isHidden: false }]);
  };

  const handleSaveProblem = async (e) => {
    e.preventDefault();
    setBusy(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const payload = {
        title: formTitle,
        difficulty: formDifficulty,
        category: formCategory,
        tags: formTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        descriptionMarkdown: formDesc,
        testCases: formTestCases.filter((tc) => tc.expectedOutput.trim() !== ''),
      };
      if (editingId) {
        await api.put(`/admin/problems/${editingId}`, payload);
        setStatusMessage(`Updated problem "${formTitle}".`);
      } else {
        await api.post('/admin/problems', payload);
        setStatusMessage(`Created original problem "${formTitle}".`);
      }
      resetForm();
      await loadData();
    } catch (err) {
      setErrorMessage(err.response?.data?.error || 'Failed to save problem');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProblem = async (id, title) => {
    setBusy(true);
    try {
      await api.delete(`/admin/problems/${id}`);
      setStatusMessage(`Deleted "${title}".`);
      await loadData();
    } catch (err) {
      setErrorMessage(err.response?.data?.error || 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Coding Problem Admin Studio</h1>
          <p className="text-sm text-slate-400">
            Import licensed datasets, author problems, manage hidden test cases, and deduplicate records.
          </p>
        </div>

        <div className="flex gap-2">
          {['import', 'manage', 'sources'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium capitalize ${
                tab === t
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {t === 'import' ? 'Import Datasets' : t === 'manage' ? 'Manage Problems' : 'Sources & Licenses'}
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
          {errorMessage}
        </div>
      )}

      {tab === 'import' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleRemoteImport}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-lg font-semibold text-white">
              <Database className="h-5 w-5 text-indigo-400" />
              Import from Open Problem Sources
            </div>
            <p className="text-xs text-slate-400">
              Fetches a manageable subset directly from Hugging Face Datasets Server or Codeforces API with full license &amp; attribution metadata.
            </p>

            <div>
              <label className="block text-xs font-medium text-slate-300">Dataset Source</label>
              <select
                value={remoteSource}
                onChange={(e) => setRemoteSource(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="apps">APPS (codeparrot/apps — MIT)</option>
                <option value="taco">TACO (BAAI/TACO — MIT)</option>
                <option value="code_contests">CodeContests (google-deepmind — Apache-2.0)</option>
                <option value="codeforces">Codeforces API (Metadata &amp; Attribution)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300">Subset Limit (1–100)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={remoteLimit}
                  onChange={(e) => setRemoteLimit(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Offset</label>
                <input
                  type="number"
                  min={0}
                  value={remoteOffset}
                  onChange={(e) => setRemoteOffset(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" />
              {busy ? 'Importing...' : 'Import Remote Subset'}
            </button>
          </form>

          <form
            onSubmit={handleFileImport}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-lg font-semibold text-white">
              <FileUp className="h-5 w-5 text-emerald-400" />
              Upload JSON / JSONL / CSV Dataset
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300">Choose File</label>
                <input
                  type="file"
                  accept=".json,.jsonl,.csv"
                  onChange={handleFileUploadSelect}
                  className="mt-1 w-full text-xs text-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Format</label>
                <select
                  value={uploadFormat}
                  onChange={(e) => setUploadFormat(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="json">JSON</option>
                  <option value="jsonl">JSONL</option>
                  <option value="csv">CSV</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300">License Name</label>
                <input
                  type="text"
                  value={uploadLicense}
                  onChange={(e) => setUploadLicense(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Attribution</label>
                <input
                  type="text"
                  value={uploadAttribution}
                  onChange={(e) => setUploadAttribution(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={uploadTestsAllowed}
                onChange={(e) => setUploadTestsAllowed(e.target.checked)}
              />
              Test cases are permitted for redistribution under this license
            </label>

            <textarea
              rows={5}
              value={uploadContent}
              onChange={(e) => setUploadContent(e.target.value)}
              placeholder='Paste JSON/JSONL/CSV rows here...'
              className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200"
            />

            <button
              type="submit"
              disabled={busy || !uploadContent.trim()}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {busy ? 'Importing...' : 'Import Dataset Payload'}
            </button>
          </form>
        </div>
      )}

      {tab === 'manage' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter problems..."
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
              />
              <button
                onClick={handleDeduplicate}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Remove Duplicates
              </button>
            </div>

            <div className="max-h-[580px] space-y-2 overflow-y-auto pr-1">
              {problems.map((p) => (
                <div
                  key={p._id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{p.title}</div>
                    <div className="mt-1 text-xs text-slate-400">
                      {p.difficulty} · {p.category} · {p.source?.key || 'manual'} ·{' '}
                      {p.visibleTestCount} visible / {p.hiddenTestCount} hidden tests
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => startEditProblem(p._id)}
                      className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteProblem(p._id, p.title)}
                      className="rounded-lg border border-rose-500/30 p-1.5 text-rose-300 hover:bg-rose-500/10"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSaveProblem}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3 lg:col-span-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {editingId ? 'Edit Problem & Test Cases' : 'Add Original Problem'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-indigo-400 hover:text-indigo-300"
                >
                  + New Problem
                </button>
              )}
            </div>

            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Problem Title"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />

            <div className="grid grid-cols-3 gap-2">
              <select
                value={formDifficulty}
                onChange={(e) => setFormDifficulty(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
              <input
                type="text"
                required
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                placeholder="Category"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
              <input
                type="text"
                value={formTags}
                onChange={(e) => setFormTags(e.target.value)}
                placeholder="Tags (comma-sep)"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>

            <textarea
              required
              rows={5}
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              placeholder="Problem description (Markdown)..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-white"
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-slate-400">Test Cases</span>
                <button
                  type="button"
                  onClick={() =>
                    setFormTestCases((prev) => [
                      ...prev,
                      { input: '', expectedOutput: '', isHidden: true },
                    ])
                  }
                  className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Test Case
                </button>
              </div>

              <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                {formTestCases.map((tc, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={tc.input}
                        onChange={(e) =>
                          setFormTestCases((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, input: e.target.value } : item))
                          )
                        }
                        placeholder="stdin"
                        className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white"
                      />
                      <input
                        type="text"
                        value={tc.expectedOutput}
                        onChange={(e) =>
                          setFormTestCases((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, expectedOutput: e.target.value } : item
                            )
                          )
                        }
                        placeholder="expected stdout"
                        className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={Boolean(tc.isHidden)}
                          onChange={(e) =>
                            setFormTestCases((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, isHidden: e.target.checked } : item
                              )
                            )
                          }
                        />
                        Hidden judge test case
                      </label>
                      {formTestCases.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFormTestCases((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-400 hover:text-rose-300"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {editingId ? 'Save Changes' : 'Create Problem'}
            </button>
          </form>
        </div>
      )}

      {tab === 'sources' && (
        <div className="grid gap-4 md:grid-cols-2">
          {sources.map((src) => (
            <div key={src.key} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-white">{src.name}</h3>
                <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                  {src.problemCount || 0} problems
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">{src.notes}</p>
              <div className="mt-3 space-y-1 text-xs text-slate-300">
                <div>
                  <strong>License:</strong> {src.licenseName}
                </div>
                <div>
                  <strong>Attribution:</strong> {src.attributionText}
                </div>
                <div>
                  <strong>Test-Case Redistribution:</strong>{' '}
                  {src.testCasesRedistributionPermitted ? 'Permitted' : 'Metadata-Only (Not Redistributed)'}
                </div>
                {src.homepageUrl && (
                  <div>
                    <a
                      href={src.homepageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-indigo-400 hover:text-indigo-300"
                    >
                      {src.homepageUrl}
                    </a>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
