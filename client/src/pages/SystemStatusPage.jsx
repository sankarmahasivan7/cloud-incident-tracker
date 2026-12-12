import { useEffect, useState } from 'react';
import { fetchHealthStatus } from '../services/healthService.js';

/**
 * Stage 1 landing view that verifies live backend API connectivity via /api/health.
 */
export default function SystemStatusPage() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const checkHealth = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchHealthStatus();
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to reach backend health endpoint.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              System Initialization &amp; API Health
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Verifies the React + Vite frontend can reach the Express{' '}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-200">
                GET /api/health
              </code>{' '}
              endpoint.
            </p>
          </div>
          <button
            type="button"
            onClick={checkHealth}
            disabled={loading}
            className="inline-flex items-center justify-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Checking...' : 'Re-check Health'}
          </button>
        </div>

        <div className="mt-6 border-t border-slate-800 pt-5">
          {loading && (
            <p className="text-sm text-slate-300">Querying backend health endpoint...</p>
          )}

          {!loading && error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
              <p className="font-medium">Backend health check failed</p>
              <p className="mt-1 text-rose-300">{error}</p>
            </div>
          )}

          {!loading && !error && health && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs uppercase tracking-wider text-slate-400">Status</dt>
                <dd className="mt-1 font-semibold text-emerald-400">
                  {String(health.status).toUpperCase()}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs uppercase tracking-wider text-slate-400">Service</dt>
                <dd className="mt-1 font-mono text-slate-200">{health.service}</dd>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs uppercase tracking-wider text-slate-400">Environment</dt>
                <dd className="mt-1 font-mono text-slate-200">{health.environment}</dd>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs uppercase tracking-wider text-slate-400">Timestamp</dt>
                <dd className="mt-1 font-mono text-xs text-slate-300">{health.timestamp}</dd>
              </div>
            </dl>
          )}
        </div>
      </div>
    </section>
  );
}
