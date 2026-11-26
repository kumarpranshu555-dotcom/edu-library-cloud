import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import type { UserRole } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { formatRoleLabel } from '../../utils/filters';
import {
  validatePasswordChange,
  validateProfileForm,
  type PasswordChangeInput,
  type ProfileFormInput,
  type ValidationErrors,
} from '../../utils/validation';
import { PageHeader } from '../../components/common/PageHeader';
import { FormField, INPUT_CLASS, INPUT_ERROR_CLASS } from '../../components/common/FormField';
import { ApiError } from '../../services/api';

type SettingsTab = 'profile' | 'notifications' | 'password' | 'roles';

const ALL_SCREENS_INDEX: Array<{ label: string; path: string; scope: string }> = [
  { label: '1. Login Page', path: '/login', scope: 'Public' },
  { label: '2. Registration Page', path: '/register', scope: 'Public' },
  { label: '3. Super Admin Dashboard', path: '/super-admin/dashboard', scope: 'Super Admin' },
  { label: '4. Tenant Admin Dashboard', path: '/tenant-admin/dashboard', scope: 'Tenant Admin' },
  { label: '5. Student Dashboard', path: '/student/dashboard', scope: 'Student' },
  { label: '6. Books Listing Page', path: '/books', scope: 'All Roles' },
  { label: '7. Book Details Page', path: '/books/book-101', scope: 'All Roles' },
  { label: '8. User Management Page', path: '/users', scope: 'Admins' },
  { label: '9. Tenant / College Management', path: '/tenants', scope: 'Super Admin' },
  { label: '10. Book Upload Form', path: '/books/upload', scope: 'Admins' },
  { label: '11. Student Bookmarks Page', path: '/bookmarks', scope: 'Student' },
  { label: '12. Reading History Page', path: '/history', scope: 'Student' },
  { label: '13. Events & Announcements', path: '/events', scope: 'All Roles' },
  { label: '14. Profile & Settings Page', path: '/settings', scope: 'All Roles' },
];

