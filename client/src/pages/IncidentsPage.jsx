import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AlertBanner from '../components/common/AlertBanner.jsx';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import SeverityBadge from '../components/common/SeverityBadge.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import IncidentFormModal from '../components/incidents/IncidentFormModal.jsx';
import { fetchIncidents } from '../services/incidentService.js';
import { fetchServices } from '../services/serviceRegistryService.js';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/constants.js';
import { extractApiErrorMessage, formatUtcDateTime } from '../utils/formatters.js';

export default function IncidentsPage() {
  const navigate = useNavigate();

  const [filters, setFilters] = useState({
    search: '',
    severity: '',
    status: '',
    service: '',
    page: 1,
    limit: 10,
  });
  const [searchDraft, setSearchDraft] = useState('');
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    fetchServices({ page: 1, limit: 100, sortBy: 'name', sortOrder: 'asc' })
      .then((res) => setServices(res.services || []))
      .catch(() => {});
  }, []);

  const loadIncidents = useCallback(async (query) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchIncidents(query);
      setIncidents(res.incidents || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to fetch incidents.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIncidents(filters);
  }, [filters, loadIncidents]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, search: searchDraft.trim(), page: 1 }));
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const handleReset = () => {
    setSearchDraft('');
    setFilters({ search: '', severity: '', status: '', service: '', page: 1, limit: 10 });
  };

  const columns = [
    {
      key: 'incidentId',
      header: 'ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-sky-400">{row.incidentId}</span>
      ),
    },
    {
      key: 'title',
      header: 'Incident',
      render: (row) => (
        <div>
          <p className="font-medium text-white">{row.title}</p>
          {row.status === 'RESOLVED' && (
            <span
              className={`mt-0.5 inline-block text-[11px] ${
                row.postMortemCompleted ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {row.postMortemCompleted ? 'Post-Mortem Completed' : 'Post-Mortem Pending'}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (row) => <SeverityBadge severity={row.severity} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'affectedServices',
      header: 'Services',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {(row.affectedServices || []).map((svc) => (
            <span
              key={svc._id}
              className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-200"
            >
              {svc.name}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'assignedTo',
      header: 'Assignee',
      render: (row) => (
        <span className="text-xs text-slate-300">{row.assignedTo?.name || 'Unassigned'}</span>
      ),
    },
    {
      key: 'detectedAt',
      header: 'Detected',
      render: (row) => (
        <span className="text-xs text-slate-400">{formatUtcDateTime(row.detectedAt)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Production Incidents</h2>
          <p className="text-xs text-slate-400">
            Track, filter, and triage production incidents across registered microservices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 transition-colors"
        >
          + New Incident
        </button>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Search by title or INC-ID..."
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none lg:col-span-2"
          />

          <select
            value={filters.severity}
            onChange={(e) => handleFilterChange('severity', e.target.value)}
            aria-label="Filter by severity"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          >
            <option value="">All Severities</option>
            {INCIDENT_SEVERITIES.map((sev) => (
              <option key={sev} value={sev}>
                {sev}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {Object.values(INCIDENT_STATUSES).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={filters.service}
            onChange={(e) => handleFilterChange('service', e.target.value)}
            aria-label="Filter by microservice"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          >
            <option value="">All Microservices</option>
            {services.map((svc) => (
              <option key={svc._id} value={svc._id}>
                {svc.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 lg:col-span-5">
            <button
              type="submit"
              className="rounded-lg bg-slate-800 border border-slate-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              Search
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white"
            >
              Reset Filters
            </button>
          </div>
        </form>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

      <DataTable
        columns={columns}
        data={incidents}
        loading={loading}
        onRowClick={(row) => navigate(`/incidents/${row._id}`)}
        emptyTitle="No incidents match your filters"
        emptyDescription="Create a new incident or clear active filters to see all incidents."
      />

      <Pagination
        pagination={pagination}
        onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
      />

      <IncidentFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={(created) => {
          setCreateOpen(false);
          navigate(`/incidents/${created._id}`);
        }}
      />
    </div>
  );
}
