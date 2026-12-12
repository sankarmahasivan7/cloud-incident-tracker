import { useEffect, useState } from 'react';
import AlertBanner from '../common/AlertBanner.jsx';
import FormInput from '../common/FormInput.jsx';
import LoadingSpinner from '../common/LoadingSpinner.jsx';
import { fetchIncidents } from '../../services/incidentService.js';
import { createPostMortem, updatePostMortem } from '../../services/postMortemService.js';
import { extractApiErrorMessage } from '../../utils/formatters.js';

export default function PostMortemFormModal({
  open,
  incidentId = '',
  initialPostMortem = null,
  onClose,
  onSaved,
}) {
  const isEditing = Boolean(initialPostMortem);
  const needsIncidentPicker = !isEditing && !incidentId;

  const [selectedIncidentId, setSelectedIncidentId] = useState(incidentId || '');
  const [eligibleIncidents, setEligibleIncidents] = useState([]);
  const [loadingEligible, setLoadingEligible] = useState(false);

  const [form, setForm] = useState({
    summary: '',
    rootCause: '',
    businessImpact: '',
    resolutionSteps: '',
    lessonsLearned: '',
    preventiveActions: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      return;
    }

    setError('');
    setSelectedIncidentId(incidentId || '');

    if (initialPostMortem) {
      setForm({
        summary: initialPostMortem.summary || '',
        rootCause: initialPostMortem.rootCause || '',
        businessImpact: initialPostMortem.businessImpact || '',
        resolutionSteps: initialPostMortem.resolutionSteps || '',
        lessonsLearned: initialPostMortem.lessonsLearned || '',
        preventiveActions: initialPostMortem.preventiveActions || '',
      });
    } else {
      setForm({
        summary: '',
        rootCause: '',
        businessImpact: '',
        resolutionSteps: '',
        lessonsLearned: '',
        preventiveActions: '',
      });
    }

    if (!needsIncidentPicker) {
      return;
    }

    let active = true;
    const loadResolvedIncidents = async () => {
      setLoadingEligible(true);
      try {
        const res = await fetchIncidents({ status: 'RESOLVED', page: 1, limit: 100 });
        if (active) {
          const pending = (res.incidents || []).filter((inc) => !inc.postMortemCompleted);
          setEligibleIncidents(pending);
          if (pending.length > 0) {
            setSelectedIncidentId(pending[0]._id);
          }
        }
      } catch (err) {
        if (active) {
          setError(extractApiErrorMessage(err, 'Failed to load resolved incidents.'));
        }
      } finally {
        if (active) {
          setLoadingEligible(false);
        }
      }
    };

    loadResolvedIncidents();
    return () => {
      active = false;
    };
  }, [open, incidentId, initialPostMortem, needsIncidentPicker]);

  if (!open) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const targetIncidentId = incidentId || selectedIncidentId;
    if (!isEditing && !targetIncidentId) {
      setError('Select a RESOLVED incident to associate with this post-mortem.');
      return;
    }

    if (form.summary.trim().length < 10) {
      setError('Summary must be at least 10 characters.');
      return;
    }
    if (form.rootCause.trim().length < 10) {
      setError('Root cause must be at least 10 characters.');
      return;
    }
    for (const [key, label] of [
      ['businessImpact', 'Business impact'],
      ['resolutionSteps', 'Resolution steps'],
      ['lessonsLearned', 'Lessons learned'],
      ['preventiveActions', 'Preventive actions'],
    ]) {
      if (form[key].trim().length < 5) {
        setError(`${label} must be at least 5 characters.`);
        return;
      }
    }

    const payload = {
      summary: form.summary.trim(),
      rootCause: form.rootCause.trim(),
      businessImpact: form.businessImpact.trim(),
      resolutionSteps: form.resolutionSteps.trim(),
      lessonsLearned: form.lessonsLearned.trim(),
      preventiveActions: form.preventiveActions.trim(),
    };

    setSubmitting(true);
    try {
      const saved = isEditing
        ? await updatePostMortem(initialPostMortem._id, payload)
        : await createPostMortem(targetIncidentId, payload);
      onSaved(saved);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to save post-mortem report.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <h2 className="text-lg font-semibold text-white">
            {isEditing ? 'Edit Post-Mortem Report' : 'Create Post-Mortem Report'}
          </h2>
          <button type="button" onClick={onClose} className="text-sm text-slate-400 hover:text-white">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

          {needsIncidentPicker && (
            <div>
              {loadingEligible ? (
                <LoadingSpinner label="Checking eligible RESOLVED incidents..." />
              ) : eligibleIncidents.length === 0 ? (
                <AlertBanner
                  variant="warning"
                  title="No eligible resolved incidents"
                  message="Only RESOLVED incidents without an existing post-mortem report can receive a new post-mortem."
                />
              ) : (
                <FormInput
                  label="Resolved Incident"
                  name="incidentId"
                  type="select"
                  required
                  value={selectedIncidentId}
                  onChange={(e) => setSelectedIncidentId(e.target.value)}
                  options={eligibleIncidents.map((inc) => ({
                    value: inc._id,
                    label: `${inc.incidentId} — ${inc.title} (${inc.severity})`,
                  }))}
                />
              )}
            </div>
          )}

          <FormInput
            label="Summary"
            name="summary"
            type="textarea"
            rows={3}
            required
            value={form.summary}
            onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
            placeholder="Concise summary of the outage and customer impact (10+ characters)."
          />

          <FormInput
            label="Root Cause"
            name="rootCause"
            type="textarea"
            rows={3}
            required
            value={form.rootCause}
            onChange={(e) => setForm((p) => ({ ...p, rootCause: e.target.value }))}
            placeholder="Underlying technical failure mechanism (10+ characters)."
          />

          <FormInput
            label="Business Impact"
            name="businessImpact"
            type="textarea"
            rows={2}
            required
            value={form.businessImpact}
            onChange={(e) => setForm((p) => ({ ...p, businessImpact: e.target.value }))}
            placeholder="User/SLA/revenue impact observed during the outage."
          />

          <FormInput
            label="Resolution Steps"
            name="resolutionSteps"
            type="textarea"
            rows={3}
            required
            value={form.resolutionSteps}
            onChange={(e) => setForm((p) => ({ ...p, resolutionSteps: e.target.value }))}
            placeholder="Steps executed to mitigate and resolve the incident."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormInput
              label="Lessons Learned"
              name="lessonsLearned"
              type="textarea"
              rows={3}
              required
              value={form.lessonsLearned}
              onChange={(e) => setForm((p) => ({ ...p, lessonsLearned: e.target.value }))}
              placeholder="What worked well and what gaps surfaced?"
            />

            <FormInput
              label="Preventive Actions"
              name="preventiveActions"
              type="textarea"
              rows={3}
              required
              value={form.preventiveActions}
              onChange={(e) => setForm((p) => ({ ...p, preventiveActions: e.target.value }))}
              placeholder="Concrete engineering safeguards to prevent recurrence."
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (needsIncidentPicker && eligibleIncidents.length === 0)}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : isEditing ? 'Update Report' : 'Publish Post-Mortem'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
