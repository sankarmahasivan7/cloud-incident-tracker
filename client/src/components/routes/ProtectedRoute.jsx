import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import LoadingSpinner from '../common/LoadingSpinner.jsx';
import { useAuth } from '../../hooks/useAuth.js';

export default function ProtectedRoute({ allowedRoles = null }) {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner fullScreen label="Verifying session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(user?.role)) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-center max-w-lg mx-auto mt-10">
        <h2 className="text-lg font-semibold text-rose-200">Access Denied (403)</h2>
        <p className="mt-2 text-sm text-rose-300">
          Your account role ({user?.role}) does not have permission to access this area.
        </p>
        <Link
          to="/dashboard"
          className="mt-4 inline-flex items-center rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return <Outlet />;
}
