import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Play,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const DEFAULT_SNIPPETS = {
  python: '# Write your Python 3 solution here\nimport sys\n',
  java: 'import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n    }\n}\n',
  c: '#include <stdio.h>\nint main(void) {\n    return 0;\n}\n',
  cpp: '#include <iostream>\nusing namespace std;\nint main() {\n    return 0;\n}\n',
};

const DIFFICULTY_BADGE = {
  Easy: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Hard: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

const STATUS_BADGE = {
  Accepted: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  'Wrong Answer': 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  'Compilation Error': 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  'Runtime Error': 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  'Time Limit Exceeded': 'bg-purple-500/20 text-purple-300 border-purple-500/40',
};

export default function Practice() {
  const { refreshUser } = useAuth();
  const [problems, setProblems] = useState([]);
  const [totalProblems, setTotalProblems] = useState(0);
  const [facets, setFacets] = useState({ tags: [], sources: [], categories: [] });

  const [search, setSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [tagFilter, setTagFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [selectedSlug, setSelectedSlug] = useState('');
  const [problem, setProblem] = useState(null);
  const [activeTab, setActiveTab] = useState('description');
  const [submissions, setSubmissions] = useState([]);

  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState(DEFAULT_SNIPPETS.python);
  const [customInput, setCustomInput] = useState('');
  const [useCustomInput, setUseCustomInput] = useState(false);
  const [output, setOutput] = useState(null);
  const [running, setRunning] = useState(false);

  const [aiMode, setAiMode] = useState('hint');
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiProvider, setAiProvider] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const fetchProblems = useCallback(async () => {
    const params = { limit: 100 };
    if (search.trim()) params.search = search.trim();
    if (difficultyFilter !== 'All') params.difficulty = difficultyFilter;
    if (tagFilter !== 'All') params.tag = tagFilter;
    if (sourceFilter !== 'All') params.source = sourceFilter;

    const { data } = await api.get('/problems', { params });
    let list = data.problems || [];
    if (statusFilter !== 'All') {
      list = list.filter((p) => (p.userStatus || 'unattempted') === statusFilter);
    }
    setProblems(list);
    setTotalProblems(data.total || list.length);
    if (data.facets) setFacets(data.facets);
    if (!selectedSlug && list.length > 0) {
      setSelectedSlug(list[0].slug);
    }
  }, [search, difficultyFilter, tagFilter, sourceFilter, statusFilter, selectedSlug]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProblems();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchProblems]);

  const loadProblemDetail = useCallback(
    async (slug) => {
      if (!slug) return;
      const { data } = await api.get(`/problems/${slug}`);
      setProblem(data.problem);
      const starter = data.problem?.starterCode?.[language] || DEFAULT_SNIPPETS[language] || '';
      setCode(starter);
      setOutput(null);
      setAiReply('');
      setAiError('');
      if (data.problem?._id) {
        const subRes = await api.get('/submissions/me', {
          params: { problemId: data.problem._id },
        });
        setSubmissions(subRes.data.submissions || []);
      }
    },
    [language]
  );

  useEffect(() => {
    loadProblemDetail(selectedSlug);
  }, [selectedSlug]);

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    setCode(problem?.starterCode?.[newLang] || DEFAULT_SNIPPETS[newLang] || '');
  };

  const handleRun = async () => {
    setRunning(true);
    setOutput(null);
    try {
      const payload = {
        problemId: problem?._id,
        language,
        sourceCode: code,
      };
      if (useCustomInput) {
        payload.customInput = customInput;
      }
      const { data } = await api.post('/submissions/run', payload);
      setOutput({ type: 'run', ...data.result });
    } catch (err) {
      setOutput({
        type: 'error',
        status: 'Request Error',
        stderr: err.response?.data?.error || 'Code execution request failed.',
      });
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (!problem) return;
    setRunning(true);
    setOutput(null);
    try {
      const { data } = await api.post('/submissions/submit', {
        problemId: problem._id,
        language,
        sourceCode: code,
      });
      setOutput({
        type: 'submit',
        ...data.submission,
        failedOnHidden: data.failedOnHidden,
      });
      await Promise.all([refreshUser(), fetchProblems()]);
      const subRes = await api.get('/submissions/me', { params: { problemId: problem._id } });
      setSubmissions(subRes.data.submissions || []);
    } catch (err) {
      setOutput({
        type: 'error',
        status: 'Request Error',
        stderr: err.response?.data?.error || 'Submission failed.',
      });
    } finally {
      setRunning(false);
    }
  };

  const handleAskAI = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const { data } = await api.post('/ai/assist', {
        mode: aiMode,
        problemId: problem?._id,
        language,
        sourceCode: code,
        errorOutput: output?.stderr || '',
        question: aiQuestion,
      });
      setAiReply(data.reply);
      setAiProvider(data.provider || '');
    } catch (err) {
      setAiError(err.response?.data?.error || 'AI assistant request failed');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5">
      {/* Top Filter Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search problems by title, topic, or tag..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-9 pr-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
        >
          <option value="All">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>

        <select
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          className="max-w-[170px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
        >
          <option value="All">All Topics</option>
          {facets.tags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
        >
          <option value="All">All Sources</option>
          {facets.sources.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
        >
          <option value="All">All Statuses</option>
          <option value="solved">Solved</option>
          <option value="attempted">Attempted</option>
          <option value="unattempted">Unattempted</option>
        </select>

        <span className="ml-auto text-xs text-slate-400">
          {problems.length} / {totalProblems} problems
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Sidebar: Problem List */}
        <aside className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3 lg:col-span-3">
          <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Problem Set
          </h2>
          <div className="max-h-[680px] space-y-1.5 overflow-y-auto pr-1">
            {problems.length === 0 ? (
              <p className="p-3 text-xs text-slate-500">No problems match your filters.</p>
            ) : (
              problems.map((p) => {
                const active = p.slug === selectedSlug;
                return (
                  <button
                    key={p._id}
                    onClick={() => setSelectedSlug(p.slug)}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-indigo-500/60 bg-indigo-500/15'
                        : 'border-slate-800/80 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-1 text-sm font-medium text-white">{p.title}</span>
                      {p.userStatus === 'solved' && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" title="Solved" />
                      )}
                      {p.userStatus === 'attempted' && (
                        <Clock className="h-4 w-4 shrink-0 text-amber-400" title="Attempted" />
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                          DIFFICULTY_BADGE[p.difficulty] || DIFFICULTY_BADGE.Medium
                        }`}
                      >
                        {p.difficulty}
                      </span>
                      {p.source?.key && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                          {p.source.key}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Middle Column: Problem Details / Submissions */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-4">
          <div className="mb-4 flex items-center gap-2 border-b border-slate-800 pb-3">
            <button
              onClick={() => setActiveTab('description')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeTab === 'description'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              Description
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeTab === 'history'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Submissions ({submissions.length})
            </button>
          </div>

          {activeTab === 'history' ? (
            <div className="max-h-[620px] space-y-2.5 overflow-y-auto pr-1">
              {submissions.length === 0 ? (
                <p className="text-sm text-slate-400">No submissions for this problem yet.</p>
              ) : (
                submissions.map((sub) => (
                  <div
                    key={sub._id}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`rounded border px-2 py-0.5 font-semibold ${
                          STATUS_BADGE[sub.status] || 'border-slate-700 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {sub.status}
                      </span>
                      <span className="text-slate-400">
                        {new Date(sub.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 text-slate-300">
                      <span>Lang: {sub.language}</span>
                      <span>
                        Tests: {sub.passedTests}/{sub.totalTests}
                      </span>
                      <span>Runtime: {sub.runtimeMs} ms</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : problem ? (
            <div className="max-h-[620px] space-y-4 overflow-y-auto pr-1">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-white">{problem.title}</h1>
                  <span
                    className={`rounded border px-2 py-0.5 text-xs font-medium ${
                      DIFFICULTY_BADGE[problem.difficulty] || DIFFICULTY_BADGE.Medium
                    }`}
                  >
                    {problem.difficulty}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                    {problem.category}
                  </span>
                  {(problem.tags || []).map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-indigo-500/10 px-2 py-0.5 text-xs text-indigo-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {problem.descriptionMarkdown}
              </div>

              {(problem.examples || []).length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Examples
                  </h3>
                  {problem.examples.map((ex, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs"
                    >
                      <div className="text-slate-400">Input:</div>
                      <pre className="mt-0.5 whitespace-pre-wrap text-slate-200">{ex.input}</pre>
                      <div className="mt-2 text-slate-400">Output:</div>
                      <pre className="mt-0.5 whitespace-pre-wrap text-emerald-300">{ex.output}</pre>
                      {ex.explanation && (
                        <p className="mt-2 font-sans text-slate-400">{ex.explanation}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {(problem.constraints || []).length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Constraints
                  </h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-300">
                    {problem.constraints.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-400">
                <div className="flex items-center gap-1.5 font-medium text-slate-300">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Judge Coverage &amp; Provenance
                </div>
                <p className="mt-1">
                  Test cases: {problem.visibleTestCases?.length || 0} sample +{' '}
                  {problem.hiddenTestCount || 0} hidden judge tests.
                </p>
                {problem.source?.name && (
                  <p className="mt-1">
                    Source: <span className="text-slate-200">{problem.source.name}</span> · License:{' '}
                    <span className="text-slate-200">{problem.source.licenseName}</span>
                  </p>
                )}
                {problem.source?.sourceUrl && (
                  <a
                    href={problem.source.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300"
                  >
                    Original Source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">Select a problem from the list to begin.</p>
          )}
        </section>

        {/* Right Column: Editor, Execution Console & Gemini AI */}
        <section className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
              >
                <option value="python">Python 3 (python-3.14)</option>
                <option value="java">Java (openjdk-25)</option>
                <option value="c">C (gcc-15)</option>
                <option value="cpp">C++ (g++-15)</option>
              </select>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleRun}
                  disabled={running}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  <Play className="h-4 w-4 text-sky-400" />
                  {running ? 'Running...' : 'Run Code'}
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={running || !problem}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Submit Solution
                </button>
              </div>
            </div>

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              rows={13}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100 focus:border-indigo-500 focus:outline-none"
            />

            <div className="mt-3">
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={useCustomInput}
                  onChange={(e) => setUseCustomInput(e.target.checked)}
                />
                Use custom stdin for Run Code
              </label>
              {useCustomInput && (
                <textarea
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  rows={3}
                  placeholder="Enter custom stdin here..."
                  className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-950 p-2 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                />
              )}
            </div>

            {output && (
              <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 font-semibold ${
                      STATUS_BADGE[output.status] || 'border-slate-700 bg-slate-800 text-slate-200'
                    }`}
                  >
                    {output.status}
                  </span>
                  <div className="flex items-center gap-3 text-slate-400">
                    {output.totalTests !== undefined && (
                      <span>
                        Passed: {output.passedTests}/{output.totalTests}
                      </span>
                    )}
                    {output.runtimeMs !== undefined && <span>{output.runtimeMs} ms</span>}
                    {output.memoryKb ? <span>{output.memoryKb} KB</span> : null}
                  </div>
                </div>
                {output.stdout && (
                  <pre className="mt-2 whitespace-pre-wrap rounded bg-slate-900 p-2 font-mono text-emerald-300">
                    {output.stdout}
                  </pre>
                )}
                {output.stderr && (
                  <pre className="mt-2 whitespace-pre-wrap rounded bg-rose-950/40 p-2 font-mono text-rose-300">
                    {output.stderr}
                  </pre>
                )}
              </div>
            )}
          </div>

          {/* Gemini AI Learning Assistant */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sparkles className="h-4 w-4 text-indigo-400" />
                Gemini AI Assistant
              </div>
              {aiProvider && (
                <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] text-indigo-300">
                  {aiProvider}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={aiMode}
                onChange={(e) => setAiMode(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="assist">Coding Assistant</option>
                <option value="explain_code">Explain Code</option>
                <option value="hint">Generate Hint</option>
                <option value="debug">Debug Error</option>
                <option value="concept">Explain Concept</option>
                <option value="practice_questions">Practice Questions</option>
              </select>
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Ask a question (optional)..."
                className="min-w-[160px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
              />
              <button
                onClick={handleAskAI}
                disabled={aiLoading}
                className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Terminal className="h-3.5 w-3.5" />
                {aiLoading ? 'Thinking...' : 'Ask AI'}
              </button>
            </div>

            {aiError && (
              <div className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-xs text-rose-300">
                {aiError}
              </div>
            )}
            {aiReply && (
              <div className="mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs leading-relaxed text-slate-200">
                {aiReply}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