export function ProfileSettingsPage() {
  const { role, setRole, isAuthenticated, currentProfile, updateProfile, changePassword } =
    useAppContext();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [profileForm, setProfileForm] = useState<ProfileFormInput>({
    name: currentProfile.name,
    email: currentProfile.email,
    department: currentProfile.department,
    phone: currentProfile.phone,
  });
  const [profileErrors, setProfileErrors] = useState<ValidationErrors<keyof ProfileFormInput>>({});
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileApiError, setProfileApiError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState<PasswordChangeInput>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState<
    ValidationErrors<keyof PasswordChangeInput>
  >({});
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordApiError, setPasswordApiError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setProfileForm({
      name: currentProfile.name,
      email: currentProfile.email,
      department: currentProfile.department,
      phone: currentProfile.phone,
    });
    setProfileSaved(false);
    setProfileApiError(null);
  }, [currentProfile]);

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileSaved(false);
    setProfileApiError(null);
    const validation = validateProfileForm(profileForm);
    setProfileErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSavingProfile(true);
    try {
      await updateProfile({
        ...currentProfile,
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        department: profileForm.department.trim(),
        phone: profileForm.phone.trim(),
      });
      setProfileSaved(true);
    } catch (error) {
      setProfileApiError(
        error instanceof ApiError ? error.message : 'Unable to save profile changes.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleNotification = (key: keyof typeof currentProfile.notifications) => {
    void updateProfile({
      ...currentProfile,
      notifications: {
        ...currentProfile.notifications,
        [key]: !currentProfile.notifications[key],
      },
    }).catch(() => {});
  };

  const handlePasswordSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordSuccess(null);
    setPasswordApiError(null);
    const validation = validatePasswordChange(passwordForm);
    setPasswordErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSavingPassword(true);
    try {
      const message = await changePassword(
        passwordForm.currentPassword,
        passwordForm.newPassword
      );
      setPasswordSuccess(message || 'Password updated successfully.');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      setPasswordApiError(
        error instanceof ApiError ? error.message : 'Unable to update password.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRole(nextRole);
    if (nextRole === 'SUPER_ADMIN') navigate('/super-admin/dashboard');
    if (nextRole === 'TENANT_ADMIN') navigate('/tenant-admin/dashboard');
    if (nextRole === 'STUDENT') navigate('/student/dashboard');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Settings"
        description={`Manage account preferences for ${currentProfile.name} (${formatRoleLabel(role)} · ${currentProfile.enrollmentId}).`}
      />

      {/* Tab Navigation */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto"
      >
        {(
          [
            ['profile', 'Profile Information'],
            ['notifications', 'Notifications'],
            ['password', 'Account & Password'],
            ['roles', 'Workspace & Navigation'],
          ] as Array<[SettingsTab, string]>
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            role="tab"
            aria-selected={activeTab === tabId}
            onClick={() => setActiveTab(tabId)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tabId
                ? 'border-[#0F294A] text-[#0F294A]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      {activeTab === 'profile' ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-2xl">
          {profileSaved ? (
            <div
              role="status"
              className="mb-5 flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Profile updated successfully.</span>
            </div>
          ) : null}
          {profileApiError ? (
            <div
              role="alert"
              className="mb-5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {profileApiError}
            </div>
          ) : null}

          <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField id="prof-name" label="Full Name" required error={profileErrors.name}>
                <input
                  id="prof-name"
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => {
                    setProfileForm((p) => ({ ...p, name: e.target.value }));
                    setProfileSaved(false);
                  }}
                  className={profileErrors.name ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>

              <FormField
                id="prof-email"
                label="Institutional Email"
                required
                error={profileErrors.email}
              >
                <input
                  id="prof-email"
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => {
                    setProfileForm((p) => ({ ...p, email: e.target.value }));
                    setProfileSaved(false);
                  }}
                  className={profileErrors.email ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                id="prof-dept"
                label="Department"
                required
                error={profileErrors.department}
              >
                <input
                  id="prof-dept"
                  type="text"
                  value={profileForm.department}
                  onChange={(e) => {
                    setProfileForm((p) => ({ ...p, department: e.target.value }));
                    setProfileSaved(false);
                  }}
                  className={profileErrors.department ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>

              <FormField id="prof-phone" label="Contact Number" error={profileErrors.phone}>
                <input
                  id="prof-phone"
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => {
                    setProfileForm((p) => ({ ...p, phone: e.target.value }));
                    setProfileSaved(false);
                  }}
                  className={profileErrors.phone ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs text-slate-600">
              <div>
                <span className="text-slate-500">Assigned Institution:</span>{' '}
                <strong className="font-medium text-slate-900">{currentProfile.tenantName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Enrollment / Staff ID:</span>{' '}
                <strong className="font-mono text-slate-900">{currentProfile.enrollmentId}</strong>
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {activeTab === 'notifications' ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-2xl space-y-4">
          <h2 className="text-base font-semibold text-[#0F294A]">Notification Preferences</h2>
          <p className="text-xs text-slate-500">
            Choose which library updates, new textbook alerts, and campus event reminders you
            receive.
          </p>
          <div className="divide-y divide-slate-200">
            {(
              [
                [
                  'newBooks',
                  'New Department E-Books',
                  'Notify when librarians upload syllabus textbooks for your department.',
                ],
                [
                  'libraryEvents',
                  'Workshops & Seminars',
                  'Receive announcements about citation sessions and campus seminars.',
                ],
                [
                  'readingReminders',
                  'Weekly Reading Summary',
                  'Digest of in-progress books and bookmarked exam notes.',
                ],
                [
                  'adminNotices',
                  'Platform & Institutional Notices',
                  'Scheduled maintenance windows and library policy updates.',
                ],
              ] as const
            ).map(([key, title, desc]) => (
              <label
                key={key}
                className="py-3.5 flex items-start justify-between gap-4 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={currentProfile.notifications[key]}
                  onChange={() => handleToggleNotification(key)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </label>
            ))}
          </div>
        </div>
      ) : null}

      {activeTab === 'password' ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-xl space-y-4">
          <h2 className="text-base font-semibold text-[#0F294A]">Update Password</h2>
          <p className="text-xs text-slate-600">
            Enter your current password to set a new password for your institutional account.
          </p>

          {passwordSuccess ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{passwordSuccess}</span>
            </div>
          ) : null}

          {passwordApiError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {passwordApiError}
            </div>
          ) : null}

          <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
            <FormField
              id="pw-current"
              label="Current Password"
              required
              error={passwordErrors.currentPassword}
            >
              <input
                id="pw-current"
                type="password"
                value={passwordForm.currentPassword}
                onChange={(e) => {
                  setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }));
                  setPasswordSuccess(null);
                  setPasswordApiError(null);
                }}
                className={passwordErrors.currentPassword ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>

            <FormField
              id="pw-new"
              label="New Password"
              required
              error={passwordErrors.newPassword}
              hint="Minimum 8 characters, different from current password."
            >
              <input
                id="pw-new"
                type="password"
                value={passwordForm.newPassword}
                onChange={(e) => {
                  setPasswordForm((p) => ({ ...p, newPassword: e.target.value }));
                  setPasswordSuccess(null);
                  setPasswordApiError(null);
                }}
                className={passwordErrors.newPassword ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>

            <FormField
              id="pw-confirm"
              label="Confirm New Password"
              required
              error={passwordErrors.confirmPassword}
            >
              <input
                id="pw-confirm"
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(e) => {
                  setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }));
                  setPasswordSuccess(null);
                  setPasswordApiError(null);
                }}
                className={passwordErrors.confirmPassword ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingPassword}
                className="rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] disabled:opacity-60"
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {activeTab === 'roles' ? (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <h2 className="text-base font-semibold text-[#0F294A]">Active Workspace View</h2>
            <p className="mt-1 text-xs text-slate-600">
              {isAuthenticated
                ? 'You are signed in with your institutional account. Sign out to switch accounts.'
                : 'Preview each role workspace and dashboard layout while exploring in guest mode.'}
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['SUPER_ADMIN', 'TENANT_ADMIN', 'STUDENT'] as const).map((targetRole) => (
                <button
                  key={targetRole}
                  type="button"
                  disabled={isAuthenticated && role !== targetRole}
                  onClick={() => handleRoleSwitch(targetRole)}
                  className={`rounded-md border p-4 text-left transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    role === targetRole
                      ? 'border-blue-600 bg-sky-50 text-[#0F294A]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold">{formatRoleLabel(targetRole)}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {role === targetRole
                      ? 'Currently active workspace'
                      : isAuthenticated
                        ? 'Assigned to your signed-in role'
                        : 'Switch & open dashboard'}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <h2 className="text-base font-semibold text-[#0F294A]">
              Quick Directory Navigation
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {ALL_SCREENS_INDEX.map((screen) => (
                <Link
                  key={screen.path}
                  to={screen.path}
                  className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-xs hover:bg-sky-50 hover:border-blue-200 transition-colors"
                >
                  <span className="font-medium text-[#0F294A]">{screen.label}</span>
                  <span className="text-slate-500">{screen.scope}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
