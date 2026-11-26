import React, { useEffect, useMemo, useState } from 'react';
import { Search, Trash2, UserPlus } from 'lucide-react';
import type { AccountStatus, UserAccount, UserRole } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { filterUsers, formatRoleLabel } from '../../utils/filters';
import { validateUserForm, type UserFormInput, type ValidationErrors } from '../../utils/validation';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusText } from '../../components/common/StatusText';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { FormField, INPUT_CLASS, INPUT_ERROR_CLASS } from '../../components/common/FormField';
import { ApiError } from '../../services/api';

export function UserManagementPage() {
  const {
    role,
    currentProfile,
    users,
    tenants,
    addUser,
    updateUserStatus,
    deleteUser,
  } = useAppContext();

  const tenantScopeId =
    role === 'TENANT_ADMIN'
      ? currentProfile.tenantId === 'platform'
        ? 'tenant-1'
        : currentProfile.tenantId
      : undefined;

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All' | UserRole>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | AccountStatus>('All');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newUserRole, setNewUserRole] = useState<UserRole>('STUDENT');
  const [initialPassword, setInitialPassword] = useState('');
  const [form, setForm] = useState<UserFormInput>({
    name: '',
    email: '',
    enrollmentId: '',
    department: '',
    tenantId: tenantScopeId ?? tenants[0]?.id ?? '',
  });
  const [formErrors, setFormErrors] = useState<ValidationErrors<keyof UserFormInput>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserAccount | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setForm((prev) => {
      if (tenantScopeId) {
        return prev.tenantId === tenantScopeId ? prev : { ...prev, tenantId: tenantScopeId };
      }
      const isValid = tenants.some((t) => t.id === prev.tenantId);
      if (!isValid && tenants[0]?.id) {
        return { ...prev, tenantId: tenants[0].id };
      }
      return prev;
    });
  }, [tenantScopeId, tenants]);

  const filteredUsers = useMemo(
    () =>
      filterUsers(users, {
        search,
        role: roleFilter,
        status: statusFilter,
        tenantScopeId,
      }),
    [users, search, roleFilter, statusFilter, tenantScopeId]
  );

  const handleCreateUser = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    const validation = validateUserForm(form);
    setFormErrors(validation);
    if (Object.keys(validation).length > 0) return;

    if (initialPassword.trim().length > 0 && initialPassword.trim().length < 8) {
      setSubmitError('Initial password must be at least 8 characters if specified.');
      return;
    }

    setSubmitting(true);
    try {
      await addUser({
        enrollmentId: form.enrollmentId.trim().toUpperCase(),
        name: form.name.trim(),
        email: form.email.trim(),
        role: newUserRole,
        tenantId: newUserRole === 'SUPER_ADMIN' ? null : form.tenantId,
        department: form.department.trim(),
        password: initialPassword.trim() || undefined,
      });

      setForm({
        name: '',
        email: '',
        enrollmentId: '',
        department: '',
        tenantId: tenantScopeId ?? tenants[0]?.id ?? '',
      });
      setInitialPassword('');
      setFormErrors({});
      setAddModalOpen(false);
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : 'Unable to create user account.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setRoleFilter('All');
    setStatusFilter('All');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description={
          tenantScopeId
            ? `Manage student and faculty library accounts for ${currentProfile.tenantName}.`
            : 'Manage platform administrators, college librarians, and student accounts across all participating tenants.'
        }
        actions={
          <button
            type="button"
            onClick={() => {
              setSubmitError(null);
              setAddModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Add User</span>
          </button>
        }
      />

      {/* Filter Bar */}
      <section aria-label="User filters" className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <label htmlFor="users-search" className="sr-only">
              Search users
            </label>
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="users-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, enrollment ID, or department..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-1 overflow-x-auto">
            {(['All', 'SUPER_ADMIN', 'TENANT_ADMIN', 'STUDENT'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setRoleFilter(item)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  roleFilter === item
                    ? 'bg-white text-[#0F294A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item === 'All' ? 'All Roles' : formatRoleLabel(item)}
              </button>
            ))}
          </div>

          <div className="md:col-span-3">
            <label htmlFor="users-status" className="sr-only">
              Filter by account status
            </label>
            <select
              id="users-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | AccountStatus)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>
      </section>

      {/* Users Table */}
      {filteredUsers.length === 0 ? (
        <EmptyState
          title="No user accounts match your filter"
          description="Clear your search criteria or add a new institutional user account to the directory."
          actionLabel="Reset Filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">User & Email</th>
                  <th className="px-4 py-3">Enrollment / ID</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Institution & Dept</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{user.name}</p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {user.enrollmentId}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {formatRoleLabel(user.role)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-slate-800">{user.tenantName}</p>
                      <p className="text-xs text-slate-500">{user.department}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusText status={user.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            void updateUserStatus(
                              user.id,
                              user.status === 'Active' ? 'Inactive' : 'Active'
                            ).catch(() => {});
                          }}
                          className="text-xs font-medium text-blue-700 hover:underline"
                        >
                          {user.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setUserToDelete(user);
                          }}
                          aria-label={`Remove ${user.name}`}
                          className="text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => {
          setAddModalOpen(false);
          setSubmitError(null);
        }}
        title="Add User Account"
        subtitle="Create a new student, librarian, or administrator account for your institution."
      >
        <form onSubmit={handleCreateUser} className="space-y-4" noValidate>
          {submitError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {submitError}
            </div>
          ) : null}
          <FormField id="user-name" label="Full Name" required error={formErrors.name}>
            <input
              id="user-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., Nikhil Kulkarni"
              className={formErrors.name ? INPUT_ERROR_CLASS : INPUT_CLASS}
            />
          </FormField>

          <FormField id="user-email" label="Institutional Email" required error={formErrors.email}>
            <input
              id="user-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="nikhil@sxit.edu.in"
              className={formErrors.email ? INPUT_ERROR_CLASS : INPUT_CLASS}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="user-enrollment"
              label="Enrollment / Staff ID"
              required
              error={formErrors.enrollmentId}
            >
              <input
                id="user-enrollment"
                type="text"
                value={form.enrollmentId}
                onChange={(e) => setForm((p) => ({ ...p, enrollmentId: e.target.value }))}
                placeholder="MCA-2026-091"
                className={formErrors.enrollmentId ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>

            <FormField id="user-role" label="Assigned Role">
              <select
                id="user-role"
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                className={INPUT_CLASS}
              >
                <option value="STUDENT">Student</option>
                <option value="TENANT_ADMIN">Tenant Admin</option>
                {role === 'SUPER_ADMIN' ? <option value="SUPER_ADMIN">Super Admin</option> : null}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="user-tenant" label="College / Tenant" required error={formErrors.tenantId}>
              <select
                id="user-tenant"
                value={form.tenantId}
                disabled={Boolean(tenantScopeId)}
                onChange={(e) => setForm((p) => ({ ...p, tenantId: e.target.value }))}
                className={formErrors.tenantId ? INPUT_ERROR_CLASS : INPUT_CLASS}
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="user-dept"
              label="Department"
              required
              error={formErrors.department}
            >
              <input
                id="user-dept"
                type="text"
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                placeholder="MCA — Semester 3"
                className={formErrors.department ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
          </div>

          <FormField
            id="user-password"
            label="Initial Password (Optional)"
            hint="Minimum 8 characters. If left blank, a temporary password is generated automatically."
          >
            <input
              id="user-password"
              type="password"
              value={initialPassword}
              onChange={(e) => setInitialPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className={INPUT_CLASS}
            />
          </FormField>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                setAddModalOpen(false);
                setSubmitError(null);
              }}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(userToDelete)}
        onClose={() => {
          setUserToDelete(null);
          setDeleteError(null);
        }}
        title="Remove User Account"
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-slate-700">
          Are you sure you want to permanently remove <strong>{userToDelete?.name}</strong> (
          {userToDelete?.enrollmentId}) from the user directory?
        </p>
        {deleteError ? (
          <div
            role="alert"
            className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            {deleteError}
          </div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              setUserToDelete(null);
              setDeleteError(null);
            }}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={async () => {
              if (!userToDelete) return;
              setDeleteError(null);
              setDeleting(true);
              try {
                await deleteUser(userToDelete.id);
                setUserToDelete(null);
              } catch (error) {
                setDeleteError(
                  error instanceof ApiError ? error.message : 'Unable to delete user.'
                );
              } finally {
                setDeleting(false);
              }
            }}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            {deleting ? 'Removing...' : 'Remove User'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
