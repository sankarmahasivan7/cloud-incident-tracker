import { useEffect, useState } from 'react';
import AlertBanner from '../common/AlertBanner.jsx';
import FormInput from '../common/FormInput.jsx';
import LoadingSpinner from '../common/LoadingSpinner.jsx';
import { createIncident, updateIncident } from '../../services/incidentService.js';
import { fetchServices } from '../../services/serviceRegistryService.js';
import { fetchAssignableUsers } from '../../services/userService.js';
import { INCIDENT_SEVERITIES } from '../../utils/constants.js';
import { extractApiErrorMessage } from '../../utils/formatters.js';

export default function IncidentFormModal({ open, initialIncident = null, onClose, onSaved }) {
  const isEditing = Boolean(initialIncident);

  const [form, setForm] = useState({
    title: '',
    description: '',
    severity: 'SEV-2',
    affectedServices: [],
    assignedTo: '',
  });
  const [services, setServices] = useState([]);
  const [users, setUsers] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      return;
    }

    setError('');
    if (initialIncident) {
      setForm({
        title: initialIncident.title || '',
        description: initialIncident.description || '',
        severity: initialIncident.severity || 'SEV-2',
        affectedServices: (initialIncident.affectedServices || []).map((s) =>
          typeof s === 'string' ? s : s._id
        ),
        assignedTo: initialIncident.assignedTo?._id || initialIncident.assignedTo || '',
      });
    } else {
      setForm({
        title: '',
        description: '',
        severity: 'SEV-2',
        affectedServices: [],
        assignedTo: '',
      });
    }

    let active = true;
    const loadOptions = async () => {
      setLoadingOptions(true);
      try {
        const [svcRes, userList] = await Promise.all([
          fetchServices({ page: 1, limit: 100, sortBy: 'name', sortOrder: 'asc' }),
          fetchAssignableUsers(),
        ]);
        if (active) {
          setServices(svcRes.services || []);
          setUsers(userList || []);
        }
      } catch (err) {
        if (active) {
          setError(extractApiErrorMessage(err, 'Failed to load services or engineers.'));
        }
      } finally {
        if (active) {
          setLoadingOptions(false);
        }
      }
    };

    loadOptions();
    return () => {
      active = false;
    };
  }, [open, initialIncident]);

  if (!open) {
    return null;
  }

  const toggleService = (serviceId) => {
    setForm((prev) => {
      const exists = prev.affectedServices.includes(serviceId);
      return {
        ...prev,
        affectedServices: exists
          ? prev.affectedServices.filter((id) => id !== serviceId)
          : [...prev.affectedServices, serviceId],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.title.trim().length < 3) {
      setError('Incident title must be at least 3 characters.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Incident description must be at least 10 characters.');
      return;
    }
    if (form.affectedServices.length === 0) {
      setError('Select at least one affected microservice.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      severity: form.severity,
      affectedServices: form.affectedServices,
      assignedTo: form.assignedTo ? form.assignedTo : null,
    };

    setSubmitting(true);
    try {
      const saved = isEditing
        ? await updateIncident(initialIncident._id, payload)
        : await createIncident(payload);
      onSaved(saved);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to save incident.'));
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
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <h2 className="text-lg font-semibold text-white">
            {isEditing ? `Edit Incident ${initialIncident.incidentId}` : 'Report New Incident'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-slate-400 hover:text-white"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

          <FormInput
            label="Incident Title"
            name="title"
            required
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g., API Gateway 502 spike in us-east-1"
          />

          <FormInput
            label="Description"
            name="description"
            type="textarea"
            required
            rows={4}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Describe observed impact, symptoms, and affected scope (minimum 10 characters)."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Severity"
              name="severity"
              type="select"
              required
              value={form.severity}
              onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value }))}
              options={INCIDENT_SEVERITIES.map((sev) => ({ value: sev, label: sev }))}
            />

            <FormInput
              label="Assigned Engineer"
              name="assignedTo"
              type="select"
              value={form.assignedTo}
              onChange={(e) => setForm((p) => ({ ...p, assignedTo: e.target.value }))}
              options={[
                { value: '', label: 'Unassigned' },
                ...users.map((u) => ({ value: u.id, label: `${u.name} (${u.role})` })),
              ]}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-200">
              Affected Microservices <span className="text-rose-400">*</span>
            </label>
            {loadingOptions ? (
              <LoadingSpinner label="Loading registered services..." />
            ) : services.length === 0 ? (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                No microservices are registered yet. Ask an ADMIN to register a microservice first.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950 p-3">
                {services.map((svc) => {
                  const checked = form.affectedServices.includes(svc._id);
                  return (
                    <label
                      key={svc._id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-sky-500/50 bg-sky-500/10 text-sky-200'
                          : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleService(svc._id)}
                          className="rounded border-slate-600 bg-slate-900 text-sky-500"
                        />
                        <span className="truncate font-medium">{svc.name}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">{svc.environment}</span>
                    </label>
                  );
                })}
              </div>
            )}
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
              disabled={submitting || services.length === 0}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
