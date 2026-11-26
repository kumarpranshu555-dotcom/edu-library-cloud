import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';
import { api, ApiError, type PublicTenantOption } from '../../services/api';
import { validateRegister, type RegisterInput, type ValidationErrors } from '../../utils/validation';
import { FormField, INPUT_CLASS, INPUT_ERROR_CLASS } from '../../components/common/FormField';
import { BrandLogo } from '../../components/common/BrandLogo';

export function RegisterPage() {
  const { tenants: fallbackTenants, registerAccount, authHealth } = useAppContext();
  const navigate = useNavigate();

  const [publicTenants, setPublicTenants] = useState<PublicTenantOption[]>([]);
  const [accountRole, setAccountRole] = useState<'STUDENT' | 'TENANT_ADMIN'>('STUDENT');
  const [form, setForm] = useState<RegisterInput>({
    fullName: '',
    email: '',
    tenantId: '',
    enrollmentId: '',
    department: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  });
  const [errors, setErrors] = useState<ValidationErrors<keyof RegisterInput>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dbConnected = authHealth?.database.status === 'connected';

  useEffect(() => {
    if (!dbConnected) return;
    api
      .listPublicTenants()
      .then((res) => {
        setPublicTenants(res.tenants);
        if (res.tenants.length > 0) {
          setForm((prev) => ({ ...prev, tenantId: prev.tenantId || res.tenants[0].id }));
        }
      })
      .catch(() => {
        setPublicTenants([]);
      });
  }, [dbConnected]);

  const tenantOptions = publicTenants;

  const updateField = <K extends keyof RegisterInput>(key: K, value: RegisterInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setServerError(null);
    const validationErrors = validateRegister(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const assignedRole = await registerAccount({
        name: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        role: accountRole,
        tenantId: form.tenantId,
        enrollmentId: form.enrollmentId.trim().toUpperCase(),
        department: form.department.trim(),
      });
      navigate(
        assignedRole === 'TENANT_ADMIN' ? '/tenant-admin/dashboard' : '/student/dashboard'
      );
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : 'Unable to complete registration. Please check your details and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
        <Link to="/login" className="inline-flex items-center whitespace-nowrap">
          <BrandLogo variant="dark" size="sm" />
        </Link>
        <Link
          to="/login"
          className="text-sm font-medium text-blue-700 hover:underline whitespace-nowrap"
        >
          Back to Sign In
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg p-6 sm:p-8 shadow-2xs">
          <div className="pb-5 border-b border-slate-200">
            <h1 className="text-2xl font-bold text-[#0F294A]">
              Institutional Account Registration
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Register as a student or college librarian under your participating academic
              institution.
            </p>
          </div>

          {!dbConnected && authHealth ? (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900 leading-relaxed">
              <strong className="font-semibold">Service Temporarily Unavailable:</strong> Account
              registration is currently offline. Please try again in a few moments.
            </div>
          ) : null}

          {serverError ? (
            <div
              role="alert"
              className="mt-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {serverError}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <span className="block text-sm font-medium text-slate-800 mb-2">Account Type</span>
              <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setAccountRole('STUDENT')}
                  className={`px-4 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    accountRole === 'STUDENT'
                      ? 'bg-white text-[#0F294A] shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Student Account
                </button>
                <button
                  type="button"
                  onClick={() => setAccountRole('TENANT_ADMIN')}
                  className={`px-4 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    accountRole === 'TENANT_ADMIN'
                      ? 'bg-white text-[#0F294A] shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  College Librarian / Tenant Admin
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField id="reg-name" label="Full Name" required error={errors.fullName}>
                <input
                  id="reg-name"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  placeholder="e.g., Siddharth Joshi"
                  className={errors.fullName ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>

              <FormField id="reg-email" label="Institutional Email" required error={errors.email}>
                <input
                  id="reg-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="name@college.edu.in"
                  className={errors.email ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                id="reg-tenant"
                label="College / Institution"
                required
                error={errors.tenantId}
              >
                <select
                  id="reg-tenant"
                  value={form.tenantId}
                  onChange={(e) => updateField('tenantId', e.target.value)}
                  className={errors.tenantId ? INPUT_ERROR_CLASS : INPUT_CLASS}
                >
                  <option value="">Select institution</option>
                  {tenantOptions.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.name} ({tenant.code})
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                id="reg-enrollment"
                label={
                  accountRole === 'STUDENT' ? 'Enrollment / Roll Number' : 'Staff / Librarian ID'
                }
                required
                error={errors.enrollmentId}
              >
                <input
                  id="reg-enrollment"
                  type="text"
                  value={form.enrollmentId}
                  onChange={(e) => updateField('enrollmentId', e.target.value)}
                  placeholder={accountRole === 'STUDENT' ? 'MCA-2026-104' : 'LIB-SXIT-04'}
                  className={errors.enrollmentId ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>
            </div>

            <FormField
              id="reg-department"
              label="Department / Program"
              required
              error={errors.department}
            >
              <input
                id="reg-department"
                type="text"
                value={form.department}
                onChange={(e) => updateField('department', e.target.value)}
                placeholder="e.g., Master of Computer Applications (MCA)"
                className={errors.department ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                id="reg-password"
                label="Password"
                required
                error={errors.password}
                hint="Minimum 8 characters"
              >
                <input
                  id="reg-password"
                  type="password"
                  value={form.password}
                  onChange={(e) => updateField('password', e.target.value)}
                  placeholder="Create a password"
                  className={errors.password ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>

              <FormField
                id="reg-confirm-password"
                label="Confirm Password"
                required
                error={errors.confirmPassword}
              >
                <input
                  id="reg-confirm-password"
                  type="password"
                  value={form.confirmPassword}
                  onChange={(e) => updateField('confirmPassword', e.target.value)}
                  placeholder="Re-enter password"
                  className={errors.confirmPassword ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>
            </div>

            <div>
              <label className="inline-flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  id="reg-terms"
                  type="checkbox"
                  checked={form.acceptedTerms}
                  onChange={(e) => updateField('acceptedTerms', e.target.checked)}
                  className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>
                  I confirm this account is for academic study under the selected college or
                  institution.
                </span>
              </label>
              {errors.acceptedTerms ? (
                <p className="mt-1 text-xs font-medium text-red-600" role="alert">
                  {errors.acceptedTerms}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <p className="text-xs text-slate-600">
                Already registered?{' '}
                <Link to="/login" className="font-semibold text-blue-700 hover:underline">
                  Sign in here
                </Link>
              </p>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-md bg-[#0F294A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#163A66] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {isSubmitting ? 'Creating Account...' : 'Submit Registration'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
