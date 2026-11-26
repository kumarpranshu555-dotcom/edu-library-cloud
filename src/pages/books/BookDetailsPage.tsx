import React, { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Upload,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { ApiError } from '../../services/api';
import { BookCover } from '../../components/common/BookCover';
import { StatusText } from '../../components/common/StatusText';
import { EmptyState } from '../../components/common/EmptyState';
import { AuthorizedPdfReaderModal } from '../../components/books/AuthorizedPdfReaderModal';

export function BookDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    books,
    bookmarks,
    role,
    isAuthenticated,
    authHealth,
    toggleBookmark,
    recordReadingVisit,
    uploadBookPdf,
  } = useAppContext();

  const [readerOpen, setReaderOpen] = useState(false);
  const [pdfUploadError, setPdfUploadError] = useState<string | null>(null);
  const [pdfUploadSuccess, setPdfUploadSuccess] = useState<string | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const book = books.find((item) => item.id === id);

  if (!book) {
    return (
      <div className="space-y-4">
        <Link
          to="/books"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to E-Books Catalog</span>
        </Link>
        <EmptyState
          title="E-Book record not found"
          description="The requested book identifier does not match any catalog entry within your authorized tenant."
          actionLabel="Return to Catalog"
          onAction={() => navigate('/books')}
        />
      </div>
    );
  }

  const isBookmarked = bookmarks.some((b) => b.bookId === book.id);
  const canManagePdf = isAuthenticated && (role === 'SUPER_ADMIN' || role === 'TENANT_ADMIN');
  const maxUploadMb = authHealth?.storage?.maxUploadMb ?? 25;
  const relatedBooks = books
    .filter((item) => item.id !== book.id && item.department === book.department)
    .slice(0, 3);

  const handleOpenReader = () => {
    setReaderOpen(true);
  };

  const handleAttachPdf = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPdfUploadError(null);
    setPdfUploadSuccess(null);

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setPdfUploadError('Please select a valid PDF (.pdf) document.');
      return;
    }
    if (file.size > maxUploadMb * 1024 * 1024) {
      setPdfUploadError(`PDF file exceeds the maximum allowed size of ${maxUploadMb} MB.`);
      return;
    }

    setUploadingPdf(true);
    try {
      const updated = await uploadBookPdf(book.id, file);
      setPdfUploadSuccess(
        `PDF uploaded successfully (${updated.pdfFileName || file.name}). Your document is ready to read.`
      );
    } catch (error) {
      setPdfUploadError(
        error instanceof ApiError
          ? error.message
          : 'Unable to upload the PDF. Please try again.'
      );
    } finally {
      setUploadingPdf(false);
      if (replaceInputRef.current) {
        replaceInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <Link
          to="/books"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to E-Books Catalog</span>
        </Link>
      </div>

      {/* Main Details Split */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-4">
          <BookCover
            src={book.coverImage}
            title={book.title}
            department={book.department}
            className="aspect-[3/4] w-full max-w-xs mx-auto lg:max-w-none"
          />

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleOpenReader}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163A66] transition-colors whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>{book.hasPdfFile ? 'Read PDF in Browser' : 'Open PDF Reader'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void toggleBookmark(book.id, 1).catch(() => {});
              }}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isBookmarked
                  ? 'border-blue-300 bg-sky-50 text-[#0F294A]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isBookmarked ? (
                <>
                  <BookmarkCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Saved in Bookmarks</span>
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                  <span>Save to Bookmarks</span>
                </>
              )}
            </button>

            {canManagePdf ? (
              <div className="pt-1">
                <label
                  htmlFor="attach-book-pdf-input"
                  className={`w-full cursor-pointer inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-medium text-[#0F294A] hover:bg-sky-50 hover:border-blue-300 transition-colors whitespace-nowrap ${
                    uploadingPdf ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {uploadingPdf
                      ? 'Uploading PDF...'
                      : book.hasPdfFile
                        ? 'Replace PDF File'
                        : 'Attach PDF File'}
                  </span>
                </label>
                <input
                  ref={replaceInputRef}
                  id="attach-book-pdf-input"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleAttachPdf}
                  className="sr-only"
                />
              </div>
            ) : null}

            {pdfUploadSuccess ? (
              <p
                role="status"
                className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
              >
                {pdfUploadSuccess}
              </p>
            ) : null}

            {pdfUploadError ? (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                {pdfUploadError}
              </p>
            ) : null}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="pb-5 border-b border-slate-200">
            <p className="text-xs font-medium text-blue-700">
              {book.department} · {book.edition} · {book.publicationYear}
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#0F294A] tracking-tight [text-wrap:balance]">
              {book.title}
            </h1>
            <p className="mt-2 text-sm text-slate-700">By {book.author}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <StatusText status={book.availability} />
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{book.pages} pages</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {book.format} ({book.fileSizeMb} MB)
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {book.readCount} reads
              </span>
            </div>
          </div>

          <div>
            <h2 className="text-base font-semibold text-[#0F294A]">Synopsis</h2>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">{book.description}</p>
          </div>

          {/* Bibliographic Metadata Grid */}
          <div>
            <h2 className="text-base font-semibold text-[#0F294A] mb-3">
              Bibliographic & Repository Details
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 border-t border-slate-200 pt-3 text-sm">
              <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                <dt className="text-slate-500">ISBN</dt>
                <dd className="font-mono text-xs text-slate-900">{book.isbn}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                <dt className="text-slate-500">Publisher</dt>
                <dd className="text-slate-900 text-right">{book.publisher}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                <dt className="text-slate-500">Language</dt>
                <dd className="text-slate-900">{book.language}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                <dt className="text-slate-500">Tenant Institution</dt>
                <dd className="text-slate-900 text-right">{book.tenantName}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                <dt className="text-slate-500">Cataloged By</dt>
                <dd className="text-slate-900">{book.uploadedBy}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                <dt className="text-slate-500">Date Added</dt>
                <dd className="font-mono text-xs text-slate-900">{book.uploadedDate}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1 border-b border-slate-100 sm:col-span-2">
                <dt className="text-slate-500">Digital Edition Status</dt>
                <dd className="text-xs font-medium text-right text-slate-900">
                  {book.hasPdfFile
                    ? `Your document is ready to read (${book.pdfFileName || 'PDF Edition'})`
                    : 'Catalog record only — PDF edition not attached yet'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Table of Contents */}
          <div>
            <h2 className="text-base font-semibold text-[#0F294A] mb-3">Chapter Outline</h2>
            <ol className="divide-y divide-slate-100 border border-slate-200 rounded-md">
              {book.chapters.map((chapter, index) => (
                <li
                  key={chapter}
                  className="px-4 py-2.5 text-sm text-slate-700 flex items-center justify-between gap-4"
                >
                  <span>{chapter}</span>
                  <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                    Unit {index + 1}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      {/* Related Textbooks */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#0F294A]">Related Academic Titles</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {relatedBooks.map((item) => (
            <Link
              key={item.id}
              to={`/books/${item.id}`}
              className="bg-white border border-slate-200 rounded-lg p-4 flex gap-3.5 hover:border-blue-300 transition-colors"
            >
              <BookCover
                src={item.coverImage}
                title={item.title}
                department={item.department}
                className="h-20 w-15 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs text-slate-500 truncate">{item.department}</p>
                <h3 className="mt-0.5 text-sm font-semibold text-[#0F294A] line-clamp-2">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-slate-600 truncate">{item.author}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Authorized In-Browser PDF Reader */}
      <AuthorizedPdfReaderModal
        isOpen={readerOpen}
        onClose={() => setReaderOpen(false)}
        book={book}
        isAuthenticated={isAuthenticated}
        isBookmarked={isBookmarked}
        onToggleBookmark={(page) => {
          void toggleBookmark(book.id, page).catch(() => {});
        }}
        onLogProgress={(page) => {
          void recordReadingVisit(book, page).catch(() => {});
        }}
      />
    </div>
  );
}
