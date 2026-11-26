import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { BookModel } from '../models/Book';
import { TenantModel } from '../models/Tenant';
import { UserModel } from '../models/User';
import { env } from '../config/env';
import {
  deleteBookPdfFromStorage,
  openBookPdfReadStream,
  uploadBookPdfToStorage,
} from '../config/supabaseStorage';
import {
  buildBookPdfStoragePath,
  getMaxPdfUploadBytes,
  isBookStoragePathWithinTenant,
  sanitizePdfFileName,
  validateUploadedPdfFile,
} from '../utils/pdfValidation';
import {
  escapeRegex,
  resolveReadTenantScope,
  resolveWriteTenantId,
} from '../utils/tenantScope';
import { AppError } from '../middleware/errorHandler';

function serializeBook(book: any) {
  const tenant = book.tenantId as { _id: string; name: string } | null;
  const hasPdfFile = Boolean(
    book.storageProvider === 'supabase-storage' && book.storagePath
  );
  return {
    id: String(book._id),
    isbn: book.isbn,
    title: book.title,
    author: book.author,
    publisher: book.publisher,
    edition: book.edition,
    publicationYear: book.publicationYear,
    department: book.department,
    language: book.language,
    pages: book.pages,
    fileSizeMb: book.fileSizeMb,
    format: book.format,
    tenantId: tenant ? String(tenant._id) : String(book.tenantId),
    tenantName: tenant?.name || 'Partner Institution',
    availability: book.availability,
    coverImage: book.coverImage,
    pdfFileName: book.pdfFileName || '',
    hasPdfFile,
    storageProvider: book.storageProvider || 'none',
    storagePath: book.storagePath || '',
    mimeType: book.mimeType || '',
    fileSizeBytes: book.fileSizeBytes ?? 0,
    pdfUploadedAt: book.pdfUploadedAt ? new Date(book.pdfUploadedAt).toISOString() : null,
    description: book.description,
    chapters: book.chapters || [],
    uploadedBy: book.uploadedByName || 'Institutional Librarian',
    uploadedDate: new Date(book.createdAt).toISOString().slice(0, 10),
    readCount: book.readCount ?? 0,
  };
}

/**
 * List & search books with strict multi-tenant isolation:
 * - STUDENT / TENANT_ADMIN: ALWAYS filtered by req.auth.tenantId (query tenantId ignored).
 * - SUPER_ADMIN: can view all colleges or pass ?tenantId=<id>.
 */
export async function listBooks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const requestedTenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : null;
    const scope = resolveReadTenantScope(req.auth, requestedTenantId);
    if (!scope.ok) {
      throw new AppError(403, 'TENANT_SCOPE_ERROR', scope.error);
    }

    const query: Record<string, unknown> = {};
    if (scope.tenantId) {
      if (!mongoose.Types.ObjectId.isValid(scope.tenantId)) {
        throw new AppError(400, 'INVALID_TENANT_ID', 'Invalid tenant identifier.');
      }
      query.tenantId = new mongoose.Types.ObjectId(scope.tenantId);
    }

    const department = typeof req.query.department === 'string' ? req.query.department : 'All';
    if (department !== 'All') {
      query.department = department;
    }

    const availability = typeof req.query.availability === 'string' ? req.query.availability : 'All';
    if (availability !== 'All' && ['Available', 'Reference Only', 'Archived'].includes(availability)) {
      query.availability = availability;
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { title: pattern },
        { author: pattern },
        { isbn: pattern },
        { department: pattern },
      ];
    }

    const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'title';
    const sortSpec: Record<string, 1 | -1> =
      sortBy === 'popular'
        ? { readCount: -1, title: 1 }
        : sortBy === 'recent'
          ? { createdAt: -1 }
          : { title: 1 };

    const books = await BookModel.find(query)
      .populate('tenantId', 'name')
      .sort(sortSpec)
      .lean();

    res.json({ books: books.map(serializeBook) });
  } catch (error) {
    next(error);
  }
}

