import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AlertBanner from '../components/common/AlertBanner.jsx';
import DataTable from '../components/common/DataTable.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import SeverityBadge from '../components/common/SeverityBadge.jsx';
import StatCard from '../components/common/StatCard.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import {
  fetchDashboardAnalytics,
  fetchIncidentTrends,
  fetchServiceAnalytics,
  fetchSeverityAnalytics,
} from '../services/analyticsService.js';
import {
  extractApiErrorMessage,
  formatMttrMinutes,
  formatUtcDateTime,
} from '../utils/formatters.js';

const STATUS_COLORS = {
  INVESTIGATING: '#f43f5e',
  MITIGATED: '#38bdf8',
  RESOLVED: '#10b981',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#0f172a',
  borderColor: '#334155',
  borderRadius: '0.5rem',
  color: '#f1f5f9',
  fontSize: '12px',
};

export default function DashboardPage() {
  const navigate = useNavigate();

  const [filters, setFilters] = useState({ startDate: '', endDate: '' });
  const [appliedFilters, setAppliedFilters] = useState({});
  const [dashboard, setDashboard] = useState(null);
  const [severityStats, setSeverityStats] = useState([]);
  const [trends, setTrends] = useState([]);
  const [serviceStats, setServiceStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const [dashData, sevData, trendData, svcData] = await Promise.all([
        fetchDashboardAnalytics(activeFilters),
        fetchSeverityAnalytics(activeFilters),
        fetchIncidentTrends(activeFilters),
        fetchServiceAnalytics(activeFilters),
      ]);
      setDashboard(dashData);
      setSeverityStats(sevData.breakdown || []);
      setTrends(trendData.trends || []);
      setServiceStats(svcData.services || []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load dashboard analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(appliedFilters);
  }, [appliedFilters, loadAnalytics]);

  const handleApplyFilters = (e) => {
    e.preventDefault();
    setAppliedFilters({
      startDate: filters.startDate || undefined,
      endDate: filters.endDate || undefined,
    });
  };

  const handleResetFilters = () => {
    setFilters({ startDate: '', endDate: '' });
    setAppliedFilters({});
  };

  const summary = dashboard?.summary || {};
  const statusDistribution = dashboard?.statusDistribution || [];
  const recentIncidents = dashboard?.recentIncidents || [];
  const hasAnyStatusData = statusDistribution.some((item) => item.count > 0);
  const hasAnySeverityData = severityStats.some((item) => item.totalIncidents > 0);

  const recentColumns = [
    {
      key: 'incidentId',
      header: 'Incident ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-sky-400">
          {row.incidentId}
        </span>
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

  const serviceColumns = [
    {
      key: 'name',
      header: 'Microservice',
      render: (row) => (
        <div>
          <p className="font-medium text-white">{row.name}</p>
          <p className="text-xs text-slate-400">{row.environment}</p>
        </div>
      ),
    },
    {
      key: 'totalIncidents',
      header: 'Total',
      render: (row) => <span className="font-semibold text-slate-100">{row.totalIncidents}</span>,
    },
    {
      key: 'activeIncidents',
      header: 'Active',
      render: (row) => <span className="text-amber-300">{row.activeIncidents}</span>,
    },
    {
      key: 'resolvedIncidents',
      header: 'Resolved',
      render: (row) => <span className="text-emerald-300">{row.resolvedIncidents}</span>,
    },
    {
      key: 'criticalIncidents',
      header: 'SEV-1',
      render: (row) => <span className="text-rose-300">{row.criticalIncidents}</span>,
    },
    {
      key: 'averageResolutionMinutes',
      header: 'Avg Resolution',
      render: (row) => (
        <span className="text-slate-300">
          {formatMttrMinutes(row.averageResolutionMinutes)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Analytics Date Window (UTC)</h2>
          <p className="text-xs text-slate-400">
            Filter operational KPIs, MTTR, and trends across production incidents.
          </p>
        </div>

        <form onSubmit={handleApplyFilters} className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="dash-start-date" className="block text-xs text-slate-400 mb-1">
              Start Date
            </label>
            <input
              id="dash-start-date"
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="dash-end-date" className="block text-xs text-slate-400 mb-1">
              End Date
            </label>
            <input
              id="dash-end-date"
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={handleResetFilters}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            Reset
          </button>
        </form>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingSpinner label="Aggregating operational metrics..." />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard
              label="Total Incidents"
              value={summary.totalIncidents ?? 0}
              subtitle="Recorded in range"
            />
            <StatCard
              label="Active Incidents"
              value={summary.activeIncidents ?? 0}
              subtitle={`${summary.investigatingIncidents ?? 0} investigating • ${summary.mitigatedIncidents ?? 0} mitigated`}
              accent="amber"
            />
            <StatCard
              label="Resolved Incidents"
              value={summary.resolvedIncidents ?? 0}
              subtitle="Completed lifecycle"
              accent="emerald"
            />
            <StatCard
              label="Critical (SEV-1)"
              value={summary.criticalIncidents ?? 0}
              subtitle="Highest severity"
              accent="rose"
            />
            <StatCard
              label="Average MTTR"
              value={formatMttrMinutes(summary.overallMttrMinutes)}
              subtitle={`${summary.mttrSampleCount ?? 0} resolved samples`}
              accent="sky"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
              <h3 className="text-sm font-semibold text-white">Incident Status Distribution</h3>
              <p className="text-xs text-slate-400 mb-4">
                Breakdown across INVESTIGATING, MITIGATED, and RESOLVED
              </p>
              {!hasAnyStatusData ? (
                <EmptyState
                  title="No incident status data"
                  description="Status distribution appears once incidents match the selected range."
                />
              ) : (
                <div className="h-64 min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                    <PieChart>
                      <Pie
                        data={statusDistribution.filter((s) => s.count > 0)}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                      >
                        {statusDistribution
                          .filter((s) => s.count > 0)
                          .map((entry) => (
                            <Cell
                              key={entry.status}
                              fill={STATUS_COLORS[entry.status] || '#64748b'}
                            />
                          ))}
                      </Pie>
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(value, name, item) => [
                          `${value} (${item.payload.percentage}%)`,
                          name,
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
              <h3 className="text-sm font-semibold text-white">Severity Distribution</h3>
              <p className="text-xs text-slate-400 mb-4">
                Active vs resolved incidents by severity level
              </p>
              {!hasAnySeverityData ? (
                <EmptyState
                  title="No severity data"
                  description="Severity distribution appears once incidents are recorded."
                />
              ) : (
                <div className="h-64 min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                    <BarChart data={severityStats}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="severity" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar
                        dataKey="activeIncidents"
                        name="Active"
                        stackId="a"
                        fill="#f59e0b"
                        radius={[0, 0, 0, 0]}
                      />
                      <Bar
                        dataKey="resolvedIncidents"
                        name="Resolved"
                        stackId="a"
                        fill="#10b981"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <h3 className="text-sm font-semibold text-white">Incident Trends Over Time (UTC)</h3>
            <p className="text-xs text-slate-400 mb-4">
              Daily incident creation, resolution, and active volumes
            </p>
            {trends.length === 0 ? (
              <EmptyState
                title="No incident trends for this window"
                description="No incidents were detected in the selected UTC date range."
              />
            ) : (
              <div className="h-72 min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                  <LineChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="totalIncidents"
                      name="Total"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="resolvedIncidents"
                      name="Resolved"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="activeIncidents"
                      name="Active"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Service-Wise Incident Statistics</h3>
              <p className="text-xs text-slate-400">
                Click any microservice row to inspect its incident history and impact profile.
              </p>
            </div>
            <DataTable
              columns={serviceColumns}
              data={serviceStats}
              rowKey={(row) => row.serviceId}
              onRowClick={(row) => navigate(`/services/${row.serviceId}`)}
              emptyTitle="No registered microservices"
              emptyDescription="Microservices registered in the platform will appear here."
            />
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Recent Incidents</h3>
              <p className="text-xs text-slate-400">
                Latest incidents sorted by detection time. Click a row for details and timeline.
              </p>
            </div>
            <DataTable
              columns={recentColumns}
              data={recentIncidents}
              onRowClick={(row) => navigate(`/incidents/${row._id}`)}
              emptyTitle="No recent incidents"
              emptyDescription="Create an incident to begin tracking operational reliability."
            />
          </div>
        </>
      )}
    </div>
  );
}
