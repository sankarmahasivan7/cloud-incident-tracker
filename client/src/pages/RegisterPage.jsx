import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import AlertBanner from '../components/common/AlertBanner.jsx';
import FormInput from '../components/common/FormInput.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { extractApiErrorMessage } from '../utils/formatters.js';

const PASSWORD_COMPLEXITY_ERROR =
  'Password must be 8–72 characters and include uppercase, lowercase, a number, and a special character.';

const isStrongPassword = (value) =>
  value.length >= 8 &&
  value.length <= 72 &&
  /[A-Z]/.test(value) &&
  /[a-z]/.test(value) &&
  /[0-9]/.test(value) &&
  /[^A-Za-z0-9]/.test(value);

export default function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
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

    if (form.name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }

    if (!isStrongPassword(form.password)) {
      setError(PASSWORD_COMPLEXITY_ERROR);
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Registration failed. Please verify your inputs.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">Create an Engineer account</h2>
        <p className="mt-1 text-xs text-slate-400">
          Public registration assigns the ENGINEER role automatically.
        </p>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />

      <FormInput
        label="Full Name"
        name="name"
        required
        value={form.name}
        onChange={handleChange}
        placeholder="Jane Doe"
      />

      <FormInput
        label="Email Address"
        name="email"
        type="email"
        required
        value={form.email}
        onChange={handleChange}
        placeholder="jane@company.com"
      />

      <FormInput
        label="Password"
        name="password"
        type="password"
        required
        value={form.password}
        onChange={handleChange}
        placeholder="At least 8 characters"
        helperText="Must include uppercase, lowercase, number, and symbol."
      />

      <FormInput
        label="Confirm Password"
        name="confirmPassword"
        type="password"
        required
        value={form.confirmPassword}
        onChange={handleChange}
        placeholder="Re-enter password"
      />

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50 transition-colors"
      >
        {submitting ? 'Creating account...' : 'Register'}
      </button>

      <p className="text-center text-xs text-slate-400">
        Already registered?{' '}
        <Link to="/login" className="font-medium text-sky-400 hover:text-sky-300">
          Sign in
        </Link>
      </p>
    </form>
  );
}
