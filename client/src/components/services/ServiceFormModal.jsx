import { useEffect, useState } from 'react';
import AlertBanner from '../common/AlertBanner.jsx';
import FormInput from '../common/FormInput.jsx';
import { createService, updateService } from '../../services/serviceRegistryService.js';
import { SERVICE_ENVIRONMENTS } from '../../utils/constants.js';
import { extractApiErrorMessage } from '../../utils/formatters.js';

export default function ServiceFormModal({ open, initialService = null, onClose, onSaved }) {
  const isEditing = Boolean(initialService);

  const [form, setForm] = useState({
    name: '',
    description: '',
    environment: 'PRODUCTION',
    owner: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      return;
    }
    setError('');
    if (initialService) {
      setForm({
        name: initialService.name || '',
        description: initialService.description || '',
        environment: initialService.environment || 'PRODUCTION',
        owner: initialService.owner || '',
      });
    } else {
      setForm({
        name: '',
        description: '',
        environment: 'PRODUCTION',
        owner: '',
      });
    }
  }, [open, initialService]);

  if (!open) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.name.trim().length < 2) {
      setError('Service name must be at least 2 characters.');
      return;
    }
    if (form.description.trim().length < 5) {
      setError('Service description must be at least 5 characters.');
      return;
    }
    if (form.owner.trim().length < 2) {
      setError('Service owner must be at least 2 characters.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      environment: form.environment,
      owner: form.owner.trim(),
    };

    setSubmitting(true);
    try {
      const saved = isEditing
        ? await updateService(initialService._id, payload)
        : await createService(payload);
      onSaved(saved);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to save microservice.'));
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
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <h2 className="text-lg font-semibold text-white">
            {isEditing ? `Edit Service: ${initialService.name}` : 'Register Microservice'}
          </h2>
          <button type="button" onClick={onClose} className="text-sm text-slate-400 hover:text-white">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

          <FormInput
            label="Service Name"
            name="name"
            required
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g., api-gateway"
          />

          <FormInput
            label="Description"
            name="description"
            type="textarea"
            rows={3}
            required
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Describe what this microservice handles in production."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Environment"
              name="environment"
              type="select"
              required
              value={form.environment}
              onChange={(e) => setForm((p) => ({ ...p, environment: e.target.value }))}
              options={SERVICE_ENVIRONMENTS.map((env) => ({ value: env, label: env }))}
            />

            <FormInput
              label="Owner Team / Lead"
              name="owner"
              required
              value={form.owner}
              onChange={(e) => setForm((p) => ({ ...p, owner: e.target.value }))}
              placeholder="e.g., Platform SRE"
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
              disabled={submitting}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Service' : 'Register Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
