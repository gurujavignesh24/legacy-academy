import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Shield,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Password reset modal state
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetSubmitted, setResetSubmitted] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (!identifier.trim() || !password) {
      setError('Please enter your email or mobile number and password.');
      return;
    }

    setIsSubmitting(true);
    const result = await login({ identifier, password });
    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error || 'Unable to sign in.');
      return;
    }

    if (result.role === 'ADMIN') {
      navigate('/admin/dashboard', { replace: true });
    } else {
      navigate('/parent/dashboard', { replace: true });
    }
  };

  const handleResetRequest = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!resetIdentifier.trim()) return;
    setResetSubmitted(true);
  };

  const closeResetModal = () => {
    setShowResetModal(false);
    setResetIdentifier('');
    setResetSubmitted(false);
  };

  return (
    <div className="min-h-screen bg-legacy-bg flex flex-col justify-center items-center px-4 py-8">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        {/* Brand Header */}
        <div className="text-center">
          <div className="mx-auto w-20 h-20 rounded-full overflow-hidden border-2 border-legacy-black bg-black mb-4 flex items-center justify-center">
            <img
              src="/legacy-logo.jpeg"
              alt="LEGACY Martial Arts Academy Logo"
              className="w-full h-full object-cover"
            />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-legacy-black">
            LEGACY
          </h1>
          <p className="text-sm font-medium text-legacy-muted mt-1">
            Martial Arts Academy Management System
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-legacy-red" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="identifier"
              className="block text-sm font-semibold text-legacy-black mb-1.5"
            >
              Email or Mobile Number
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder="Enter email or 10-digit mobile"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-gray-300 bg-white text-sm text-legacy-black placeholder:text-gray-400 focus:outline-none focus:border-legacy-black focus:ring-2 focus:ring-legacy-black/10"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="password"
                className="block text-sm font-semibold text-legacy-black"
              >
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowResetModal(true)}
                className="text-xs font-semibold text-legacy-red hover:text-legacy-red-hover cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 pl-10 pr-11 rounded-lg border border-gray-300 bg-white text-sm text-legacy-black placeholder:text-gray-400 focus:outline-none focus:border-legacy-black focus:ring-2 focus:ring-legacy-black/10"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-legacy-black p-1 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-11 mt-2 rounded-lg bg-legacy-black text-white text-sm font-semibold hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-legacy-red focus:ring-offset-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {/* Security Notice */}
        <div className="mt-6 pt-5 border-t border-gray-100 flex items-center justify-center gap-2 text-xs text-legacy-muted">
          <Shield className="w-3.5 h-3.5 text-legacy-black shrink-0" />
          <span>Authorized Academy Instructor &amp; Parent Portal</span>
        </div>

        {/* Development Preview Helper (Removed before production deployment) */}
        <div className="mt-4 rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-legacy-muted space-y-1">
          <p className="font-semibold text-legacy-black">
            Phase 4 Preview Credentials:
          </p>
          <p>
            <strong>Admin:</strong> admin@legacy.com / Admin@123
          </p>
          <p>
            <strong>Parent:</strong> parent@legacy.com (or 9876543210) /
            Parent@123
          </p>
        </div>
      </div>

      {/* Password Reset Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-legacy-black">
                Reset Password
              </h2>
              <button
                type="button"
                onClick={closeResetModal}
                aria-label="Close reset dialog"
                className="p-1 text-gray-400 hover:text-legacy-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {resetSubmitted ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-lg bg-green-50 border border-green-200 p-3 text-sm text-green-800">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-green-600" />
                  <span>
                    If an account exists for <strong>{resetIdentifier}</strong>,
                    password reset instructions will be sent. Parents can also
                    contact the academy instructor directly for instant reset.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeResetModal}
                  className="w-full h-11 rounded-lg bg-legacy-black text-white text-sm font-semibold hover:bg-gray-800 cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetRequest} className="space-y-4">
                <p className="text-sm text-legacy-muted">
                  Enter your registered email address or mobile number to
                  request a password reset.
                </p>
                <input
                  type="text"
                  required
                  placeholder="Registered email or mobile number"
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={closeResetModal}
                    className="flex-1 h-11 rounded-lg border border-gray-300 text-sm font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 h-11 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover cursor-pointer"
                  >
                    Send Request
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}