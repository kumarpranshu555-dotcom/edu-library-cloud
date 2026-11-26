import path from 'node:path';

export const DEFAULT_MAX_PDF_UPLOAD_MB = 25;
export const ABSOLUTE_MAX_PDF_UPLOAD_MB = 50;
const PDF_MAGIC_HEADER = Buffer.from('%PDF-', 'ascii');

export function getMaxPdfUploadBytes(configuredMb?: number): number {
  const safeMb =
    typeof configuredMb === 'number' && Number.isFinite(configuredMb) && configuredMb > 0
      ? Math.min(Math.max(1, configuredMb), ABSOLUTE_MAX_PDF_UPLOAD_MB)
      : DEFAULT_MAX_PDF_UPLOAD_MB;
  return Math.floor(safeMb * 1024 * 1024);
}

/**
 * Verifies the uploaded binary starts with the standard PDF magic bytes (%PDF-).
 * This blocks renamed HTML, JS, or executable files pretending to be PDFs.
 */
export function hasPdfMagicBytes(buffer: Buffer): boolean {
  if (!Buffer.isBuffer(buffer) || buffer.length < PDF_MAGIC_HEADER.length) {
    return false;
  }
  return buffer.subarray(0, PDF_MAGIC_HEADER.length).equals(PDF_MAGIC_HEADER);
}

/**
 * Strips directory components, traversal sequences, and unsafe characters from
 * uploaded filenames while ensuring a clean .pdf extension.
 */
export function sanitizePdfFileName(originalName: string): string {
  const baseName = path.basename((originalName || 'document.pdf').replace(/\\/g, '/'));
  const withoutExt = baseName.replace(/\.pdf$/i, '');
  const cleanedStem = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/\.{2,}/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 80);

  return `${cleanedStem || 'ebook'}.pdf`;
}

export interface UploadedPdfInput {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export type PdfValidationResult =
  | {
      ok: true;
      sanitizedFileName: string;
      fileSizeBytes: number;
      fileSizeMb: number;
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
    };

const ALLOWED_PDF_MIME_TYPES = new Set(['application/pdf', 'application/x-pdf']);

export function validateUploadedPdfFile(
  file: UploadedPdfInput | undefined,
  maxBytes: number = getMaxPdfUploadBytes()
): PdfValidationResult {
  if (!file) {
    return {
      ok: false,
      status: 400,
      code: 'PDF_FILE_REQUIRED',
      message: 'A PDF file upload is required.',
    };
  }

  const fileSizeBytes = Buffer.isBuffer(file.buffer) ? file.buffer.length : file.size;
  if (!fileSizeBytes || fileSizeBytes <= 0) {
    return {
      ok: false,
      status: 400,
      code: 'PDF_FILE_EMPTY',
      message: 'Uploaded PDF file is empty.',
    };
  }

  if (fileSizeBytes > maxBytes) {
    const maxMb = Number((maxBytes / (1024 * 1024)).toFixed(1));
    return {
      ok: false,
      status: 413,
      code: 'PDF_FILE_TOO_LARGE',
      message: `PDF file exceeds the maximum allowed size of ${maxMb} MB.`,
    };
  }

  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ext !== '.pdf') {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_FILE_EXTENSION',
      message: 'Only .pdf files are supported for cloud document upload.',
    };
  }

  const normalizedMime = (file.mimetype || '').toLowerCase().trim();
  if (!ALLOWED_PDF_MIME_TYPES.has(normalizedMime)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_PDF_MIME_TYPE',
      message: 'Invalid MIME type. Upload must be application/pdf.',
    };
  }

  if (!hasPdfMagicBytes(file.buffer)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_PDF_SIGNATURE',
      message: 'File content does not match a valid PDF header (%PDF-).',
    };
  }

  const sanitizedFileName = sanitizePdfFileName(file.originalname);
  const fileSizeMb = Math.max(0.01, Number((fileSizeBytes / (1024 * 1024)).toFixed(2)));

  return {
    ok: true,
    sanitizedFileName,
    fileSizeBytes,
    fileSizeMb,
  };
}

/**
 * Generates a strict tenant-scoped private storage path inside Supabase Storage.
 */
export function buildBookPdfStoragePath(
  tenantId: string,
  bookId: string,
  sanitizedFileName: string,
  uniqueToken: string
): string {
  const safeTenantId = tenantId.replace(/[^a-fA-F0-9]/g, '');
  const safeBookId = bookId.replace(/[^a-fA-F0-9]/g, '');
  const safeToken = uniqueToken.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeName = sanitizePdfFileName(sanitizedFileName);

  if (!safeTenantId || !safeBookId || !safeToken) {
    throw new Error('Invalid identifiers for tenant-scoped PDF storage path.');
  }

  return `tenants/${safeTenantId}/books/${safeBookId}/${safeToken}-${safeName}`;
}

/**
 * Defense-in-depth verification that a storage path belongs strictly to the book's tenant.
 */
export function isBookStoragePathWithinTenant(storagePath: string, tenantId: string): boolean {
  if (!storagePath || !tenantId) return false;
  if (storagePath.includes('..') || storagePath.includes('\\') || storagePath.startsWith('/')) {
    return false;
  }
  const safeTenantId = tenantId.replace(/[^a-fA-F0-9]/g, '');
  if (!safeTenantId) return false;
  return storagePath.startsWith(`tenants/${safeTenantId}/books/`);
}
