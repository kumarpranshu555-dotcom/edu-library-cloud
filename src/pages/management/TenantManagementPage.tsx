import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Plus, Search } from 'lucide-react';
import type { Tenant, TenantPlan, TenantStatus } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { filterTenants } from '../../utils/filters';
import {
  evaluateTenantManagementAccess,
  isAuthTokenError,
} from '../../utils/authSession';
import {
  validateTenantForm,
  type TenantFormInput,
  type ValidationErrors,
} from '../../utils/validation';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusText } from '../../components/common/StatusText';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { FormField, INPUT_CLASS, INPUT_ERROR_CLASS } from '../../components/common/FormField';
import { ApiError, getApiToken } from '../../services/api';

const SUPER_ADMIN_LOGIN_STATE = {
  from: '/tenants',
  reason: 'Sign in with a Super Admin account to register or manage college tenants.',
};

export function TenantManagementPage() {
  const { tenants, addTenant, updateTenantStatus, isAuthenticated, isRestoringSession, role } =
    useAppContext();

  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<'All' | TenantPlan>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | TenantStatus>('All');

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [plan, setPlan] = useState<TenantPlan>('Institutional');
  const [form, setForm] = useState<TenantFormInput>({
    code: '',
    name: '',
    city: '',
    domain: '',
    adminName: '',
    adminEmail: '',
    storageLimitGb: '50',
  });
  const [errors, setErrors] = useState<ValidationErrors<keyof TenantFormInput>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [requiresReauth, setRequiresReauth] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const tenantAccess = evaluateTenantManagementAccess({
    isAuthenticated,
    role,
    hasToken: Boolean(getApiToken()),
  });

  const filteredTenants = useMemo(
    () => filterTenants(tenants, { search, plan: planFilter, status: statusFilter }),
    [tenants, search, planFilter, statusFilter]
  );

  const handleRegisterTenant = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setRequiresReauth(false);
    setSuccessMessage(null);

    const validation = validateTenantForm(form);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    const currentAccess = evaluateTenantManagementAccess({
      isAuthenticated,
      role,
      hasToken: Boolean(getApiToken()),
    });
    if (!currentAccess.allowed) {
      if (currentAccess.reason === 'UNAUTHENTICATED') {
        setRequiresReauth(true);
        setSubmitError(
          'Your Super Admin session is missing or has expired. Please sign in again to register a new college tenant.'
        );
      } else {
        setSubmitError('Only Super Admin accounts are permitted to register new college tenants.');
      }
      return;
    }

    setSubmitting(true);
    try {
      const created = await addTenant({
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        city: form.city.trim(),
        domain: form.domain.trim().toLowerCase(),
        adminName: form.adminName.trim(),
        adminEmail: form.adminEmail.trim(),
        plan,
        storageLimitGb: Number(form.storageLimitGb),
      });

      setForm({
        code: '',
        name: '',
        city: '',
        domain: '',
        adminName: '',
        adminEmail: '',
        storageLimitGb: '50',
      });
      setErrors({});
      setCreateOpen(false);
      setSuccessMessage(`College registered successfully: ${created.name} (${created.code}).`);
    } catch (error) {
      if (error instanceof ApiError && isAuthTokenError(error.status, error.code)) {
        setRequiresReauth(true);
        setSubmitError(
          'Your session has expired. Please sign in again as a Super Admin.'
        );
      } else if (error instanceof ApiError && error.status === 403) {
        setSubmitError('Only Super Admin accounts are permitted to register new college tenants.');
      } else {
        setSubmitError(
          error instanceof ApiError ? error.message : 'Unable to register college tenant.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Colleges & Tenant Management"
        description="Onboard academic institutions, assign storage quotas, and manage tenant subscription status across EduLibrary Cloud."
        actions={
          <button
            type="button"
            onClick={() => {
              setSubmitError(null);
              setRequiresReauth(false);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Register College</span>
          </button>
        }
      />

      {!isRestoringSession && !tenantAccess.allowed ? (
        <div
          role="status"
          className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
        >
          <span>
            {tenantAccess.reason === 'UNAUTHENTICATED'
              ? 'Super Admin sign-in is required to register or update colleges. Please sign in with a Super Admin account.'
              : 'You are signed in without Super Admin permissions. Only Super Admin accounts can register or modify colleges.'}
          </span>
          {tenantAccess.reason === 'UNAUTHENTICATED' ? (
            <Link
              to="/login"
              state={SUPER_ADMIN_LOGIN_STATE}
              className="font-semibold text-[#0F294A] underline hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              Sign In as Super Admin
            </Link>
          ) : null}
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 flex items-center justify-between gap-3"
        >
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="font-semibold text-emerald-800 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Search & Filters */}
      <section aria-label="Tenant filters" className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <label htmlFor="tenant-search" className="sr-only">
              Search colleges
            </label>
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="tenant-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by college name, code, city, or subdomain..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="tenant-plan-filter" className="sr-only">
              Filter by plan
            </label>
            <select
              id="tenant-plan-filter"
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value as 'All' | TenantPlan)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="All">All Plans</option>
              <option value="Standard">Standard</option>
              <option value="Institutional">Institutional</option>
              <option value="University">University</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="tenant-status-filter" className="sr-only">
              Filter by status
            </label>
            <select
              id="tenant-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | TenantStatus)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Trial">Trial</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>
        </div>
      </section>

      {/* Tenants Table */}
      {filteredTenants.length === 0 ? (
        <EmptyState
          title="No colleges match your search"
          description="Reset your filters or register a new institutional tenant."
          icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setPlanFilter('All');
            setStatusFilter('All');
          }}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Institution</th>
                  <th className="px-4 py-3">Librarian / Admin</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3 text-right">Students</th>
                  <th className="px-4 py-3 text-right">Books</th>
                  <th className="px-4 py-3">Storage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredTenants.map((tenant) => {
                  const pct = Math.min(
                    100,
                    Math.round((tenant.storageUsedGb / Math.max(1, tenant.storageLimitGb)) * 100)
                  );
                  return (
                    <tr key={tenant.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{tenant.name}</p>
                        <p className="text-xs text-slate-500 font-mono">
                          {tenant.code} · {tenant.domain}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-slate-800">{tenant.adminName}</p>
                        <p className="text-xs text-slate-500">{tenant.adminEmail}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {tenant.plan}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {tenant.studentCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {tenant.bookCount}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="w-28 space-y-1">
                          <div className="flex justify-between font-mono text-[11px] text-slate-600 tabular-nums">
                            <span>{tenant.storageUsedGb} GB</span>
                            <span>{tenant.storageLimitGb} GB</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded overflow-hidden">
                            <div className="h-full bg-blue-600 rounded" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={tenant.status} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setSelectedTenant(tenant)}
                            className="text-xs font-medium text-[#0F294A] hover:underline"
                          >
                            Inspect
                          </button>
                          <span className="text-slate-300" aria-hidden="true">
                            |
                          </span>
                          <button
                            type="button"
                            disabled={!tenantAccess.allowed}
                            title={
                              tenantAccess.allowed
                                ? undefined
                                : 'Sign in as Super Admin to change college status'
                            }
                            onClick={() => {
                              if (!tenantAccess.allowed) return;
                              void updateTenantStatus(
                                tenant.id,
                                tenant.status === 'Suspended' ? 'Active' : 'Suspended'
                              ).catch(() => {});
                            }}
                            className="text-xs font-medium text-blue-700 hover:underline disabled:text-slate-400 disabled:no-underline disabled:cursor-not-allowed"
                          >
                            {tenant.status === 'Suspended' ? 'Restore' : 'Suspend'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Register College Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setSubmitError(null);
          setRequiresReauth(false);
        }}
        title="Register New College Tenant"
        subtitle="Onboard a participating college or university and configure its institutional library quota."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleRegisterTenant} className="space-y-4" noValidate>
          {!tenantAccess.allowed && !submitError ? (
            <div
              role="status"
              className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <span>
                {tenantAccess.reason === 'UNAUTHENTICATED'
                  ? 'Sign in with a Super Admin account before submitting this form.'
                  : 'Only Super Admin accounts can create college tenants.'}
              </span>
              {tenantAccess.reason === 'UNAUTHENTICATED' ? (
                <Link
                  to="/login"
                  state={SUPER_ADMIN_LOGIN_STATE}
                  onClick={() => setCreateOpen(false)}
                  className="font-semibold text-[#0F294A] underline hover:text-blue-700 whitespace-nowrap shrink-0"
                >
                  Sign In Again
                </Link>
              ) : null}
            </div>
          ) : null}
          {submitError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <span>{submitError}</span>
              {requiresReauth ? (
                <Link
                  to="/login"
                  state={SUPER_ADMIN_LOGIN_STATE}
                  onClick={() => setCreateOpen(false)}
                  className="font-semibold text-red-900 underline hover:text-red-700 whitespace-nowrap shrink-0"
                >
                  Sign In Again
                </Link>
              ) : null}
            </div>
          ) : null}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField id="tenant-code" label="College Code" required error={errors.code}>
              <input
                id="tenant-code"
                type="text"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="PICT-06"
                className={errors.code ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
            <div className="sm:col-span-2">
              <FormField id="tenant-name" label="College / University Name" required error={errors.name}>
                <input
                  id="tenant-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Pune Institute of Computer Technology"
                  className={errors.name ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="tenant-city" label="City" required error={errors.city}>
              <input
                id="tenant-city"
                type="text"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="Pune"
                className={errors.city ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
            <FormField id="tenant-domain" label="Portal Subdomain" required error={errors.domain}>
              <input
                id="tenant-domain"
                type="text"
                value={form.domain}
                onChange={(e) => setForm((p) => ({ ...p, domain: e.target.value }))}
                placeholder="pict.edulibrary.edu"
                className={errors.domain ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="tenant-admin-name"
              label="Primary Librarian / Admin"
              required
              error={errors.adminName}
            >
              <input
                id="tenant-admin-name"
                type="text"
                value={form.adminName}
                onChange={(e) => setForm((p) => ({ ...p, adminName: e.target.value }))}
                placeholder="Prof. Sunita Joshi"
                className={errors.adminName ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
            <FormField
              id="tenant-admin-email"
              label="Admin Email"
              required
              error={errors.adminEmail}
            >
              <input
                id="tenant-admin-email"
                type="email"
                value={form.adminEmail}
                onChange={(e) => setForm((p) => ({ ...p, adminEmail: e.target.value }))}
                placeholder="library@pict.edu"
                className={errors.adminEmail ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="tenant-plan" label="Subscription Plan">
              <select
                id="tenant-plan"
                value={plan}
                onChange={(e) => setPlan(e.target.value as TenantPlan)}
                className={INPUT_CLASS}
              >
                <option value="Standard">Standard (Up to 500 students)</option>
                <option value="Institutional">Institutional (Up to 1,500 students)</option>
                <option value="University">University (Unlimited students)</option>
              </select>
            </FormField>
            <FormField
              id="tenant-storage"
              label="Storage Quota (GB)"
              required
              error={errors.storageLimitGb}
            >
              <input
                id="tenant-storage"
                type="number"
                min={10}
                max={1000}
                value={form.storageLimitGb}
                onChange={(e) => setForm((p) => ({ ...p, storageLimitGb: e.target.value }))}
                className={errors.storageLimitGb ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Register College'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Tenant Inspection Modal */}
      <Modal
        isOpen={Boolean(selectedTenant)}
        onClose={() => setSelectedTenant(null)}
        title={selectedTenant?.name ?? 'Institution Details'}
        subtitle={selectedTenant ? `${selectedTenant.code} · ${selectedTenant.city}` : undefined}
      >
        {selectedTenant ? (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Portal Domain</dt>
              <dd className="font-mono text-xs text-slate-900">{selectedTenant.domain}</dd>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Tenant Admin</dt>
              <dd className="text-slate-900">{selectedTenant.adminName}</dd>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Admin Email</dt>
              <dd className="text-slate-900">{selectedTenant.adminEmail}</dd>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Plan & Status</dt>
              <dd className="text-slate-900">
                {selectedTenant.plan} · <StatusText status={selectedTenant.status} />
              </dd>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Enrolled Students</dt>
              <dd className="font-mono text-xs tabular-nums">{selectedTenant.studentCount}</dd>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Cataloged Books</dt>
              <dd className="font-mono text-xs tabular-nums">{selectedTenant.bookCount}</dd>
            </div>
            <div className="flex justify-between py-1.5">
              <dt className="text-slate-500">Onboarded On</dt>
              <dd className="font-mono text-xs">{selectedTenant.joinedDate}</dd>
            </div>
          </dl>
        ) : null}
      </Modal>
    </div>
  );
}