export async function getBookById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_BOOK_ID', 'Invalid book identifier.');
    }

    const scope = resolveReadTenantScope(req.auth, null);
    if (!scope.ok) {
      throw new AppError(403, 'TENANT_SCOPE_ERROR', scope.error);
    }

    const filter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(id) };
    if (scope.tenantId) {
      filter.tenantId = new mongoose.Types.ObjectId(scope.tenantId);
    }

    const book = await BookModel.findOne(filter).populate('tenantId', 'name').lean();
    if (!book) {
      throw new AppError(404, 'BOOK_NOT_FOUND', 'Book not found within your institution catalog.');
    }

    res.json({ book: serializeBook(book) });
  } catch (error) {
    next(error);
  }
}

export async function createBook(req: Request, res: Response, next: NextFunction): Promise<void> {
  let uploadedStoragePath: string | null = null;

  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    // Never trust tenantId from TENANT_ADMIN body; always derive from JWT.
    const writeScope = resolveWriteTenantId(req.auth, req.body.tenantId, false);
    if (!writeScope.ok || !writeScope.tenantId) {
      throw new AppError(400, 'TENANT_REQUIRED', writeScope.ok ? 'Missing tenantId.' : writeScope.error);
    }

    if (!mongoose.Types.ObjectId.isValid(writeScope.tenantId)) {
      throw new AppError(400, 'INVALID_TENANT_ID', 'Invalid target tenantId.');
    }

    const tenant = await TenantModel.findById(writeScope.tenantId).lean();
    if (!tenant) {
      throw new AppError(404, 'TENANT_NOT_FOUND', 'Target college/tenant does not exist.');
    }

    const bookObjectId = new mongoose.Types.ObjectId();
    const tenantIdStr = String(tenant._id);
    const maxBytes = getMaxPdfUploadBytes(env.maxPdfUploadMb);

    let storageProvider: 'supabase-storage' | 'none' = 'none';
    let storagePath = '';
    let pdfFileName = req.body.pdfFileName || '';
    let mimeType = '';
    let fileSizeBytes = 0;
    let fileSizeMb = req.body.fileSizeMb;
    let format = req.body.format;
    let pdfUploadedAt: Date | null = null;

    if (req.file) {
      const pdfCheck = validateUploadedPdfFile(req.file, maxBytes);
      if (!pdfCheck.ok) {
        throw new AppError(pdfCheck.status, pdfCheck.code, pdfCheck.message);
      }

      storagePath = buildBookPdfStoragePath(
        tenantIdStr,
        String(bookObjectId),
        pdfCheck.sanitizedFileName,
        crypto.randomUUID()
      );

      await uploadBookPdfToStorage({
        storagePath,
        buffer: req.file.buffer,
        originalFileName: pdfCheck.sanitizedFileName,
        tenantId: tenantIdStr,
        bookId: String(bookObjectId),
      });

      uploadedStoragePath = storagePath;
      storageProvider = 'supabase-storage';
      pdfFileName = pdfCheck.sanitizedFileName;
      mimeType = 'application/pdf';
      fileSizeBytes = pdfCheck.fileSizeBytes;
      fileSizeMb = pdfCheck.fileSizeMb;
      format = 'PDF';
      pdfUploadedAt = new Date();
    }

    const actor = await UserModel.findById(req.auth.userId).select('name').lean();

    const created = await BookModel.create({
      _id: bookObjectId,
      tenantId: tenant._id,
      isbn: req.body.isbn,
      title: req.body.title,
      author: req.body.author,
      publisher: req.body.publisher,
      edition: req.body.edition,
      publicationYear: req.body.publicationYear,
      department: req.body.department,
      language: req.body.language,
      pages: req.body.pages,
      fileSizeMb,
      format,
      availability: req.body.availability,
      coverImage:
        req.body.coverImage || '/src/assets/images/cover_software_engineering_1795615884437.jpg',
      pdfFileName,
      storageProvider,
      storagePath,
      mimeType,
      fileSizeBytes,
      pdfUploadedAt,
      description: req.body.description,
      chapters:
        req.body.chapters && req.body.chapters.length > 0
          ? req.body.chapters
          : [
              'Chapter 1: Course Foundations & Objectives',
              'Chapter 2: Core Architecture & Principles',
              'Chapter 3: Applied Case Studies & Exercises',
            ],
      uploadedBy: new mongoose.Types.ObjectId(req.auth.userId),
      uploadedByName: actor?.name || req.auth.email,
      readCount: 0,
    });

    await TenantModel.findByIdAndUpdate(tenant._id, {
      $inc: { storageUsedGb: Number((created.fileSizeMb / 1024).toFixed(4)) },
    });

    const populated = await BookModel.findById(created._id).populate('tenantId', 'name').lean();
    res.status(201).json({ book: serializeBook(populated) });
  } catch (error) {
    // Clean up orphaned object in Supabase Storage if MongoDB insert failed
    if (uploadedStoragePath) {
      await deleteBookPdfFromStorage(uploadedStoragePath);
    }
    next(error);
  }
}

