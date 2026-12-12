import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AlertBanner from '../components/common/AlertBanner.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import SeverityBadge from '../components/common/SeverityBadge.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import PostMortemFormModal from '../components/postmortems/PostMortemFormModal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { fetchPostMortemById } from '../services/postMortemService.js';
import { extractApiErrorMessage, formatUtcDateTime } from '../utils/formatters.js';

const REPORT_SECTIONS = [
  { key: 'summary', label: 'Incident Summary' },
  { key: 'rootCause', label: 'Root Cause' },
  { key: 'businessImpact', label: 'Business Impact' },
  { key: 'resolutionSteps', label: 'Resolution Steps' },
  { key: 'lessonsLearned', label: 'Lessons Learned' },
  { key: 'preventiveActions', label: 'Preventive Actions' },
];

export default function PostMortemDetailPage() {
  const { id } = useParams();
  const { isAdmin, user } = useAuth();

  const [postMortem, setPostMortem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  const loadPostMortem = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPostMortemById(id);
      setPostMortem(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load post-mortem report.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadPostMortem();
  }, [loadPostMortem]);

  if (loading) {
    return <LoadingSpinner label="Loading post-mortem report..." />;
  }

  if (!postMortem) {
    return (
      <div className="space-y-4">
        <AlertBanner variant="error" message={error || 'Post-mortem report not found.'} />
        <Link to="/postmortems" className="text-sm text-sky-400 hover:text-sky-300">
          ← Back to Post-Mortems
        </Link>
      </div>
    );
  }

  const creatorId = postMortem.createdBy?._id || postMortem.createdBy?.id || postMortem.createdBy;
  const canEdit = isAdmin || creatorId === user?.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link to="/postmortems" className="text-xs font-medium text-sky-400 hover:text-sky-300">
          ← Back to Post-Mortems
        </Link>

        {canEdit && (
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 self-start sm:self-auto"
          >
            Edit Post-Mortem
          </button>
        )}
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner variant="success" message={successMsg} onDismiss={() => setSuccessMsg('')} />

      {postMortem.incident && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-semibold text-sky-400">
                {postMortem.incident.incidentId}
              </span>
              <SeverityBadge severity={postMortem.incident.severity} />
              <StatusBadge status={postMortem.incident.status} />
            </div>
            <h2 className="text-lg font-bold text-white">{postMortem.incident.title}</h2>
            <p className="text-xs text-slate-400">
              Detected {formatUtcDateTime(postMortem.incident.detectedAt)} • Resolved{' '}
              {formatUtcDateTime(postMortem.incident.resolvedAt)}
            </p>
          </div>
          <Link
            to={`/incidents/${postMortem.incident._id}`}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 shrink-0 self-start md:self-auto"
          >
            View Incident Timeline →
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {REPORT_SECTIONS.map((section) => (
          <div
            key={section.key}
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-2"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
              {section.label}
            </h3>
            <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">
              {postMortem[section.key]}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
        <p>
          Authored by{' '}
          <span className="text-slate-200 font-medium">
            {postMortem.createdBy?.name || 'Unknown'}
          </span>{' '}
          ({postMortem.createdBy?.email} • {postMortem.createdBy?.role})
        </p>
        <p>
          Created {formatUtcDateTime(postMortem.createdAt)} • Updated{' '}
          {formatUtcDateTime(postMortem.updatedAt)}
        </p>
      </div>

      <PostMortemFormModal
        open={editOpen}
        initialPostMortem={postMortem}
        onClose={() => setEditOpen(false)}
        onSaved={async () => {
          setEditOpen(false);
          setSuccessMsg('Post-mortem report updated.');
          await loadPostMortem();
        }}
      />
    </div>
  );
}
