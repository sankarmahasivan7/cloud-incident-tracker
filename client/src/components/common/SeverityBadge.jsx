const SEVERITY_STYLES = {
  'SEV-1': 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  'SEV-2': 'border-orange-500/40 bg-orange-500/15 text-orange-300',
  'SEV-3': 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  'SEV-4': 'border-slate-600 bg-slate-800 text-slate-300',
};

export default function SeverityBadge({ severity }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tracking-wide ${SEVERITY_STYLES[severity] || SEVERITY_STYLES['SEV-4']}`}
    >
      {severity || 'UNKNOWN'}
    </span>
  );
}
