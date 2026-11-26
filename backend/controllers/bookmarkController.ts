import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { BookModel } from '../models/Book';
import { BookmarkModel } from '../models/Bookmark';
import { ReadingEventModel } from '../models/ReadingEvent';
import { resolveReadTenantScope } from '../utils/tenantScope';
import { AppError } from '../middleware/errorHandler';

function serializeBookmark(doc: any) {
  return {
    id: String(doc._id),
    bookId: String(doc.bookId),
    savedDate: new Date(doc.updatedAt || doc.createdAt).toISOString().slice(0, 10),
    savedPage: doc.savedPage,
    note: doc.note || '',
  };
}

export async function listBookmarks(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(req.auth.userId),
    };
    if (req.auth.role !== 'SUPER_ADMIN' && req.auth.tenantId) {
      filter.tenantId = new mongoose.Types.ObjectId(req.auth.tenantId);
    }

    const bookmarks = await BookmarkModel.find(filter).sort({ updatedAt: -1 }).lean();
    res.json({ bookmarks: bookmarks.map(serializeBookmark) });
  } catch (error) {
    next(error);
  }
}

export async function upsertBookmark(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { bookId, savedPage, note } = req.body;
    const scope = resolveReadTenantScope(req.auth, null);
    if (!scope.ok) throw new AppError(403, 'TENANT_SCOPE_ERROR', scope.error);

    const bookFilter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(bookId) };
    if (scope.tenantId) {
      bookFilter.tenantId = new mongoose.Types.ObjectId(scope.tenantId);
    }

    const book = await BookModel.findOne(bookFilter).lean();
    if (!book) {
      throw new AppError(404, 'BOOK_NOT_FOUND', 'Book not found in your institutional catalog.');
    }

    const updated = await BookmarkModel.findOneAndUpdate(
      {
        userId: new mongoose.Types.ObjectId(req.auth.userId),
        bookId: book._id,
      },
      {
        $set: {
          tenantId: book.tenantId,
          savedPage,
          note: note || 'Saved from e-library catalog.',
        },
      },
      { upsert: true, new: true, runValidators: true }
    ).lean();

    await ReadingEventModel.create({
      userId: new mongoose.Types.ObjectId(req.auth.userId),
      tenantId: book.tenantId,
      bookId: book._id,
      eventType: 'BOOKMARK_ADDED',
      pageNumber: savedPage,
    });

    res.status(201).json({ bookmark: serializeBookmark(updated) });
  } catch (error) {
    next(error);
  }
}

export async function updateBookmark(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_BOOKMARK_ID', 'Invalid bookmark identifier.');
    }

    const updated = await BookmarkModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(id),
        userId: new mongoose.Types.ObjectId(req.auth.userId),
      },
      { $set: { savedPage: req.body.savedPage, note: req.body.note } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'BOOKMARK_NOT_FOUND', 'Bookmark not found.');
    }

    res.json({ bookmark: serializeBookmark(updated) });
  } catch (error) {
    next(error);
  }
}

export async function deleteBookmark(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_BOOKMARK_ID', 'Invalid bookmark identifier.');
    }

    // Supports deletion by bookmark _id or by bookId for convenient catalog toggles
    const deleted = await BookmarkModel.findOneAndDelete({
      userId: new mongoose.Types.ObjectId(req.auth.userId),
      $or: [
        { _id: new mongoose.Types.ObjectId(id) },
        { bookId: new mongoose.Types.ObjectId(id) },
      ],
    }).lean();

    if (!deleted) {
      throw new AppError(404, 'BOOKMARK_NOT_FOUND', 'Bookmark not found.');
    }

    res.json({ deletedId: String(deleted._id), bookId: String(deleted.bookId) });
  } catch (error) {
    next(error);
  }
}
