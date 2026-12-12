import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
      <div className="text-center space-y-3">
        <p className="text-xs font-mono uppercase tracking-widest text-sky-400">404</p>
        <h1 className="text-2xl font-bold text-white">Page Not Found</h1>
        <p className="text-sm text-slate-400">
          The requested route does not exist in Cloud Incident &amp; Post-Mortem Tracker.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
