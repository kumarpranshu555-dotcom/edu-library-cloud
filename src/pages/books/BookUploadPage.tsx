import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileText, Lock, Upload } from 'lucide-react';
import type { BookAvailability, BookDepartment } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { ApiError, getApiToken } from '../../services/api';
import { isAuthTokenError } from '../../utils/authSession';
import {
  validateBookUpload,
  type BookUploadInput,
  type ValidationErrors,
} from '../../utils/validation';
import { PageHeader } from '../../components/common/PageHeader';
import { FormField, INPUT_CLASS, INPUT_ERROR_CLASS } from '../../components/common/FormField';

const DEPARTMENTS: BookDepartment[] = [
  'Computer Applications',
  'Computer Science',
  'Database Systems',
  'Cloud Computing',
  'Software Engineering',
  'Data Science',
  'Mathematics',
  'Management',
];

export function BookUploadPage() {
  const { role, currentProfile, tenants, addBook, isAuthenticated, authHealth } = useAppContext();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultTenantId =
    role === 'TENANT_ADMIN' && currentProfile.tenantId !== 'platform'
      ? currentProfile.tenantId
      : tenants[0]?.id ?? '';

  const [form, setForm] = useState<BookUploadInput>({
    title: '',
    author: '',
    isbn: '',
    publisher: '',
    edition: '1st Edition',
    publicationYear: '2025',
    department: 'Computer Applications',
    pages: '',
    tenantId: defaultTenantId,
    description: '',
    pdfFileName: '',
    pdfFileSizeMb: 0,
  });
  const [selectedPdfFile, setSelectedPdfFile] = useState<File | null>(null);
  const [language, setLanguage] = useState('English');
  const [availability, setAvailability] = useState<BookAvailability>('Available');
  const [errors, setErrors] = useState<ValidationErrors<keyof BookUploadInput>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdBookId, setCreatedBookId] = useState<string | null>(null);

  const storageInfo = authHealth?.storage;
  const maxUploadMb = storageInfo?.maxUploadMb ?? 25;
  const canUploadBooks =
    isAuthenticated && Boolean(getApiToken()) && (role === 'SUPER_ADMIN' || role === 'TENANT_ADMIN');

  useEffect(() => {
    setForm((prev) => {
      if (role === 'TENANT_ADMIN' && currentProfile.tenantId !== 'platform') {
        return prev.tenantId === currentProfile.tenantId
          ? prev
          : { ...prev, tenantId: currentProfile.tenantId };
      }
      const isValidTenant = tenants.some((t) => t.id === prev.tenantId);
      if (!isValidTenant && tenants[0]?.id) {
        return { ...prev, tenantId: tenants[0].id };
      }
      return prev;
    });
  }, [role, currentProfile.tenantId, tenants]);

  const updateField = <K extends keyof BookUploadInput>(key: K, value: BookUploadInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleFileSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const sizeMb = Math.max(0.01, Number((file.size / (1024 * 1024)).toFixed(2)));
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setSelectedPdfFile(null);
      updateField('pdfFileName', '');
      updateField('pdfFileSizeMb', 0);
      setErrors((prev) => ({
        ...prev,
        pdfFileName: 'Please select a valid PDF (.pdf) document.',
      }));
      return;
    }

    if (file.size > maxUploadMb * 1024 * 1024) {
      setSelectedPdfFile(null);
      updateField('pdfFileName', '');
      updateField('pdfFileSizeMb', 0);
      setErrors((prev) => ({
        ...prev,
        pdfFileName: `Selected PDF exceeds the ${maxUploadMb} MB file size limit.`,
      }));
      return;
    }

    setSelectedPdfFile(file);
    updateField('pdfFileName', file.name);
    updateField('pdfFileSizeMb', sizeMb);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setServerError(null);
    setNeedsReauth(false);
    setCreatedBookId(null);

    const validationErrors = validateBookUpload(form);
    if (!selectedPdfFile) {
      validationErrors.pdfFileName = 'Please choose a PDF (.pdf) file to upload.';
    } else if (selectedPdfFile.size > maxUploadMb * 1024 * 1024) {
      validationErrors.pdfFileName = `Selected PDF exceeds the ${maxUploadMb} MB file size limit.`;
    }
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    if (!isAuthenticated || !getApiToken()) {
      setNeedsReauth(true);
      setServerError('Sign in as a Super Admin or Tenant Admin before uploading a PDF e-book.');
      return;
    }

    if (role !== 'SUPER_ADMIN' && role !== 'TENANT_ADMIN') {
      setServerError('Only Super Admin or Tenant Admin accounts can upload e-books.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await addBook({
        isbn: form.isbn.trim(),
        title: form.title.trim(),
        author: form.author.trim(),
        publisher: form.publisher.trim(),
        edition: form.edition.trim() || '1st Edition',
        publicationYear: Number(form.publicationYear),
        department: form.department as BookDepartment,
        language,
        pages: Number(form.pages),
        fileSizeMb: form.pdfFileSizeMb || 0.01,
        format: 'PDF',
        availability,
        description: form.description.trim(),
        pdfFileName: selectedPdfFile!.name,
        pdfFile: selectedPdfFile,
        // Backend strictly ignores tenantId for TENANT_ADMIN and reads from JWT;
        // SUPER_ADMIN passes the selected target college tenantId.
        tenantId: role === 'SUPER_ADMIN' ? form.tenantId : undefined,
      });

      setCreatedBookId(created.id);
      setSelectedPdfFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setForm({
        title: '',
        author: '',
        isbn: '',
        publisher: '',
        edition: '1st Edition',
        publicationYear: '2025',
        department: 'Computer Applications',
        pages: '',
        tenantId: defaultTenantId,
        description: '',
        pdfFileName: '',
        pdfFileSizeMb: 0,
      });
      setErrors({});
    } catch (error) {
      if (error instanceof ApiError && isAuthTokenError(error.status, error.code)) {
        setNeedsReauth(true);
        setServerError('Your session has expired. Please sign in again.');
      } else {
        setServerError(
          error instanceof ApiError
            ? error.message
            : 'Unable to upload the PDF. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Upload & Catalog New E-Book"
        description="Add a new academic textbook or reference document to your institution's digital library catalog."
        actions={
          <Link
            to="/books"
            className="inline-flex items-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Back to Catalog
          </Link>
        }
      />

      {createdBookId ? (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">PDF uploaded successfully</p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Your document is ready to read and has been added to the institutional catalog.
              </p>
            </div>
          </div>
          <Link
            to={`/books/${createdBookId}`}
            className="inline-flex items-center justify-center rounded-md bg-[#0F294A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163A66] whitespace-nowrap shrink-0"
          >
            Open Book & Reader
          </Link>
        </div>
      ) : null}

      {!canUploadBooks ? (
        <div
          role="status"
          className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
        >
          <span>
            {!isAuthenticated
              ? 'Sign in with a Super Admin or Tenant Admin account to upload PDF e-books.'
              : 'Only Super Admin and Tenant Admin accounts are permitted to upload e-books.'}
          </span>
          {!isAuthenticated ? (
            <Link
              to="/login"
              state={{
                from: '/books/upload',
                reason: 'Sign in as Super Admin or Tenant Admin to upload e-books.',
              }}
              className="font-semibold text-[#0F294A] underline hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              Sign In to Upload
            </Link>
          ) : null}
        </div>
      ) : null}

      {serverError ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <span>
            <strong className="font-semibold">Upload failed:</strong> {serverError}
          </span>
          {needsReauth ? (
            <Link
              to="/login"
              state={{ from: '/books/upload', reason: serverError }}
              className="font-semibold text-red-900 underline hover:text-red-700 whitespace-nowrap shrink-0"
            >
              Sign In Again
            </Link>
          ) : null}
        </div>
      ) : null}

      <div
        className={`rounded-md border px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5 ${
          storageInfo?.configured !== false
            ? 'border-sky-200 bg-sky-50 text-slate-700'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}
      >
        <Lock className="h-4 w-4 shrink-0 mt-0.5 text-[#0F294A]" aria-hidden="true" />
        <div>
          <strong className="font-semibold text-[#0F294A]">
            {storageInfo?.configured !== false
              ? 'Institutional Document Guidelines: '
              : 'Document Upload Unavailable: '}
          </strong>
          {storageInfo?.configured !== false
            ? `Accepted format is PDF (.pdf) up to ${maxUploadMb} MB. Uploaded textbooks and reference materials are available exclusively to authorized members of the assigned college.`
            : 'Document storage is temporarily unavailable. Please contact your platform administrator.'}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6"
      >
        <div>
          <h2 className="text-base font-semibold text-[#0F294A] pb-3 border-b border-slate-200">
            1. Bibliographic Information
          </h2>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField id="book-title" label="Book Title" required error={errors.title}>
              <input
                id="book-title"
                type="text"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="e.g., Distributed Cloud Architecture"
                className={errors.title ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>

            <FormField id="book-author" label="Author(s)" required error={errors.author}>
              <input
                id="book-author"
                type="text"
                value={form.author}
                onChange={(e) => updateField('author', e.target.value)}
                placeholder="e.g., Dr. Andrew S. Tanenbaum"
                className={errors.author ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>

            <FormField
              id="book-isbn"
              label="ISBN-10 or ISBN-13"
              required
              error={errors.isbn}
              hint="Format: 978-0-134-68599-1"
            >
              <input
                id="book-isbn"
                type="text"
                value={form.isbn}
                onChange={(e) => updateField('isbn', e.target.value)}
                placeholder="978-0-134-68599-1"
                className={errors.isbn ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>

            <FormField id="book-publisher" label="Publisher" required error={errors.publisher}>
              <input
                id="book-publisher"
                type="text"
                value={form.publisher}
                onChange={(e) => updateField('publisher', e.target.value)}
                placeholder="e.g., Pearson Academic"
                className={errors.publisher ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField id="book-edition" label="Edition">
                <input
                  id="book-edition"
                  type="text"
                  value={form.edition}
                  onChange={(e) => updateField('edition', e.target.value)}
                  placeholder="2nd Edition"
                  className={INPUT_CLASS}
                />
              </FormField>
              <FormField
                id="book-year"
                label="Publication Year"
                required
                error={errors.publicationYear}
              >
                <input
                  id="book-year"
                  type="number"
                  value={form.publicationYear}
                  onChange={(e) => updateField('publicationYear', e.target.value)}
                  placeholder="2025"
                  className={errors.publicationYear ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField id="book-pages" label="Page Count" required error={errors.pages}>
                <input
                  id="book-pages"
                  type="number"
                  value={form.pages}
                  onChange={(e) => updateField('pages', e.target.value)}
                  placeholder="480"
                  className={errors.pages ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
              </FormField>
              <FormField id="book-language" label="Language">
                <select
                  id="book-language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Marathi">Marathi</option>
                </select>
              </FormField>
            </div>
          </div>
        </div>

        <div>
          <h2 className="text-base font-semibold text-[#0F294A] pb-3 border-b border-slate-200">
            2. Academic Classification & Tenant Assignment
          </h2>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <FormField id="book-dept" label="Department" required error={errors.department}>
              <select
                id="book-dept"
                value={form.department}
                onChange={(e) => updateField('department', e.target.value)}
                className={errors.department ? INPUT_ERROR_CLASS : INPUT_CLASS}
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="book-tenant"
              label="Assigned College"
              required
              error={errors.tenantId}
              hint={
                role === 'TENANT_ADMIN'
                  ? 'Automatically assigned to your college.'
                  : undefined
              }
            >
              <select
                id="book-tenant"
                value={form.tenantId}
                disabled={role === 'TENANT_ADMIN'}
                onChange={(e) => updateField('tenantId', e.target.value)}
                className={errors.tenantId ? INPUT_ERROR_CLASS : INPUT_CLASS}
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="book-availability" label="Access Policy">
              <select
                id="book-availability"
                value={availability}
                onChange={(e) => setAvailability(e.target.value as BookAvailability)}
                className={INPUT_CLASS}
              >
                <option value="Available">Available to All Students</option>
                <option value="Reference Only">Reference Only</option>
                <option value="Archived">Archived</option>
              </select>
            </FormField>
          </div>

          <div className="mt-4">
            <FormField
              id="book-description"
              label="Abstract / Synopsis"
              required
              error={errors.description}
              hint="Minimum 20 characters describing course topics covered."
            >
              <textarea
                id="book-description"
                rows={3}
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Summarize the key modules, syllabus alignment, and academic focus of this textbook..."
                className={errors.description ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
          </div>
        </div>

        <div>
          <h2 className="text-base font-semibold text-[#0F294A] pb-3 border-b border-slate-200">
            3. Document File Upload
          </h2>

          <div className="mt-4 space-y-3">
            <FormField
              id="book-file-input"
              label="Select PDF Document"
              required
              error={errors.pdfFileName}
              hint={`Accepted format: PDF (.pdf) up to ${maxUploadMb} MB.`}
            >
              <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md bg-white border border-slate-200 text-[#0F294A] shrink-0">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {selectedPdfFile
                        ? `${selectedPdfFile.name} (${form.pdfFileSizeMb} MB)`
                        : 'No PDF document selected yet'}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Choose a PDF textbook or syllabus document from your device to attach to this
                      catalog entry.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <label
                    htmlFor="book-file-input"
                    className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{selectedPdfFile ? 'Change PDF' : 'Choose PDF File'}</span>
                  </label>
                  <input
                    ref={fileInputRef}
                    id="book-file-input"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleFileSelection}
                    className="sr-only"
                  />
                </div>
              </div>
            </FormField>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <Link
            to="/books"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md bg-[#0F294A] px-5 py-2 text-sm font-medium text-white hover:bg-[#163A66] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isSubmitting ? 'Uploading PDF & Saving...' : 'Upload PDF & Save E-Book'}
          </button>
        </div>
      </form>
    </div>
  );
}
