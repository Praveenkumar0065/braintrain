import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Modules() {
  const { user, refreshUser } = useAuth();
  const [modules, setModules] = useState([]);
  const [selected, setSelected] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    api.get('/modules').then(({ data }) => {
      const list = data.modules || [];
      setModules(list);
      if (list.length > 0) setSelected(list[0]);
    });
  }, []);

  const isCompleted = (modId) =>
    (user?.completedModules || []).some((m) => (typeof m === 'string' ? m : m._id) === modId);

  const handleComplete = async (modId) => {
    setStatusMsg('');
    try {
      const { data } = await api.post(`/modules/${modId}/complete`);
      await refreshUser();
      setStatusMsg(data.newlyCompleted ? 'Module completed! +50 XP earned.' : 'Module already completed.');
    } catch (err) {
      setStatusMsg(err.response?.data?.error || 'Could not update module status');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-2xl font-bold text-white">Learning Modules</h1>
      <p className="mt-1 text-sm text-slate-400">Structured lessons on Data Structures, Algorithms, and System Design.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-3">
          {modules.map((mod) => {
            const active = selected?._id === mod._id;
            const done = isCompleted(mod._id);
            return (
              <button
                key={mod._id}
                onClick={() => {
                  setSelected(mod);
                  setStatusMsg('');
                }}
                className={`w-full rounded-xl border p-4 text-left transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-indigo-400">{mod.category}</span>
                  {done && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                </div>
                <h3 className="mt-1 font-semibold text-white">{mod.title}</h3>
                <div className="mt-2 flex items-center gap-3 text-xs text-slate-400">
                  <span>{mod.difficulty}</span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {mod.estimatedMinutes}m
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 lg:col-span-2">
          {selected ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wide text-indigo-400">
                    {selected.category} · {selected.difficulty}
                  </span>
                  <h2 className="mt-1 text-2xl font-bold text-white">{selected.title}</h2>
                  <p className="mt-2 text-sm text-slate-300">{selected.summary}</p>
                </div>
                <button
                  onClick={() => handleComplete(selected._id)}
                  className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isCompleted(selected._id) ? 'Completed' : 'Mark Complete (+50 XP)'}
                </button>
              </div>

              {statusMsg && (
                <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
                  {statusMsg}
                </div>
              )}

              <div className="mt-6 space-y-6">
                {(selected.lessons || []).map((lesson, idx) => (
                  <div key={lesson._id || idx} className="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <BookOpen className="h-4 w-4 text-indigo-400" />
                      <span>
                        Lesson {idx + 1}: {lesson.title}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-300">
                      {lesson.contentMarkdown}
                    </p>
                    {lesson.codeSnippet && (
                      <pre className="mt-3 overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 p-3 text-xs text-indigo-200">
                        <code>{lesson.codeSnippet}</code>
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-400">Select a learning module to begin.</p>
          )}
        </div>
      </div>
    </div>
  );
}
