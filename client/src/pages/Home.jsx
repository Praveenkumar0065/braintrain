import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Brain, Code2, Cpu, Sparkles, Terminal, UserPlus, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: Terminal,
    title: 'Multi-Language Code Execution',
    description:
      'Run real Python 3, Java, C, and C++ programs with custom stdin, stdout, compilation errors, runtime errors, and memory/timing metrics.',
    accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  },
  {
    icon: Sparkles,
    title: 'Gemini AI Coding Tutor',
    description:
      'Switch between Coding Assistant, Explain Code, Generate Hint, Debug Error, Explain Concept, and Practice Questions.',
    accent: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
  },
  {
    icon: BookOpen,
    title: 'Structured Learning Modules',
    description:
      'Work through Data Structures and Algorithms tracks, mark lessons complete, earn XP, and keep your study streak active.',
    accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  },
  {
    icon: Cpu,
    title: 'Separate Username & Password Auth',
    description:
      'Create a Student or Instructor account with your own username and password, then sign in with either username or email.',
    accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
  },
];

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <section className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/60 p-8 shadow-2xl sm:p-12">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
          <Brain className="h-3.5 w-3.5" />
          BrainTrain — AI-Powered Learning &amp; Coding Platform
        </div>

        <h1 className="mt-5 max-w-3xl text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
          Learn algorithms, execute real code, and debug with Gemini AI.
        </h1>

        <p className="mt-4 max-w-2xl text-base text-slate-300 sm:text-lg">
          Practice coding challenges in Python, Java, C, and C++, track your XP across structured modules, and get
          targeted AI hints without leaving the browser.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {user ? (
            <>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/practice"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
              >
                <Code2 className="h-4 w-4" />
                Practice Arena
              </Link>
              <Link
                to="/modules"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
              >
                <BookOpen className="h-4 w-4" />
                Browse Modules
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                <UserPlus className="h-4 w-4" />
                Create New Account
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
              >
                <LogIn className="h-4 w-4" />
                Sign In with Username &amp; Password
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="mt-10 grid gap-5 sm:grid-cols-2">
        {FEATURES.map(({ icon: Icon, title, description, accent }) => (
          <div
            key={title}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 transition hover:border-slate-700"
          >
            <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${accent}`}>
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-white">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