/**
 * Upload or replace the private PDF binary for an existing catalog book in Supabase Storage.
 * Restricted to SUPER_ADMIN and TENANT_ADMIN (strictly scoped to caller's tenant).
 */
export async function uploadBookPdf(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  let newStoragePath: string | null = null;

  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_BOOK_ID', 'Invalid book identifier.');
    }

    const filter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(id) };
    if (req.auth.role !== 'SUPER_ADMIN') {
      if (!req.auth.tenantId) {
        throw new AppError(403, 'TENANT_SCOPE_ERROR', 'Missing tenant context.');
      }
      filter.tenantId = new mongoose.Types.ObjectId(req.auth.tenantId);
    }

    const existingBook = await BookModel.findOne(filter);
    if (!existingBook) {
      throw new AppError(404, 'BOOK_NOT_FOUND', 'Book not found within your authorized tenant.');
    }

    const maxBytes = getMaxPdfUploadBytes(env.maxPdfUploadMb);
    const pdfCheck = validateUploadedPdfFile(req.file, maxBytes);
    if (!pdfCheck.ok) {
      throw new AppError(pdfCheck.status, pdfCheck.code, pdfCheck.message);
    }

    const tenantIdStr = String(existingBook.tenantId);
    const bookIdStr = String(existingBook._id);
    const previousStoragePath = existingBook.storagePath || '';
    const previousFileSizeMb = existingBook.fileSizeMb || 0;

    newStoragePath = buildBookPdfStoragePath(
      tenantIdStr,
      bookIdStr,
      pdfCheck.sanitizedFileName,
      crypto.randomUUID()
    );

    await uploadBookPdfToStorage({
      storagePath: newStoragePath,
      buffer: req.file!.buffer,
      originalFileName: pdfCheck.sanitizedFileName,
      tenantId: tenantIdStr,
      bookId: bookIdStr,
    });

    existingBook.storageProvider = 'supabase-storage';
    existingBook.storagePath = newStoragePath;
    existingBook.pdfFileName = pdfCheck.sanitizedFileName;
    existingBook.mimeType = 'application/pdf';
    existingBook.fileSizeBytes = pdfCheck.fileSizeBytes;
    existingBook.fileSizeMb = pdfCheck.fileSizeMb;
    existingBook.format = 'PDF';
    existingBook.pdfUploadedAt = new Date();
    await existingBook.save();

    const sizeDeltaGb = Number(((pdfCheck.fileSizeMb - previousFileSizeMb) / 1024).toFixed(4));
    if (sizeDeltaGb !== 0) {
      await TenantModel.findByIdAndUpdate(existingBook.tenantId, {
        $inc: { storageUsedGb: sizeDeltaGb },
      });
    }

    if (previousStoragePath && previousStoragePath !== newStoragePath) {
      await deleteBookPdfFromStorage(previousStoragePath);
    }

    const populated = await BookModel.findById(existingBook._id).populate('tenantId', 'name').lean();
    res.status(200).json({ book: serializeBook(populated) });
  } catch (error) {
    if (newStoragePath) {
      await deleteBookPdfFromStorage(newStoragePath);
    }
    next(error);
  }
}

