import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env';
import { getMaxPdfUploadBytes } from '../utils/pdfValidation';
import { AppError } from './errorHandler';

function createPdfMulter() {
  const maxBytes = getMaxPdfUploadBytes(env.maxPdfUploadMb);
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxBytes,
      files: 1,
      fields: 30,
    },
  });
}

function handleMulterError(error: unknown, next: NextFunction): void {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      next(
        new AppError(
          413,
          'PDF_FILE_TOO_LARGE',
          `PDF file exceeds the maximum allowed size of ${env.maxPdfUploadMb} MB.`
        )
      );
      return;
    }
    if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
      next(
        new AppError(
          400,
          'INVALID_UPLOAD_FIELD',
          'Upload exactly one PDF file using the "pdf" form field.'
        )
      );
      return;
    }
    next(new AppError(400, 'UPLOAD_ERROR', error.message));
    return;
  }
  next(error);
}

/**
 * Parses multipart/form-data containing a single "pdf" file field.
 * Required for dedicated PDF upload endpoints such as POST /api/books/:id/pdf.
 */
export function parseRequiredPdfUpload(req: Request, res: Response, next: NextFunction): void {
  const upload = createPdfMulter().single('pdf');
  upload(req, res, (err) => {
    if (err) {
      handleMulterError(err, next);
      return;
    }
    next();
  });
}

/**
 * Parses multipart/form-data only when the incoming request uses multipart encoding;
 * leaves standard application/json requests untouched for backward compatibility.
 */
export function maybeParseBookMultipart(req: Request, res: Response, next: NextFunction): void {
  const contentType = (req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }
  parseRequiredPdfUpload(req, res, next);
}
