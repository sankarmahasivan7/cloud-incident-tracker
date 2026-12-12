import { Outlet } from 'react-router-dom';

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center">
          <p className="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
            Frigga Cloud Operations
          </p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">
            Cloud Incident &amp; Post-Mortem Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            From Production Failure to Actionable Engineering Insights.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 shadow-xl">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
