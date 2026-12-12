import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';

export default function Navbar({ onMenuToggle, title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const roleBadgeClass =
    user?.role === 'ADMIN'
      ? 'border-violet-500/40 bg-violet-500/15 text-violet-300'
      : 'border-sky-500/40 bg-sky-500/15 text-sky-300';

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-900/90 backdrop-blur">
      <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onMenuToggle}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 lg:hidden"
            aria-label="Open navigation menu"
          >
            Menu
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base sm:text-lg font-semibold text-white">
              {title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 text-xs">
            <span className="text-slate-300 font-medium">{user?.name}</span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${roleBadgeClass}`}
            >
              {user?.role}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
