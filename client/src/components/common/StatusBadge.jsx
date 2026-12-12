const STATUS_STYLES = {
  INVESTIGATING: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  MITIGATED: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  RESOLVED: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
};

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status] || 'border-slate-700 bg-slate-800 text-slate-300'}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status || 'UNKNOWN'}
    </span>
  );
}
