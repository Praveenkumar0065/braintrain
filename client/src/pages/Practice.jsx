import { useEffect, useState } from 'react';
import { Play, Send, Sparkles, Terminal } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const DEFAULT_SNIPPETS = {
  python: '# Write your Python 3 solution here\nimport sys\n',
  java: 'import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n    }\n}\n',
  c: '#include <stdio.h>\nint main(void) {\n    return 0;\n}\n',
  cpp: '#include <iostream>\nusing namespace std;\nint main() {\n    return 0;\n}\n',
};

export default function Practice() {
  const { refreshUser } = useAuth();
  const [problems, setProblems] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [problem, setProblem] = useState(null);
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
      const starter = data.problem?.starterCode?.[language] || DEFAULT_SNIPPETS[language] || '';
      setCode(starter);
      setOutput(null);
      setAiReply('');
      setAiError('');
    });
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
      setOutput({ type: 'submit', ...data.submission });
      await refreshUser();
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
            <option value="java">Java</option>
            <option value="c">C</option>
            <option value="cpp">C++</option>
          </select>
          <button
            onClick={handleRun}
            disabled={running}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            <Play className="h-4 w-4 text-sky-400" />
            {running ? 'Running...' : 'Run'}
          </button>
          <button
            onClick={handleSubmit}
            disabled={running || !problem}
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
                Gemini AI Learning Assistant
              </h2>
              <select
                value={aiMode}
                onChange={(e) => setAiMode(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
              >
                <option value="assist">Coding Assistant</option>
                <option value="explain_code">Explain Code</option>
                <option value="hint">Generate Hint</option>
                <option value="debug">Debug Error</option>
                <option value="concept">Explain Concept</option>
                <option value="practice_questions">Practice Questions</option>
              </select>
            </div>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Ask about a concept, error, or request practice questions..."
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
            {aiError && (
              <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                {aiError}
              </div>
            )}
            {aiReply && (
              <div className="mt-3 whitespace-pre-line rounded-lg border border-indigo-500/20 bg-slate-950 p-3 text-sm text-slate-200">
                {aiProvider && (
                  <div className="mb-1 text-[11px] uppercase tracking-wide text-indigo-400">
                    Provider: {aiProvider}
                  </div>
                )}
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
            className="min-h-[340px] w-full flex-1 rounded-2xl border border-slate-800 bg-slate-950 p-4 font-mono text-sm text-indigo-100 focus:border-indigo-500 focus:outline-none"
          />

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <input
                type="checkbox"
                checked={useCustomInput}
                onChange={(e) => setUseCustomInput(e.target.checked)}
                className="accent-indigo-500"
              />
              Use custom standard input (stdin)
            </label>
            {useCustomInput && (
              <textarea
                rows={3}
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="Enter stdin for your program..."
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
              />
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <Terminal className="h-4 w-4" />
              Execution Console (OnlineCompiler.io)
            </div>
            {running ? (
              <p className="mt-2 text-sm text-indigo-300">Executing code in isolated container...</p>
            ) : !output ? (
              <p className="mt-2 text-sm text-slate-500">Click Run or Submit to view real program output and metrics.</p>
            ) : (
              <div className="mt-2 space-y-1.5 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      output.status === 'Accepted'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-rose-500/15 text-rose-300'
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
                  {output.memoryKb > 0 && (
                    <span className="text-xs text-slate-400">{Math.round(output.memoryKb / 1024)} MB</span>
                  )}
                  {output.exitCode !== null && output.exitCode !== undefined && (
                    <span className="text-xs text-slate-400">exit {output.exitCode}</span>
                  )}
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
