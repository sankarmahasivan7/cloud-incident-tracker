export default function LoadingSpinner({ label = 'Loading...', fullScreen = false }) {
  const wrapperClass = fullScreen
    ? 'min-h-screen flex flex-col items-center justify-center bg-slate-950 text-slate-300 gap-3'
    : 'py-10 flex flex-col items-center justify-center text-slate-400 gap-2.5';

  return (
    <div className={wrapperClass} role="status" aria-live="polite">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-700 border-t-sky-500" />
      {label && <p className="text-sm">{label}</p>}
    </div>
  );
}
