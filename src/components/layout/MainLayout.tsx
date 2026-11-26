import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function MainLayout() {
  const {
    role,
    setRole,
    isAuthenticated,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
    signOut,
    currentProfile,
    authHealth,
    refreshData,
    apiBannerError,
    clearApiBannerError,
  } = useAppContext();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [retryingDb, setRetryingDb] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (isAuthenticated) return;
    if (location.pathname === '/super-admin/dashboard' && role !== 'SUPER_ADMIN') {
      setRole('SUPER_ADMIN');
    } else if (location.pathname === '/tenant-admin/dashboard' && role !== 'TENANT_ADMIN') {
      setRole('TENANT_ADMIN');
    } else if (location.pathname === '/student/dashboard' && role !== 'STUDENT') {
      setRole('STUDENT');
    }
  }, [location.pathname, role, setRole, isAuthenticated]);

  const dbStatus = authHealth?.database.status;
  const dbConnected = dbStatus === 'connected';
  const dbError = dbStatus === 'error';

  const handleRetryConnection = async () => {
    setRetryingDb(true);
    try {
      await refreshData();
    } finally {
      setRetryingDb(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        role={role}
        userName={currentProfile.name}
        tenantName={currentProfile.tenantName}
        isAuthenticated={isAuthenticated}
        onSignOut={signOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Topbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1280px] w-full mx-auto space-y-5">
          {apiBannerError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 flex items-start justify-between gap-3"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong className="font-semibold">Action Notice:</strong> {apiBannerError}
                </span>
                {!isAuthenticated ? (
                  <Link
                    to="/login"
                    state={{ from: location.pathname }}
                    className="font-semibold text-red-900 underline hover:text-red-700 whitespace-nowrap"
                  >
                    Sign In Again
                  </Link>
                ) : null}
              </div>
              <button
                type="button"
                onClick={clearApiBannerError}
                aria-label="Dismiss error"
                className="text-red-700 hover:text-red-900 shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : sessionExpiredNotice && !isAuthenticated ? (
            <div
              role="alert"
              className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start justify-between gap-3"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong className="font-semibold">Session Required:</strong> {sessionExpiredNotice}
                </span>
                <Link
                  to="/login"
                  state={{ from: location.pathname, reason: sessionExpiredNotice }}
                  className="font-semibold text-[#0F294A] underline hover:text-blue-700 whitespace-nowrap"
                >
                  Sign In Again
                </Link>
              </div>
              <button
                type="button"
                onClick={clearSessionExpiredNotice}
                aria-label="Dismiss session notice"
                className="text-amber-800 hover:text-amber-950 shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : !isAuthenticated ? (
            <div
              className={`rounded-md border px-4 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 ${
                dbError
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-sky-200 bg-sky-50 text-slate-700'
              }`}
            >
              <span>
                <strong className="font-semibold text-[#0F294A]">
                  {dbConnected
                    ? 'Guest Preview Mode — '
                    : dbError
                      ? 'Library Service Notice — '
                      : 'Library Service Status — '}
                </strong>
                {dbConnected
                  ? 'You are exploring the academic catalog in preview mode. Sign in with your institutional account to access your college library.'
                  : 'The library directory is temporarily unavailable. Please retry your connection or sign in shortly.'}
              </span>
              <div className="flex items-center gap-3 shrink-0">
                {!dbConnected ? (
                  <button
                    type="button"
                    disabled={retryingDb}
                    onClick={handleRetryConnection}
                    className="font-semibold text-[#0F294A] underline hover:text-blue-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    {retryingDb ? 'Reconnecting...' : 'Retry Connection'}
                  </button>
                ) : null}
                <Link
                  to="/login"
                  state={{ from: location.pathname }}
                  className="font-semibold text-blue-700 hover:underline whitespace-nowrap"
                >
                  Sign In
                </Link>
              </div>
            </div>
          ) : null}

          <Outlet />
        </main>
        <footer className="border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6 lg:px-8 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <span>© 2026 EduLibrary Cloud · Academic Digital Library Platform</span>
          <span>
            {isAuthenticated
              ? `${currentProfile.tenantName} · Digital Library Workspace`
              : 'Institutional E-Library & Course Resource Portal'}
          </span>
        </footer>
      </div>
    </div>
  );
}
