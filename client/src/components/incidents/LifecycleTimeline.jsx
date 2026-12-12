import { formatUtcDateTime } from '../../utils/formatters.js';
import StatusBadge from '../common/StatusBadge.jsx';

export default function LifecycleTimeline({ incident, history = [] }) {
  if (!incident) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between gap-2 mb-5">
        <div>
          <h3 className="text-sm font-semibold text-white">Incident Lifecycle Timeline</h3>
          <p className="text-xs text-slate-400">
            Chronological UTC record of detection and backend-enforced status transitions.
          </p>
        </div>
        <StatusBadge status={incident.status} />
      </div>

      <ol className="relative border-l border-slate-800 ml-3 space-y-6">
        <li className="pl-6 relative">
          <span className="absolute -left-2 top-1 h-4 w-4 rounded-full border-2 border-rose-400 bg-slate-950" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-white">Incident Detected (INVESTIGATING)</p>
            <time className="text-xs font-mono text-slate-400">
              {formatUtcDateTime(incident.detectedAt)}
            </time>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Reported by{' '}
            <span className="text-slate-200 font-medium">
              {incident.reportedBy?.name || 'System User'}
            </span>
          </p>
        </li>

        {history.length === 0 ? (
          <li className="pl-6 relative">
            <span className="absolute -left-1.5 top-1.5 h-3 w-3 rounded-full bg-slate-700" />
            <p className="text-xs text-slate-400 italic">
              No lifecycle transitions recorded yet. Next allowed status: MITIGATED.
            </p>
          </li>
        ) : (
          history.map((entry, idx) => {
            const dotColor =
              entry.newStatus === 'RESOLVED' ? 'border-emerald-400' : 'border-sky-400';

            return (
              <li key={entry._id || `${entry.newStatus}-${idx}`} className="pl-6 relative">
                <span
                  className={`absolute -left-2 top-1 h-4 w-4 rounded-full border-2 ${dotColor} bg-slate-950`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <span>{entry.previousStatus}</span>
                    <span className="text-slate-500">→</span>
                    <StatusBadge status={entry.newStatus} />
                  </div>
                  <time className="text-xs font-mono text-slate-400">
                    {formatUtcDateTime(entry.changedAt)}
                  </time>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Updated by{' '}
                  <span className="text-slate-200 font-medium">
                    {entry.changedBy?.name || 'Unknown User'}
                  </span>
                  {entry.changedBy?.role ? ` (${entry.changedBy.role})` : ''}
                </p>
                {entry.comment && (
                  <p className="mt-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
                    “{entry.comment}”
                  </p>
                )}
              </li>
            );
          })
        )}
      </ol>
    </div>
  );
}
