import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Check, Upload, Users } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { api } from '../../services/api';
import { computeTenantAdminStats } from '../../utils/stats';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusText } from '../../components/common/StatusText';
import { EmptyState } from '../../components/common/EmptyState';

export function TenantAdminDashboard() {
  const { currentProfile, isAuthenticated, tenants, books, users, events, updateUserStatus } =
    useAppContext();
  const activeTenantId = currentProfile.tenantId === 'platform' ? 'tenant-1' : currentProfile.tenantId;
  const [liveStorage, setLiveStorage] = useState<{
    tenantName?: string;
    storageUsedGb?: number;
    storageLimitGb?: number;
  } | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setLiveStorage(null);
      return;
    }
    let active = true;
    api
      .getDashboardAnalytics()
      .then((res) => {
        if (!active) return;
        const metrics = (res as { metrics?: Record<string, unknown> }).metrics;
        if (metrics) {
          setLiveStorage({
            tenantName: typeof metrics.tenantName === 'string' ? metrics.tenantName : undefined,
            storageUsedGb:
              typeof metrics.storageUsedGb === 'number' ? metrics.storageUsedGb : undefined,
            storageLimitGb:
              typeof metrics.storageLimitGb === 'number' ? metrics.storageLimitGb : undefined,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, books.length]);

  const computedStats = computeTenantAdminStats(activeTenantId, tenants, books, users, events);
  const stats = {
    ...computedStats,
    tenantName:
      liveStorage?.tenantName ||
      (computedStats.tenantName !== 'Assigned Institution'
        ? computedStats.tenantName
        : currentProfile.tenantName),
    storageUsedGb: liveStorage?.storageUsedGb ?? computedStats.storageUsedGb,
    storageLimitGb: liveStorage?.storageLimitGb ?? computedStats.storageLimitGb,
  };
  const collegeBooks = books.filter((b) => b.tenantId === activeTenantId);
  const pendingUsers = users.filter(
    (u) => u.tenantId === activeTenantId && u.status === 'Pending'
  );
  const storagePercent = Math.min(
    100,
    Math.round((stats.storageUsedGb / Math.max(1, stats.storageLimitGb)) * 100)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="College Library Dashboard"
        description={`Institutional management overview for ${stats.tenantName}. Upload curriculum textbooks, approve students, and post department notices.`}
        actions={
          <>
            <Link
              to="/users"
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>College Users</span>
            </Link>
            <Link
              to="/books/upload"
              className="inline-flex items-center gap-2 rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Upload E-Book</span>
            </Link>
          </>
        }
      />

      {/* Tenant KPI Cards */}
      <section aria-label="College metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="College Cataloged E-Books"
          value={stats.bookCount}
          helperText="Available to college students"
        />
        <StatCard
          label="Active College Accounts"
          value={stats.activeUsers}
          helperText={`${stats.pendingUsers} pending registration approval`}
          accent="blue"
        />
        <StatCard
          label="Cumulative Book Reads"
          value={stats.totalReads.toLocaleString()}
          helperText="Across institutional titles"
        />
        <StatCard
          label="Storage Quota Usage"
          value={`${stats.storageUsedGb} / ${stats.storageLimitGb} GB`}
          helperText={`${storagePercent}% of institutional plan`}
          accent="slate"
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recently Added College Books */}
        <section className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0F294A]">Institution E-Book Inventory</h2>
            <Link to="/books" className="text-xs font-medium text-blue-700 hover:underline">
              Browse full catalog
            </Link>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Title & ISBN</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3 text-right">Reads</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {collegeBooks.map((book) => (
                    <tr key={book.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          to={`/books/${book.id}`}
                          className="font-medium text-[#0F294A] hover:text-blue-700 hover:underline"
                        >
                          {book.title}
                        </Link>
                        <p className="text-xs text-slate-500 font-mono mt-0.5">{book.isbn}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {book.department}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {book.readCount}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={book.availability} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Right Side: Pending Approvals & Notices */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F294A]">Pending Student Approvals</h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {pendingUsers.length}
              </span>
            </div>

            {pendingUsers.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="No pending approvals"
                  description="All student registrations for this institution have been reviewed."
                />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-slate-200">
                {pendingUsers.map((student) => (
                  <li key={student.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{student.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {student.enrollmentId} · {student.department}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void updateUserStatus(student.id, 'Active').catch(() => {});
                      }}
                      aria-label={`Approve ${student.name}`}
                      className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-sky-50 px-2.5 py-1.5 text-xs font-medium text-blue-800 hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approve</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#0F294A]">Storage Allocation</h2>
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Institutional Repository</span>
              <span className="font-mono tabular-nums">{storagePercent}% used</span>
            </div>
            <div className="h-2.5 w-full rounded bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#0F294A] rounded"
                style={{ width: `${storagePercent}%` }}
              />
            </div>
            <p className="text-xs text-slate-500">
              {stats.storageUsedGb} GB of {stats.storageLimitGb} GB allocated under current academic
              plan.
            </p>
            <div className="pt-2">
              <Link
                to="/events"
                className="inline-flex items-center gap-2 text-xs font-medium text-blue-700 hover:underline"
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                <span>Publish a college event or exam notice</span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
