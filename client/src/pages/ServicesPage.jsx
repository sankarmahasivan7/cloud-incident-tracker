import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AlertBanner from '../components/common/AlertBanner.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import ServiceFormModal from '../components/services/ServiceFormModal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { deleteService, fetchServices } from '../services/serviceRegistryService.js';
import { SERVICE_ENVIRONMENTS } from '../utils/constants.js';
import { extractApiErrorMessage } from '../utils/formatters.js';

export default function ServicesPage() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();

  const [filters, setFilters] = useState({
    search: '',
    environment: '',
    page: 1,
    limit: 10,
  });
  const [searchDraft, setSearchDraft] = useState('');
  const [services, setServices] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadServices = useCallback(async (query) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchServices(query);
      setServices(res.services || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load microservices.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices(filters);
  }, [filters, loadServices]);

  const handleSearch = (e) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, search: searchDraft.trim(), page: 1 }));
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setSuccessMsg('');
    try {
      await deleteService(deleteTarget._id);
      setSuccessMsg(`Deleted service "${deleteTarget.name}".`);
      setDeleteTarget(null);
      await loadServices(filters);
    } catch (err) {
      setDeleteTarget(null);
      setError(extractApiErrorMessage(err, 'Unable to delete service.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Microservice',
      render: (row) => (
        <div>
          <p className="font-semibold text-white">{row.name}</p>
          <p className="text-xs text-slate-400 line-clamp-1">{row.description}</p>
        </div>
      ),
    },
    {
      key: 'environment',
      header: 'Environment',
      render: (row) => (
        <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-200">
          {row.environment}
        </span>
      ),
    },
    {
      key: 'owner',
      header: 'Owner',
      render: (row) => <span className="text-slate-300">{row.owner}</span>,
    },
    {
      key: 'impact',
      header: 'Incident Impact',
      render: (row) => (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="text-slate-200 font-medium">
            Total: {row.impact?.totalIncidents ?? 0}
          </span>
          <span className="text-amber-300">Active: {row.impact?.activeIncidents ?? 0}</span>
          <span className="text-rose-300">SEV-1: {row.impact?.criticalIncidents ?? 0}</span>
        </div>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            header: 'Actions',
            headerClassName: 'text-right',
            cellClassName: 'text-right',
            render: (row) => (
              <div
                className="inline-flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => {
                    setEditingService(row);
                    setModalOpen(true);
                  }}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(row)}
                  className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/20"
                >
                  Delete
                </button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Microservice Registry</h2>
          <p className="text-xs text-slate-400">
            View registered cloud services, incident impact counts, and ownership details.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setEditingService(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500"
          >
            + Register Service
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Search services by name..."
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />

          <select
            value={filters.environment}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, environment: e.target.value, page: 1 }))
            }
            aria-label="Filter by environment"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          >
            <option value="">All Environments</option>
            {SERVICE_ENVIRONMENTS.map((env) => (
              <option key={env} value={env}>
                {env}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="rounded-lg bg-slate-800 border border-slate-700 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Search
          </button>
        </form>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner variant="success" message={successMsg} onDismiss={() => setSuccessMsg('')} />

      <DataTable
        columns={columns}
        data={services}
        loading={loading}
        onRowClick={(row) => navigate(`/services/${row._id}`)}
        emptyTitle="No microservices registered"
        emptyDescription={
          isAdmin
            ? 'Register your first microservice to associate incidents with it.'
            : 'Ask an administrator to register microservices.'
        }
      />

      <Pagination
        pagination={pagination}
        onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
      />

      <ServiceFormModal
        open={modalOpen}
        initialService={editingService}
        onClose={() => {
          setModalOpen(false);
          setEditingService(null);
        }}
        onSaved={async (saved) => {
          setModalOpen(false);
          setSuccessMsg(
            editingService
              ? `Updated service "${saved?.name || editingService.name}".`
              : `Registered service "${saved?.name || 'new microservice'}".`
          );
          setEditingService(null);
          await loadServices(filters);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        variant="danger"
        loading={deleting}
        title={`Delete Service "${deleteTarget?.name}"?`}
        description="Services referenced by any historical or active incident cannot be deleted to preserve audit integrity."
        confirmLabel="Delete Service"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
