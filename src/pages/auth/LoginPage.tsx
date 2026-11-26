import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';
import { api, ApiError } from '../../services/api';
import { resolvePostLoginPath } from '../../utils/authSession';
import { validateLogin, type ValidationErrors } from '../../utils/validation';
import { FormField, INPUT_CLASS, INPUT_ERROR_CLASS } from '../../components/common/FormField';
import { BrandLogo } from '../../components/common/BrandLogo';

interface LoginRouteState {
  from?: string;
  reason?: string;
}

export function LoginPage() {
  const {
    signIn,
    bootstrapSuperAdmin,
    authHealth,
    refreshData,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
  } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = (location.state as LoginRouteState | null) ?? null;
  const authNotice = routeState?.reason || sessionExpiredNotice;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<ValidationErrors<'email' | 'password'>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retryingConnection, setRetryingConnection] = useState(false);

  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [showBootstrap, setShowBootstrap] = useState(false);
  const [bootstrapName, setBootstrapName] = useState('');
  const [bootstrapEmail, setBootstrapEmail] = useState('');
  const [bootstrapPassword, setBootstrapPassword] = useState('');
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  const dbConnected = authHealth?.database.status === 'connected';

  useEffect(() => {
    if (!dbConnected) {
      setNeedsBootstrap(false);
      return;
    }
    api
      .getBootstrapStatus()
      .then((res) => setNeedsBootstrap(res.needsBootstrap))
      .catch(() => setNeedsBootstrap(false));
  }, [dbConnected]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setServerError(null);
    const validationErrors = validateLogin({ email, password });
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const authenticatedRole = await signIn(email.trim(), password);
      clearSessionExpiredNotice();
      navigate(resolvePostLoginPath(authenticatedRole, routeState?.from), { replace: true });
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : 'Unable to sign in. Please verify your email and password and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBootstrap = async (event: React.FormEvent) => {
    event.preventDefault();
    setBootstrapError(null);
    if (bootstrapName.trim().length < 3) {
      setBootstrapError('Enter a full name (at least 3 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bootstrapEmail.trim())) {
      setBootstrapError('Enter a valid email address.');
      return;
    }
    if (bootstrapPassword.length < 8) {
      setBootstrapError('Password must be at least 8 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const role = await bootstrapSuperAdmin({
        name: bootstrapName.trim(),
        email: bootstrapEmail.trim(),
        password: bootstrapPassword,
      });
      clearSessionExpiredNotice();
      navigate(resolvePostLoginPath(role, routeState?.from), { replace: true });
    } catch (error) {
      setBootstrapError(
        error instanceof ApiError ? error.message : 'Unable to create the administrator account.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Institutional Summary Column */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#0F294A] text-white p-8 sm:p-12 flex-col justify-between">
        <div>
          <BrandLogo variant="light" size="lg" showTagline />

          <h1 className="mt-10 text-3xl font-bold tracking-tight leading-tight [text-wrap:balance]">
            Academic Digital Library Platform
          </h1>
          <p className="mt-4 text-sm text-sky-100/90 leading-relaxed max-w-md">
            Centralized e-library platform built for colleges and universities. Each institution
            manages its own academic catalog, student access, and campus announcements in a
            dedicated workspace.
          </p>

          <div className="mt-10 space-y-5 border-t border-white/15 pt-8">
            <div>
              <h2 className="text-sm font-semibold text-white">01. Platform Administration</h2>
              <p className="mt-1 text-xs text-sky-100/80 leading-relaxed">
                Onboard partner colleges, manage institutional storage allocations, oversee user
                roles, and review platform-wide catalog metrics.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">02. College Librarian Portal</h2>
              <p className="mt-1 text-xs text-sky-100/80 leading-relaxed">
                Upload syllabus textbooks, approve student registrations, and publish department
                notices for your campus community.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">03. Student Reading Workspace</h2>
              <p className="mt-1 text-xs text-sky-100/80 leading-relaxed">
                Search textbooks by department or ISBN, read course documents online, save
                bookmarks with revision notes, and track semester reading progress.
              </p>
            </div>
          </div>
        </div>

        <p className="mt-10 text-xs text-sky-200/75 border-t border-white/15 pt-5">
          EduLibrary Cloud · Digital Library Platform for Higher Education Institutions
        </p>
      </div>

      {/* Right Sign-In Column */}
      <div className="lg:col-span-7 flex flex-col justify-center items-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 sm:p-8 shadow-2xs">
          <div className="lg:hidden mb-5 pb-4 border-b border-slate-100">
            <BrandLogo variant="dark" size="md" showTagline />
          </div>
          <h2 className="text-2xl font-bold text-[#0F294A]">
            {showBootstrap ? 'Initial Administrator Setup' : 'Sign in to EduLibrary'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {showBootstrap
              ? 'Create the primary platform administrator account. This setup closes automatically once completed.'
              : 'Sign in with your institutional email and password to access your college library workspace.'}
          </p>

          {!showBootstrap && authNotice ? (
            <div
              role="status"
              className="mt-4 rounded-md border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-[#0F294A]"
            >
              {authNotice}
            </div>
          ) : null}

          {!dbConnected && authHealth ? (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900 leading-relaxed space-y-2">
              <div>
                <strong className="font-semibold">Service Temporarily Unavailable:</strong> Unable
                to reach the institutional directory right now. Please try reconnecting.
              </div>
              <div>
                <button
                  type="button"
                  disabled={retryingConnection}
                  onClick={async () => {
                    setRetryingConnection(true);
                    setServerError(null);
                    try {
                      await refreshData();
                    } finally {
                      setRetryingConnection(false);
                    }
                  }}
                  className="inline-flex items-center rounded border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-[#0F294A] hover:bg-amber-100 disabled:opacity-50"
                >
                  {retryingConnection ? 'Reconnecting...' : 'Retry Connection'}
                </button>
              </div>
            </div>
          ) : null}

          {showBootstrap ? (
            <form onSubmit={handleBootstrap} className="mt-6 space-y-4" noValidate>
              {bootstrapError ? (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                >
                  {bootstrapError}
                </div>
              ) : null}

              <FormField id="boot-name" label="Full Name" required>
                <input
                  id="boot-name"
                  type="text"
                  value={bootstrapName}
                  onChange={(e) => setBootstrapName(e.target.value)}
                  placeholder="Dr. Rajesh Kulkarni"
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField id="boot-email" label="Super Admin Email" required>
                <input
                  id="boot-email"
                  type="email"
                  value={bootstrapEmail}
                  onChange={(e) => setBootstrapEmail(e.target.value)}
                  placeholder="admin@edulibrary.cloud"
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField id="boot-password" label="Password (min 8 chars)" required>
                <input
                  id="boot-password"
                  type="password"
                  value={bootstrapPassword}
                  onChange={(e) => setBootstrapPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className={INPUT_CLASS}
                />
              </FormField>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163A66] disabled:opacity-60 transition-colors"
              >
                {isSubmitting ? 'Creating Super Admin...' : 'Claim Super Admin Account'}
              </button>

              <button
                type="button"
                onClick={() => setShowBootstrap(false)}
                className="w-full text-xs font-medium text-blue-700 hover:underline"
              >
                Back to Standard Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {serverError ? (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                >
                  {serverError}
                </div>
              ) : null}

              <FormField id="login-email" label="Institutional Email" required error={errors.email}>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  placeholder="name@college.edu.in"
                  className={errors.email ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>

              <FormField id="login-password" label="Password" required error={errors.password}>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  placeholder="Enter your password"
                  className={errors.password ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>

              <div className="flex items-center justify-between pt-1">
                <Link
                  to="/super-admin/dashboard"
                  className="text-xs font-medium text-slate-600 hover:text-[#0F294A] hover:underline whitespace-nowrap"
                >
                  Explore Library Catalog
                </Link>
                <Link
                  to="/register"
                  className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
                >
                  New institutional account?
                </Link>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163A66] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {isSubmitting ? 'Signing In...' : 'Sign In to Workspace'}
              </button>

              {needsBootstrap ? (
                <div className="pt-2 border-t border-slate-200 text-center">
                  <button
                    type="button"
                    onClick={() => setShowBootstrap(true)}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Initial administrator setup
                  </button>
                </div>
              ) : null}
            </form>
          )}

          <p className="mt-6 text-center text-xs text-slate-600">
            Need to register a student or college librarian account?{' '}
            <Link to="/register" className="font-semibold text-blue-700 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
