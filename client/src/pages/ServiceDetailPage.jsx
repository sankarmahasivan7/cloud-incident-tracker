import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../components/common/AlertBanner.jsx';
import DataTable from '../components/common/DataTable.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import Pagination from '../components/common/Pagination.jsx';
import SeverityBadge from '../components/common/SeverityBadge.jsx';
import StatCard from '../components/common/StatCard.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import {
  fetchServiceById,
  fetchServiceIncidents,
} from '../services/serviceRegistryService.js';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/constants.js';
import { extractApiErrorMessage, formatUtcDateTime } from '../utils/formatters.js';

export default function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [service, setService] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [query, setQuery] = useState({
    severity: '',
    status: '',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  });

  const [loadingService, setLoadingService] = useState(true);
  const [loadingIncidents, setLoadingIncidents] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadService = async () => {
      setLoadingService(true);
      setError('');
      try {
        const data = await fetchServiceById(id);
        if (active) setService(data);
      } catch (err) {
        if (active) setError(extractApiErrorMessage(err, 'Failed to load service details.'));
      } finally {
        if (active) setLoadingService(false);
      }
    };
    loadService();
    return () => {
      active = false;
    };
  }, [id]);

  const loadIncidents = useCallback(
    async (params) => {
      setLoadingIncidents(true);
      try {
        const res = await fetchServiceIncidents(id, params);
        setIncidents(res.incidents || []);
        setPagination(res.pagination || null);
      } catch (err) {
        setError(extractApiErrorMessage(err, 'Failed to load service incidents.'));
      } finally {
        setLoadingIncidents(false);
      }
    },
    [id]
  );

  useEffect(() => {
    loadIncidents(query);
  }, [query, loadIncidents]);

  if (loadingService) {
    return <LoadingSpinner label="Loading microservice impact metrics..." />;
  }

  if (!service) {
    return (
      <div className="space-y-4">
        <AlertBanner variant="error" message={error || 'Service not found.'} />
        <Link to="/services" className="text-sm text-sky-400 hover:text-sky-300">
          ← Back to Services
        </Link>
      </div>
    );
  }

  const impact = service.impact || {};

  const columns = [
    {
      key: 'incidentId',
      header: 'Incident ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-sky-400">{row.incidentId}</span>
      ),
    },
    {
      key: 'title',
      header: 'Title',
      render: (row) => <span className="font-medium text-white">{row.title}</span>,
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
      key: 'detectedAt',
      header: 'Detected At',
      render: (row) => (
        <span className="text-xs text-slate-400">{formatUtcDateTime(row.detectedAt)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Link to="/services" className="inline-block text-xs font-medium text-sky-400 hover:text-sky-300">
        ← Back to Services
      </Link>

      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold text-white">{service.name}</h2>
          <span className="rounded border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-200">
            {service.environment}
          </span>
        </div>
        <p className="text-sm text-slate-300">{service.description}</p>
        <p className="text-xs text-slate-400">
          Owner: <span className="text-slate-200 font-medium">{service.owner}</span> • Registered{' '}
          {formatUtcDateTime(service.createdAt)}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Incidents" value={impact.totalIncidents ?? 0} />
        <StatCard label="Active Incidents" value={impact.activeIncidents ?? 0} accent="amber" />
        <StatCard label="Resolved Incidents" value={impact.resolvedIncidents ?? 0} accent="emerald" />
        <StatCard label="Critical (SEV-1)" value={impact.criticalIncidents ?? 0} accent="rose" />
      </div>

      {impact.mostRecentIncident && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">Most Recent Incident</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-sky-400">
                {impact.mostRecentIncident.incidentId}
              </span>
              <span className="text-sm font-medium text-white">
                {impact.mostRecentIncident.title}
              </span>
              <SeverityBadge severity={impact.mostRecentIncident.severity} />
              <StatusBadge status={impact.mostRecentIncident.status} />
            </div>
          </div>
          <Link
            to={`/incidents/${impact.mostRecentIncident._id}`}
            className="text-xs font-semibold text-sky-400 hover:text-sky-300 shrink-0"
          >
            Inspect Incident →
          </Link>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">Service Incident History</h3>
          <div className="flex flex-wrap gap-2">
            <select
              value={query.severity}
              onChange={(e) => setQuery((p) => ({ ...p, severity: e.target.value, page: 1 }))}
              aria-label="Filter service incidents by severity"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            >
              <option value="">All Severities</option>
              {INCIDENT_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>

            <select
              value={query.status}
              onChange={(e) => setQuery((p) => ({ ...p, status: e.target.value, page: 1 }))}
              aria-label="Filter service incidents by status"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            >
              <option value="">All Statuses</option>
              {Object.values(INCIDENT_STATUSES).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={query.sortOrder}
              onChange={(e) => setQuery((p) => ({ ...p, sortOrder: e.target.value, page: 1 }))}
              aria-label="Sort by detection date"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            >
              <option value="desc">Newest Detected</option>
              <option value="asc">Oldest Detected</option>
            </select>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={incidents}
          loading={loadingIncidents}
          onRowClick={(row) => navigate(`/incidents/${row._id}`)}
          emptyTitle="No incidents recorded for this service"
          emptyDescription="No incidents match the selected severity/status filters."
        />

        <Pagination
          pagination={pagination}
          onPageChange={(nextPage) => setQuery((p) => ({ ...p, page: nextPage }))}
        />
      </div>
    </div>
  );
}
