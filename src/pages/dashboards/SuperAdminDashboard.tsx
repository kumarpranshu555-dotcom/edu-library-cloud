import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, RefreshCw, Upload, Users } from 'lucide-react';
import type { SuperAdminAnalyticsResponse } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { api } from '../../services/api';
import { computeDepartmentBreakdown, computeSuperAdminStats } from '../../utils/stats';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusText } from '../../components/common/StatusText';
import { TableLoadingSkeleton } from '../../components/common/LoadingSkeleton';

export function SuperAdminDashboard() {
  const {
    role,
    tenants,
    books,
    users,
    events,
    isAuthenticated,
    isLoadingData,
    analyticsVersion,
    refreshData,
  } = useAppContext();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [liveAnalytics, setLiveAnalytics] = useState<SuperAdminAnalyticsResponse | null>(null);

  useEffect(() => {
    if (!isAuthenticated || role !== 'SUPER_ADMIN') {
      setLiveAnalytics(null);
      return;
    }

    let cancelled = false;
    api
      .getDashboardAnalytics()
      .then((res) => {
        if (cancelled) return;
        if (res && (res as SuperAdminAnalyticsResponse).role === 'SUPER_ADMIN') {
          setLiveAnalytics(res as SuperAdminAnalyticsResponse);
        }
      })
      .catch(() => {
        // Keep computed fallback from live hydrated arrays if analytics request fails
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, role, analyticsVersion, tenants.length, books.length, users.length]);

  const stats = liveAnalytics
    ? {
        totalTenants: liveAnalytics.metrics.totalTenants,
        activeTenants: liveAnalytics.metrics.activeTenants,
        totalStudents: liveAnalytics.metrics.totalStudents,
        totalCatalogBooks: liveAnalytics.metrics.totalBooks,
        totalSampleAccounts: liveAnalytics.metrics.totalUsers,
        totalStorageGb: liveAnalytics.metrics.totalStorageGb,
        totalReads: liveAnalytics.metrics.totalReads,
        booksWithPdf: liveAnalytics.metrics.booksWithPdf,
      }
    : {
        totalTenants: 0,
        activeTenants: 0,
        totalStudents: 0,
        totalCatalogBooks: 0,
        totalSampleAccounts: 0,
        totalStorageGb: 0,
        totalReads: 0,
        booksWithPdf: 0,
      };

  const departmentBreakdown = liveAnalytics ? liveAnalytics.departmentBreakdown : [];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshData();
      if (isAuthenticated && role === 'SUPER_ADMIN') {
        const res = await api.getDashboardAnalytics();
        if (res && (res as SuperAdminAnalyticsResponse).role === 'SUPER_ADMIN') {
          setLiveAnalytics(res as SuperAdminAnalyticsResponse);
        }
      }
    } finally {
      window.setTimeout(() => setIsRefreshing(false), 350);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Administration Overview"
        description="Consolidated multi-tenant summary of participating colleges, cataloged academic e-books, and registered platform users."
        actions={
          <>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>{isRefreshing || isLoadingData ? 'Refreshing...' : 'Refresh Data'}</span>
            </button>
            <Link
              to="/tenants"
              className="inline-flex items-center gap-2 rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] transition-colors whitespace-nowrap shrink-0"
            >
              <Building2 className="h-4 w-4" aria-hidden="true" />
              <span>Manage Colleges</span>
            </Link>
          </>
        }
      />

      {/* Platform KPI Strip */}
      <section aria-label="Platform metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Registered Colleges"
          value={stats.totalTenants}
          helperText={`${stats.activeTenants} active institutional accounts`}
        />
        <StatCard
          label="Enrolled Students"
          value={stats.totalStudents.toLocaleString()}
          helperText={`${stats.totalSampleAccounts} user accounts in directory`}
          accent="blue"
        />
        <StatCard
          label="Cataloged E-Books"
          value={stats.totalCatalogBooks}
          helperText={`${stats.booksWithPdf} digital editions · ${stats.totalReads.toLocaleString()} total reads`}
        />
        <StatCard
          label="Library Storage Allocated"
          value={`${stats.totalStorageGb} GB`}
          helperText="Across all participating colleges"
          accent="slate"
        />
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tenant Directory Overview */}
        <section className="lg:col-span-8">
          {isRefreshing ? (
            <TableLoadingSkeleton rows={5} columns={5} />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-semibold text-[#0F294A]">
                    Participating Colleges & Quotas
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Active tenant institutions and allocated cloud repository storage
                  </p>
                </div>
                <Link
                  to="/tenants"
                  className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                >
                  View all tenants
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-3">College / Code</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3 text-right">Students</th>
                      <th className="px-4 py-3 text-right">Storage</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {tenants.map((tenant) => (
                      <tr key={tenant.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{tenant.name}</p>
                          <p className="text-xs text-slate-500 font-mono">
                            {tenant.code} · {tenant.city}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                          {tenant.plan}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {tenant.studentCount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {tenant.storageUsedGb} / {tenant.storageLimitGb} GB
                        </td>
                        <td className="px-4 py-3">
                          <StatusText status={tenant.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Right Side Column: Catalog Breakdown + Quick Actions */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-base font-semibold text-[#0F294A]">Catalog by Department</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Distribution of cataloged textbooks across academic departments
            </p>
            <div className="mt-4 space-y-3.5">
              {departmentBreakdown.map((item) => (
                <div key={item.department}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{item.department}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {item.count} ({item.percent}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#0F294A]">Quick Administration</h2>
            <div className="grid grid-cols-1 gap-2">
              <Link
                to="/users"
                className="flex items-center justify-between rounded-md border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 hover:bg-sky-50 hover:border-blue-200 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Review User Directory</span>
                </span>
                <span className="font-mono text-xs text-slate-500 tabular-nums">{users.length}</span>
              </Link>
              <Link
                to="/books/upload"
                className="flex items-center justify-between rounded-md border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 hover:bg-sky-50 hover:border-blue-200 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Upload className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Catalog New E-Book</span>
                </span>
                <span className="text-xs text-blue-700">Form</span>
              </Link>
            </div>

            <div className="pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-slate-700">Recent Platform Notices</h3>
                <Link to="/events" className="text-xs text-blue-700 hover:underline">
                  All notices
                </Link>
              </div>
              <ul className="space-y-2.5">
                {events.slice(0, 2).map((evt) => (
                  <li key={evt.id} className="text-xs">
                    <p className="font-medium text-slate-800 line-clamp-1">{evt.title}</p>
                    <p className="text-slate-500 mt-0.5">
                      {evt.date} · {evt.category}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
