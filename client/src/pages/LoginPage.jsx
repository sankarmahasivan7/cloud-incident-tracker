import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AlertBanner from '../components/common/AlertBanner.jsx';
import FormInput from '../components/common/FormInput.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { extractApiErrorMessage } from '../utils/formatters.js';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.email.trim() || !form.password) {
      setError('Email and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      await login({
        email: form.email.trim(),
        password: form.password,
      });
      const destination = location.state?.from?.pathname || '/dashboard';
      navigate(destination, { replace: true });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Login failed. Please check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">Sign in to your account</h2>
        <p className="mt-1 text-xs text-slate-400">
          Use your engineering or administrator credentials.
        </p>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

      <FormInput
        label="Email Address"
        name="email"
        type="email"
        required
        value={form.email}
        onChange={handleChange}
        placeholder="engineer@company.com"
      />

      <FormInput
        label="Password"
        name="password"
        type="password"
        required
        value={form.password}
        onChange={handleChange}
        placeholder="Enter your password"
      />

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50 transition-colors"
      >
        {submitting ? 'Signing in...' : 'Sign In'}
      </button>

      <p className="text-center text-xs text-slate-400">
        Need an engineer account?{' '}
        <Link to="/register" className="font-medium text-sky-400 hover:text-sky-300">
          Register here
        </Link>
      </p>
    </form>
  );
}
