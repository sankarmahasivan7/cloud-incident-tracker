import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AlertBanner from '../components/common/AlertBanner.jsx';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import SeverityBadge from '../components/common/SeverityBadge.jsx';
import PostMortemFormModal from '../components/postmortems/PostMortemFormModal.jsx';
import { fetchPostMortems } from '../services/postMortemService.js';
import { extractApiErrorMessage, formatUtcDateTime } from '../utils/formatters.js';

export default function PostMortemsPage() {
  const navigate = useNavigate();

  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    page: 1,
    limit: 10,
  });
  const [dateDraft, setDateDraft] = useState({ startDate: '', endDate: '' });
  const [postMortems, setPostMortems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const loadPostMortems = useCallback(async (query) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchPostMortems(query);
      setPostMortems(res.postMortems || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to fetch post-mortem reports.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPostMortems(filters);
  }, [filters, loadPostMortems]);

  const handleApplyDates = (e) => {
    e.preventDefault();
    setFilters((prev) => ({
      ...prev,
      startDate: dateDraft.startDate,
      endDate: dateDraft.endDate,
      page: 1,
    }));
  };

  const handleReset = () => {
    setDateDraft({ startDate: '', endDate: '' });
    setFilters({ startDate: '', endDate: '', page: 1, limit: 10 });
  };

  const columns = [
    {
      key: 'incidentId',
      header: 'Incident',
      render: (row) => (
        <div>
          <span className="font-mono text-xs font-semibold text-sky-400">
            {row.incident?.incidentId || '—'}
          </span>
          <p className="text-xs text-slate-400 line-clamp-1">{row.incident?.title}</p>
        </div>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (row) => <SeverityBadge severity={row.incident?.severity} />,
    },
    {
      key: 'summary',
      header: 'Summary',
      render: (row) => <p className="text-sm text-slate-200 line-clamp-2 max-w-md">{row.summary}</p>,
    },
    {
      key: 'createdBy',
      header: 'Author',
      render: (row) => (
        <span className="text-xs text-slate-300">{row.createdBy?.name || 'Unknown'}</span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (row) => (
        <span className="text-xs text-slate-400">{formatUtcDateTime(row.createdAt)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Post-Mortem Reports</h2>
          <p className="text-xs text-slate-400">
            Blameless engineering analyses documented for resolved production incidents.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500"
        >
          + Create Post-Mortem
        </button>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <form onSubmit={handleApplyDates} className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="pm-start" className="block text-xs text-slate-400 mb-1">
              From Date (UTC)
            </label>
            <input
              id="pm-start"
              type="date"
              value={dateDraft.startDate}
              onChange={(e) => setDateDraft((p) => ({ ...p, startDate: e.target.value }))}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="pm-end" className="block text-xs text-slate-400 mb-1">
              To Date (UTC)
            </label>
            <input
              id="pm-end"
              type="date"
              value={dateDraft.endDate}
              onChange={(e) => setDateDraft((p) => ({ ...p, endDate: e.target.value }))}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-800 border border-slate-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
          >
            Filter
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg border border-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white"
          >
            Reset
          </button>
        </form>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

      <DataTable
        columns={columns}
        data={postMortems}
        loading={loading}
        onRowClick={(row) => navigate(`/postmortems/${row._id}`)}
        emptyTitle="No post-mortem reports found"
        emptyDescription="Resolve an incident first, then document its root cause and preventive actions."
      />

      <Pagination
        pagination={pagination}
        onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
      />

      <PostMortemFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={(created) => {
          setCreateOpen(false);
          navigate(`/postmortems/${created._id}`);
        }}
      />
    </div>
  );
}
