export default function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.total === 0) {
    return null;
  }

  const { page, totalPages, total, hasPrevPage, hasNextPage } = pagination;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 text-sm text-slate-400">
      <p>
        Showing page <span className="font-medium text-slate-200">{page}</span> of{' '}
        <span className="font-medium text-slate-200">{totalPages || 1}</span> ({total}{' '}
        {total === 1 ? 'record' : 'records'})
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!hasPrevPage}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={!hasNextPage}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Next
        </button>
      </div>
    </div>
  );
}