/**
 * Streams a private book PDF from Supabase Storage strictly after verifying
 * JWT authentication and tenant authorization. Never exposes public storage URLs or secrets.
 */
export async function streamBookPdf(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_BOOK_ID', 'Invalid book identifier.');
    }

    const scope = resolveReadTenantScope(req.auth, null);
    if (!scope.ok) {
      throw new AppError(403, 'TENANT_SCOPE_ERROR', scope.error);
    }

    const filter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(id) };
    if (scope.tenantId) {
      filter.tenantId = new mongoose.Types.ObjectId(scope.tenantId);
    }

    const book = await BookModel.findOne(filter).lean();
    if (!book) {
      throw new AppError(404, 'BOOK_NOT_FOUND', 'Book not found within your institution catalog.');
    }

    if (book.storageProvider !== 'supabase-storage' || !book.storagePath) {
      throw new AppError(
        404,
        'PDF_NOT_UPLOADED',
        'No PDF document has been attached to this title yet.'
      );
    }

    const bookTenantId = String(book.tenantId);
    if (!isBookStoragePathWithinTenant(book.storagePath, bookTenantId)) {
      throw new AppError(
        403,
        'STORAGE_TENANT_MISMATCH',
        'Storage path does not match the authorized institutional tenant.'
      );
    }

    const { stream, contentLength, contentType } = await openBookPdfReadStream(book.storagePath);
    const safeName = sanitizePdfFileName(book.pdfFileName || `${book.title}.pdf`);

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    if (contentLength && contentLength > 0) {
      res.setHeader('Content-Length', String(contentLength));
    }

    stream.on('error', () => {
      if (!res.headersSent) {
        next(
          new AppError(
            502,
            'STORAGE_STREAM_ERROR',
            'Interrupted while loading the PDF document. Please try again.'
          )
        );
      } else {
        res.end();
      }
    });

    stream.pipe(res);
  } catch (error) {
    next(error);
  }
}

export async function updateBook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_BOOK_ID', 'Invalid book identifier.');
    }

    const filter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(id) };
    if (req.auth.role !== 'SUPER_ADMIN') {
      if (!req.auth.tenantId) throw new AppError(403, 'TENANT_SCOPE_ERROR', 'Missing tenant context.');
      filter.tenantId = new mongoose.Types.ObjectId(req.auth.tenantId);
    }

    // Never allow client to reassign tenantId via updateBook
    const { tenantId: _ignoredTenantId, ...safeUpdates } = req.body;

    const updated = await BookModel.findOneAndUpdate(
      filter,
      { $set: safeUpdates },
      { new: true, runValidators: true }
    )
      .populate('tenantId', 'name')
      .lean();

    if (!updated) {
      throw new AppError(404, 'BOOK_NOT_FOUND', 'Book not found within your authorized tenant.');
    }

    res.json({ book: serializeBook(updated) });
  } catch (error) {
    next(error);
  }
}

export async function deleteBook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_BOOK_ID', 'Invalid book identifier.');
    }

    const filter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(id) };
    if (req.auth.role !== 'SUPER_ADMIN') {
      if (!req.auth.tenantId) throw new AppError(403, 'TENANT_SCOPE_ERROR', 'Missing tenant context.');
      filter.tenantId = new mongoose.Types.ObjectId(req.auth.tenantId);
    }

    const deleted = await BookModel.findOneAndDelete(filter).lean();
    if (!deleted) {
      throw new AppError(404, 'BOOK_NOT_FOUND', 'Book not found within your authorized tenant.');
    }

    if (deleted.storageProvider === 'supabase-storage' && deleted.storagePath) {
      await deleteBookPdfFromStorage(deleted.storagePath);
    }

    res.json({ deletedId: id });
  } catch (error) {
    next(error);
  }
}
