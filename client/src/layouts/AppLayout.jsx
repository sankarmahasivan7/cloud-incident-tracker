/**
 * Top-level shell layout for the application.
 */
export default function AppLayout({ children }) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="max-w-5xl mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-white">
              Cloud Incident &amp; Post-Mortem Tracker
            </h1>
            <p className="text-xs text-slate-400">
              From Production Failure to Actionable Engineering Insights
            </p>
          </div>
          <span className="inline-flex items-center self-start sm:self-auto rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
            Stage 1: Architecture Setup
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10">{children}</main>
    </div>
  );
}
