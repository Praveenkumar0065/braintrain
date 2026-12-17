import { useEffect, useState } from 'react';
import { Play, Send, Sparkles, Terminal } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Practice() {
  const { refreshUser } = useAuth();
  const [problems, setProblems] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [problem, setProblem] = useState(null);
  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState('');
  const [output, setOutput] = useState(null);
  const [running, setRunning] = useState(false);

  const [aiMode, setAiMode] = useState('hint');
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    api.get('/problems').then(({ data }) => {
      const list = data.problems || [];
      setProblems(list);
      if (list.length > 0) setSelectedSlug(list[0].slug);
    });
  }, []);

  useEffect(() => {
    if (!selectedSlug) return;
    api.get(`/problems/${selectedSlug}`).then(({ data }) => {
      setProblem(data.problem);
      const starter = data.problem?.starterCode?.[language] || '';
      setCode(starter);
      setOutput(null);
      setAiReply('');
    });
  }, [selectedSlug]);

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    if (problem?.starterCode?.[newLang]) {
      setCode(problem.starterCode[newLang]);
    }
  };

  const handleRunSample = async () => {
    if (!problem) return;
    setRunning(true);
    setOutput(null);
    try {
      const { data } = await api.post('/submissions/run', {
        problemId: problem._id,
        language,
        sourceCode: code,
      });
      setOutput({ type: 'run', ...data.result });
    } catch (err) {
      setOutput({ type: 'error', status: 'Error', stderr: err.response?.data?.error || 'Execution failed' });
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
      setOutput({ type: 'submit', ...data.submission });
      await refreshUser();
    } catch (err) {
      setOutput({ type: 'error', status: 'Error', stderr: err.response?.data?.error || 'Submission failed' });
    } finally {
      setRunning(false);
    }
  };

  const handleAskAI = async () => {
    if (!problem) return;
    setAiLoading(true);
    try {
      const { data } = await api.post('/ai/assist', {
        mode: aiMode,
        problemId: problem._id,
        language,
        sourceCode: code,
        question: aiQuestion,
      });
      setAiReply(data.reply);
    } catch (err) {
      setAiReply(err.response?.data?.error || 'AI assistant request failed');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-slate-400">Problem:</label>
          <select
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white"
          >
            {problems.map((p) => (
              <option key={p._id} value={p.slug}>
                {p.title} ({p.difficulty})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white"
          >
            <option value="python">Python 3</option>
            <option value="javascript">JavaScript (Node)</option>
            <option value="java">Java</option>
            <option value="cpp">C++</option>
          </select>
          <button
            onClick={handleRunSample}
            disabled={running}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            <Play className="h-4 w-4 text-sky-400" />
            Run Sample
          </button>
          <button
            onClick={handleSubmit}
            disabled={running}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Submit
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            {problem ? (
              <>
                <div className="flex items-center justify-between">
                  <h1 className="text-xl font-bold text-white">{problem.title}</h1>
                  <span className="rounded-full bg-indigo-500/15 px-3 py-0.5 text-xs font-medium text-indigo-300">
                    {problem.difficulty}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-300">
                  {problem.descriptionMarkdown}
                </p>

                {(problem.examples || []).length > 0 && (
                  <div className="mt-5 space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Examples</h3>
                    {problem.examples.map((ex, i) => (
                      <div key={i} className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">
                        <div>
                          <span className="font-semibold text-slate-400">Input:</span>{' '}
                          <code className="text-indigo-300">{ex.input}</code>
                        </div>
                        <div className="mt-1">
                          <span className="font-semibold text-slate-400">Output:</span>{' '}
                          <code className="text-emerald-300">{ex.output}</code>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-400">Loading problem...</p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sparkles className="h-4 w-4 text-indigo-400" />
                AI Learning Assistant
              </h2>
              <select
                value={aiMode}
                onChange={(e) => setAiMode(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
              >
                <option value="hint">Get Hint</option>
                <option value="explain">Explain Approach</option>
                <option value="review">Review My Code</option>
              </select>
            </div>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Ask a specific question (optional)..."
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
              <button
                onClick={handleAskAI}
                disabled={aiLoading}
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {aiLoading ? 'Thinking...' : 'Ask AI'}
              </button>
            </div>
            {aiReply && (
              <div className="mt-3 whitespace-pre-line rounded-lg border border-indigo-500/20 bg-slate-950 p-3 text-sm text-slate-200">
                {aiReply}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="min-h-[380px] w-full flex-1 rounded-2xl border border-slate-800 bg-slate-950 p-4 font-mono text-sm text-indigo-100 focus:border-indigo-500 focus:outline-none"
          />

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <Terminal className="h-4 w-4" />
              Execution Console
            </div>
            {!output ? (
              <p className="mt-2 text-sm text-slate-500">Run sample or submit to view Judge0 execution output.</p>
            ) : (
              <div className="mt-2 space-y-1.5 text-sm">
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      output.status === 'Accepted'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {output.status}
                  </span>
                  {output.totalTests !== undefined && (
                    <span className="text-xs text-slate-400">
                      Passed {output.passedTests}/{output.totalTests} tests
                    </span>
                  )}
                  {output.runtimeMs > 0 && <span className="text-xs text-slate-400">{output.runtimeMs} ms</span>}
                </div>
                {output.stdout && (
                  <pre className="mt-2 rounded bg-slate-950 p-2 text-xs text-emerald-300">{output.stdout}</pre>
                )}
                {output.stderr && (
                  <pre className="mt-2 whitespace-pre-wrap rounded bg-slate-950 p-2 text-xs text-rose-300">
                    {output.stderr}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
