import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { Book } from '../../types';
import { api, ApiError } from '../../services/api';
import { isAuthTokenError } from '../../utils/authSession';
import {
  clampPdfPage,
  DEFAULT_PDF_ZOOM,
  formatZoomPercent,
  MAX_PDF_ZOOM,
  MIN_PDF_ZOOM,
  stepPdfZoom,
} from '../../utils/pdfReader';
import { Modal } from '../common/Modal';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface AuthorizedPdfReaderModalProps {
  isOpen: boolean;
  onClose: () => void;
  book: Book;
  isAuthenticated: boolean;
  isBookmarked: boolean;
  onToggleBookmark: (page: number) => void;
  onLogProgress: (page: number) => void;
}

export function AuthorizedPdfReaderModal({
  isOpen,
  onClose,
  book,
  isAuthenticated,
  isBookmarked,
  onToggleBookmark,
  onLogProgress,
}: AuthorizedPdfReaderModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState<number>(Math.max(1, book.pages || 1));
  const [downloadName, setDownloadName] = useState<string>(book.pdfFileName || `${book.title}.pdf`);
  const [loading, setLoading] = useState(false);
  const [renderingPage, setRenderingPage] = useState(false);
  const [pageRenderedCount, setPageRenderedCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState<number>(DEFAULT_PDF_ZOOM);
  const [progressSavedNote, setProgressSavedNote] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onLogProgressRef = useRef(onLogProgress);
  onLogProgressRef.current = onLogProgress;

  // 1. Fetch the authenticated PDF Blob from GET /api/books/:id/pdf
  useEffect(() => {
    if (!isOpen) return;

    setCurrentPage(1);
    setZoom(DEFAULT_PDF_ZOOM);
    setProgressSavedNote(null);
    setErrorMsg(null);
    setNeedsLogin(false);
    setPdfBytes(null);
    setPdfDoc(null);
    setPageRenderedCount(0);
    setTotalPages(Math.max(1, book.pages || 1));

    if (!isAuthenticated) {
      setNeedsLogin(true);
      setErrorMsg('Sign in with your institutional account to open and read this textbook.');
      return;
    }

    if (!book.hasPdfFile) {
      setErrorMsg(
        'No PDF document has been attached to this title yet.'
      );
      return;
    }

    let revoked = false;
    let createdObjectUrl: string | null = null;
    setLoading(true);

    api
      .fetchBookPdfBlob(book.id)
      .then(async ({ blob, fileName }) => {
        if (revoked) return;
        const arrayBuf = await blob.arrayBuffer();
        if (revoked) return;
        createdObjectUrl = URL.createObjectURL(blob);
        setBlobUrl(createdObjectUrl);
        setPdfBytes(new Uint8Array(arrayBuf));
        setDownloadName(fileName);
        onLogProgressRef.current(1);
      })
      .catch((error) => {
        if (revoked) return;
        if (error instanceof ApiError) {
          if (isAuthTokenError(error.status, error.code)) {
            setNeedsLogin(true);
            setErrorMsg(
              'Your session has expired. Please sign in again to continue reading.'
            );
          } else {
            setErrorMsg(error.message);
          }
        } else {
          setErrorMsg('Unable to load the PDF document. Please try again.');
        }
      })
      .finally(() => {
        if (!revoked) {
          setLoading(false);
        }
      });

    return () => {
      revoked = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
      setBlobUrl(null);
      setPdfBytes(null);
    };
  }, [isOpen, book.id, book.hasPdfFile, book.pages, isAuthenticated]);

  // 2. Parse the PDF bytes in memory using PDF.js (avoiding nested iframe Chrome PDF plugin restrictions)
  useEffect(() => {
    if (!pdfBytes) {
      setPdfDoc(null);
      return;
    }

    let cancelled = false;
    let loadedDocument: PDFDocumentProxy | null = null;

    // Pass a copy of the buffer because PDF.js may transfer the ArrayBuffer to its web worker
    const dataCopy = pdfBytes.slice();
    const loadingTask = pdfjsLib.getDocument({
      data: dataCopy,
    });

    loadingTask.promise
      .then((doc) => {
        if (cancelled) {
          void doc.cleanup();
          return;
        }
        loadedDocument = doc;
        setPdfDoc(doc);
        setTotalPages(Math.max(1, doc.numPages));
        setCurrentPage((prev) => clampPdfPage(prev, doc.numPages));
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg(
            'Unable to render PDF pages in the embedded viewer. Use "Open Tab" or "Download" above to view the document.'
          );
        }
      });

    return () => {
      cancelled = true;
      if (loadedDocument) {
        void loadedDocument.cleanup();
      }
      void loadingTask.destroy().catch(() => {});
    };
  }, [pdfBytes]);

  // 3. Render the selected PDF page onto the HTML5 <canvas> whenever page or zoom changes
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;

    let cancelled = false;
    let activeRenderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    const safePageNumber = clampPdfPage(currentPage, pdfDoc.numPages);
    setRenderingPage(true);

    pdfDoc
      .getPage(safePageNumber)
      .then((page) => {
        if (cancelled || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssViewport = page.getViewport({ scale: zoom });
        const renderViewport = page.getViewport({ scale: zoom * dpr });

        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        const renderTask = page.render({
          canvasContext: context,
          canvas,
          viewport: renderViewport,
        });
        activeRenderTask = renderTask;
        return renderTask.promise;
      })
      .then(() => {
        if (!cancelled) {
          setPageRenderedCount((c) => c + 1);
        }
      })
      .catch((err: unknown) => {
        const errName = (err as { name?: string } | null)?.name;
        if (!cancelled && errName !== 'RenderingCancelledException') {
          setErrorMsg(
            'Unable to render this PDF page. You can still open the PDF in a new tab or download it.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRenderingPage(false);
        }
      });

    return () => {
      cancelled = true;
      if (activeRenderTask) {
        try {
          activeRenderTask.cancel();
        } catch {
          // Ignore cancellation errors
        }
      }
    };
  }, [pdfDoc, currentPage, zoom]);

  const goToPage = (targetPage: number) => {
    const next = clampPdfPage(targetPage, totalPages);
    setCurrentPage(next);
  };

  const handleSaveProgress = () => {
    const safePage = clampPdfPage(currentPage, totalPages);
    setCurrentPage(safePage);
    onLogProgress(safePage);
    setProgressSavedNote(`Saved reading progress at page ${safePage} of ${totalPages}.`);
    window.setTimeout(() => setProgressSavedNote(null), 2500);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={book.title}
      subtitle={`${book.author} · Digital Library Reader`}
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-3">
        {/* Top Security & Reader Control Bar */}
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="h-3.5 w-3.5 text-[#0F294A] shrink-0" aria-hidden="true" />
            <span className="truncate font-medium text-[#0F294A]">
              {book.tenantName} · Digital Library Edition
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {/* Page Navigation */}
            <button
              type="button"
              aria-label="Previous PDF page"
              disabled={!pdfDoc || currentPage <= 1}
              onClick={() => goToPage(currentPage - 1)}
              className="inline-flex items-center justify-center rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <label htmlFor="reader-page-input" className="text-slate-600">
              Page:
            </label>
            <input
              id="reader-page-input"
              type="number"
              min={1}
              max={totalPages}
              value={currentPage}
              onChange={(e) => goToPage(Number(e.target.value) || 1)}
              className="w-14 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono text-slate-900 text-center"
            />
            <span className="text-slate-500 font-mono">/ {totalPages}</span>
            <button
              type="button"
              aria-label="Next PDF page"
              disabled={!pdfDoc || currentPage >= totalPages}
              onClick={() => goToPage(currentPage + 1)}
              className="inline-flex items-center justify-center rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {/* Zoom Controls */}
            <div className="hidden sm:flex items-center gap-1 pl-1.5 ml-1 border-l border-slate-200">
              <button
                type="button"
                aria-label="Zoom out PDF"
                disabled={!pdfDoc || zoom <= MIN_PDF_ZOOM}
                onClick={() => setZoom((z) => stepPdfZoom(z, 'out'))}
                className="inline-flex items-center justify-center rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="font-mono text-[11px] text-slate-600 w-11 text-center tabular-nums">
                {formatZoomPercent(zoom)}
              </span>
              <button
                type="button"
                aria-label="Zoom in PDF"
                disabled={!pdfDoc || zoom >= MAX_PDF_ZOOM}
                onClick={() => setZoom((z) => stepPdfZoom(z, 'in'))}
                className="inline-flex items-center justify-center rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Reset PDF zoom"
                disabled={!pdfDoc || zoom === DEFAULT_PDF_ZOOM}
                onClick={() => setZoom((z) => stepPdfZoom(z, 'reset'))}
                className="inline-flex items-center justify-center rounded border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>

            {/* Progress & Bookmark Actions */}
            <button
              type="button"
              disabled={!isAuthenticated}
              onClick={handleSaveProgress}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0F294A] hover:bg-slate-100 disabled:opacity-50"
            >
              Save Progress
            </button>
            <button
              type="button"
              disabled={!isAuthenticated}
              onClick={() => onToggleBookmark(currentPage)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {isBookmarked ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bookmarked</span>
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bookmark</span>
                </>
              )}
            </button>
            {blobUrl ? (
              <>
                <a
                  href={blobUrl}
                  download={downloadName}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download</span>
                </a>
                <a
                  href={blobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded bg-[#0F294A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#163A66]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open Tab</span>
                </a>
              </>
            ) : null}
          </div>
        </div>

        {progressSavedNote ? (
          <div
            role="status"
            className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800"
          >
            {progressSavedNote}
          </div>
        ) : null}

        {loading ? (
          <div className="h-[65vh] min-h-[380px] rounded-md border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-3 text-sm text-slate-600">
            <Loader2 className="h-6 w-6 animate-spin text-[#0F294A]" aria-hidden="true" />
            <span>Loading document pages...</span>
          </div>
        ) : errorMsg ? (
          <div
            role="alert"
            className="rounded-md border border-amber-200 bg-amber-50 p-6 text-center space-y-3"
          >
            <FileText className="h-8 w-8 text-amber-700 mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-amber-950">{errorMsg}</p>
            {needsLogin ? (
              <div>
                <Link
                  to="/login"
                  state={{ from: `/books/${book.id}`, reason: errorMsg }}
                  onClick={onClose}
                  className="inline-flex items-center rounded-md bg-[#0F294A] px-4 py-2 text-xs font-medium text-white hover:bg-[#163A66]"
                >
                  Sign In to Read
                </Link>
              </div>
            ) : null}
          </div>
        ) : pdfBytes ? (
          <div
            data-testid="pdfjs-canvas-viewer"
            data-rendered-pages={pageRenderedCount}
            data-current-page={currentPage}
            data-total-pages={totalPages}
            className="relative rounded-md border border-slate-200 bg-slate-100 h-[68vh] min-h-[420px] overflow-auto flex justify-center items-start p-4"
          >
            {(!pdfDoc || renderingPage) && (
              <div className="sticky top-2 z-10 inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white/95 px-3 py-1.5 text-xs text-slate-700 shadow-xs">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F294A]" aria-hidden="true" />
                <span>Rendering page {currentPage}...</span>
              </div>
            )}
            <canvas
              ref={canvasRef}
              aria-label={`PDF page ${currentPage} of ${totalPages} for ${book.title}`}
              className="bg-white shadow-sm border border-slate-200 max-w-none"
            />
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
