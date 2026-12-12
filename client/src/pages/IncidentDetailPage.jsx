import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../components/common/AlertBanner.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import SeverityBadge from '../components/common/SeverityBadge.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import IncidentFormModal from '../components/incidents/IncidentFormModal.jsx';
import LifecycleTimeline from '../components/incidents/LifecycleTimeline.jsx';
import PostMortemFormModal from '../components/postmortems/PostMortemFormModal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import {
  deleteIncident,
  fetchIncidentById,
  fetchIncidentHistory,
  transitionIncidentStatus,
} from '../services/incidentService.js';
import { NEXT_LIFECYCLE_STATUS } from '../utils/constants.js';
import { extractApiErrorMessage, formatUtcDateTime } from '../utils/formatters.js';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();

  const [incident, setIncident] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [postMortemModalOpen, setPostMortemModalOpen] = useState(false);
  const [transitionComment, setTransitionComment] = useState('');
  const [transitionConfirmOpen, setTransitionConfirmOpen] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [incData, histData] = await Promise.all([
        fetchIncidentById(id),
        fetchIncidentHistory(id),
      ]);
      setIncident(incData);
      setHistory(histData.history || []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load incident details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <LoadingSpinner label="Loading incident record and lifecycle history..." />;
  }

  if (!incident) {
    return (
      <div className="space-y-4">
        <AlertBanner variant="error" message={error || 'Incident not found.'} />
        <Link to="/incidents" className="text-sm text-sky-400 hover:text-sky-300">
          ← Back to Incidents
        </Link>
      </div>
    );
  }

  const nextStatus = NEXT_LIFECYCLE_STATUS[incident.status];

  const handleConfirmTransition = async () => {
    if (!nextStatus) return;
    setTransitioning(true);
    setError('');
    setSuccessMsg('');
    try {
      const payload = { status: nextStatus };
      if (transitionComment.trim()) {
        payload.comment = transitionComment.trim();
      }
      await transitionIncidentStatus(id, payload);
      setTransitionComment('');
      setTransitionConfirmOpen(false);
      setSuccessMsg(`Incident transitioned to ${nextStatus}.`);
      await loadData();
    } catch (err) {
      setTransitionConfirmOpen(false);
      setError(extractApiErrorMessage(err, 'Failed to transition incident status.'));
    } finally {
      setTransitioning(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteIncident(id);
      navigate('/incidents', { replace: true });
    } catch (err) {
      setDeleteConfirmOpen(false);
      setError(extractApiErrorMessage(err, 'Unable to delete incident.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link to="/incidents" className="text-xs font-medium text-sky-400 hover:text-sky-300">
          ← Back to Incidents
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700"
          >
            Edit Details
          </button>

          {incident.status === 'RESOLVED' &&
            (incident.postMortemCompleted && incident.postMortemId ? (
              <Link
                to={`/postmortems/${incident.postMortemId}`}
                className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                View Post-Mortem
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setPostMortemModalOpen(true)}
                className="rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500"
              >
                + Create Post-Mortem
              </button>
            ))}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(true)}
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              Delete Incident
            </button>
          )}
        </div>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner variant="success" message={successMsg} onDismiss={() => setSuccessMsg('')} />

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-semibold text-sky-400">
                {incident.incidentId}
              </span>
              <SeverityBadge severity={incident.severity} />
              <StatusBadge status={incident.status} />
            </div>
            <h2 className="mt-2 text-xl font-bold text-white">{incident.title}</h2>
          </div>
        </div>

        <p className="text-sm text-slate-300 whitespace-pre-line leading-relaxed">
          {incident.description}
        </p>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-t border-slate-800 pt-5 text-sm">
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Reported By</dt>
            <dd className="mt-1 text-slate-200 font-medium">
              {incident.reportedBy?.name || '—'}{' '}
              <span className="text-xs text-slate-400">({incident.reportedBy?.role})</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Assigned Engineer</dt>
            <dd className="mt-1 text-slate-200 font-medium">
              {incident.assignedTo?.name || 'Unassigned'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Affected Services</dt>
            <dd className="mt-1.5 flex flex-wrap gap-1.5">
              {(incident.affectedServices || []).map((svc) => (
                <Link
                  key={svc._id}
                  to={`/services/${svc._id}`}
                  className="rounded border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs text-sky-300 hover:border-sky-500"
                >
                  {svc.name}
                </Link>
              ))}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Detection Time</dt>
            <dd className="mt-1 font-mono text-xs text-slate-200">
              {formatUtcDateTime(incident.detectedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Mitigation Time</dt>
            <dd className="mt-1 font-mono text-xs text-slate-200">
              {formatUtcDateTime(incident.mitigatedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-400">Resolution Time</dt>
            <dd className="mt-1 font-mono text-xs text-slate-200">
              {formatUtcDateTime(incident.resolvedAt)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <h3 className="text-sm font-semibold text-white">Lifecycle Transition</h3>
        {nextStatus ? (
          <div className="mt-3 space-y-3">
            <p className="text-xs text-slate-400">
              Backend lifecycle rule: <span className="text-slate-200">{incident.status}</span>{' '}
              can only transition to{' '}
              <span className="text-sky-300 font-semibold">{nextStatus}</span>.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={transitionComment}
                onChange={(e) => setTransitionComment(e.target.value)}
                placeholder={`Optional note for transitioning to ${nextStatus}...`}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setTransitionConfirmOpen(true)}
                className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 shrink-0"
              >
                Transition to {nextStatus}
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-xs text-emerald-300">
            This incident is RESOLVED. Terminal incidents cannot be reopened or transitioned further.
          </p>
        )}
      </div>

      <LifecycleTimeline incident={incident} history={history} />

      <IncidentFormModal
        open={editOpen}
        initialIncident={incident}
        onClose={() => setEditOpen(false)}
        onSaved={async () => {
          setEditOpen(false);
          setSuccessMsg('Incident details updated.');
          await loadData();
        }}
      />

      <PostMortemFormModal
        open={postMortemModalOpen}
        incidentId={incident._id}
        onClose={() => setPostMortemModalOpen(false)}
        onSaved={(pm) => {
          setPostMortemModalOpen(false);
          navigate(`/postmortems/${pm._id}`);
        }}
      />

      <ConfirmDialog
        open={transitionConfirmOpen}
        variant="primary"
        loading={transitioning}
        title={`Confirm Transition to ${nextStatus}`}
        description={`Transition ${incident.incidentId} from ${incident.status} to ${nextStatus}? The server will stamp an immutable UTC timestamp.`}
        confirmLabel={`Mark ${nextStatus}`}
        onConfirm={handleConfirmTransition}
        onCancel={() => setTransitionConfirmOpen(false)}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        variant="danger"
        loading={deleting}
        title={`Delete Incident ${incident.incidentId}?`}
        description="This permanently removes the incident record. Incidents with a completed post-mortem cannot be deleted."
        confirmLabel="Delete Incident"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </div>
  );
}
