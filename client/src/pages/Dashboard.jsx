import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, Code2, Flame, Sparkles, ArrowRight } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [counts, setCounts] = useState({ modules: 0, problems: 0 });

  useEffect(() => {
    Promise.all([api.get('/submissions/me'), api.get('/modules'), api.get('/problems')])
      .then(([subRes, modRes, probRes]) => {
        setSubmissions(subRes.data.submissions || []);
        setCounts({
          modules: (modRes.data.modules || []).length,
          problems: (probRes.data.problems || []).length,
        });
      })
      .catch(() => {});
  }, []);

  const solvedCount = user?.solvedProblems?.length || 0;
  const completedCount = user?.completedModules?.length || 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Welcome, {user?.name}</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track your learning modules, coding submissions, and XP progress.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/modules"
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <BookOpen className="h-4 w-4 text-indigo-400" />
            Browse Modules
          </Link>
          <Link
            to="/practice"
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Code2 className="h-4 w-4" />
            Solve Problems
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Sparkles} label="Total XP" value={`${user?.xp || 0} XP`} accent="text-indigo-400" />
        <StatCard icon={Flame} label="Study Streak" value={`${user?.streakDays || 1} Days`} accent="text-amber-400" />
        <StatCard
          icon={CheckCircle2}
          label="Problems Solved"
          value={`${solvedCount} / ${counts.problems}`}
          accent="text-emerald-400"
        />
        <StatCard
          icon={BookOpen}
          label="Modules Completed"
          value={`${completedCount} / ${counts.modules}`}
          accent="text-sky-400"
        />
      </div>

      <div className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Recent Submissions</h2>
          <Link to="/practice" className="flex items-center gap-1 text-sm text-indigo-400 hover:text-indigo-300">
            Practice IDE <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {submissions.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">No submissions yet. Head to Practice to solve your first challenge!</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Problem</th>
                  <th className="py-2 pr-4">Language</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Tests</th>
                  <th className="py-2">Runtime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {submissions.map((sub) => (
                  <tr key={sub._id}>
                    <td className="py-2.5 pr-4 font-medium text-white">{sub.problemId?.title || 'Problem'}</td>
                    <td className="py-2.5 pr-4 text-slate-300">{sub.language}</td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          sub.status === 'Accepted'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-300">
                      {sub.passedTests}/{sub.totalTests}
                    </td>
                    <td className="py-2.5 text-slate-400">{sub.runtimeMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-400">{label}</span>
        <Icon className={`h-5 w-5 ${accent}`} />
      </div>
      <div className="mt-2 text-2xl font-bold text-white">{value}</div>
    </div>
  );
}
