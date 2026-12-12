import { NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';

const BASE_NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/incidents', label: 'Incidents' },
  { to: '/services', label: 'Services' },
  { to: '/postmortems', label: 'Post-Mortems' },
];

export default function Sidebar({ open, onClose }) {
  const { isAdmin, user } = useAuth();

  const navItems = isAdmin
    ? [...BASE_NAV_ITEMS, { to: '/users', label: 'User Management' }]
    : BASE_NAV_ITEMS;

  const linkClass = ({ isActive }) =>
    `flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
        : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
    }`;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/75 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 border-r border-slate-800 bg-slate-900 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="border-b border-slate-800 px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold tracking-tight text-white">
              Cloud Incident Tracker
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Operations &amp; Post-Mortems
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            ✕
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-4" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={linkClass}
            >
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
          <p className="truncate font-medium text-slate-200">{user?.name}</p>
          <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
        </div>
      </aside>
    </>
  );
}
