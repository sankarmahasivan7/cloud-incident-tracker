const ACCENT_STYLES = {
  sky: 'text-sky-400',
  rose: 'text-rose-400',
  amber: 'text-amber-400',
  emerald: 'text-emerald-400',
  slate: 'text-slate-100',
};

export default function StatCard({ label, value, subtitle, accent = 'slate' }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-2 text-2xl font-bold tracking-tight ${ACCENT_STYLES[accent] || ACCENT_STYLES.slate}`}>
        {value}
      </p>
      {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
    </div>
  );
}
