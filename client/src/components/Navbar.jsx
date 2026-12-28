import { Link, useLocation } from 'react-router-dom';
import { Brain, BookOpen, Code2, LayoutDashboard, LogOut, Shield, Sparkles, Flame } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();

  const navLink = (to, label, Icon) => {
    const active = pathname === to || (to !== '/' && pathname.startsWith(to));
    return (
      <Link
        to={to}
        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
          active ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
        }`}
      >
        <Icon className="h-4 w-4" />
        <span>{label}</span>
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600">
            <Brain className="h-5 w-5 text-white" />
          </div>
          <span>BrainTrain</span>
        </Link>

        {user ? (
          <div className="flex flex-wrap items-center gap-2">
            <nav className="flex items-center gap-1">
              {navLink('/dashboard', 'Dashboard', LayoutDashboard)}
              {navLink('/modules', 'Modules', BookOpen)}
              {navLink('/practice', 'Practice', Code2)}
              {(user.role === 'admin' || user.role === 'instructor') &&
                navLink('/admin', 'Admin', Shield)}
            </nav>

            <div className="ml-2 hidden items-center gap-3 border-l border-slate-800 pl-3 sm:flex">
              <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
                <Flame className="h-3.5 w-3.5" />
                {user.streakDays || 1}d
              </span>
              <span className="flex items-center gap-1 rounded-full bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                {user.xp || 0} XP
              </span>
              <span className="text-sm text-slate-300">
                {user.username ? `@${user.username}` : user.name}
              </span>
              <button
                onClick={logout}
                title="Sign out"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link to="/" className="rounded-lg px-3 py-1.5 text-sm text-slate-300 hover:text-white">
              Home
            </Link>
            <Link to="/login" className="rounded-lg px-3 py-1.5 text-sm text-slate-300 hover:text-white">
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-indigo-500"
            >
              Create Account
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
