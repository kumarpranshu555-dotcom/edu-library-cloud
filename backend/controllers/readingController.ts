import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { BookModel } from '../models/Book';
import { ReadingEventModel } from '../models/ReadingEvent';
import { ReadingHistoryModel } from '../models/ReadingHistory';
import { resolveReadTenantScope } from '../utils/tenantScope';
import { AppError } from '../middleware/errorHandler';

function serializeHistory(doc: any) {
  return {
    id: String(doc._id),
    bookId: String(doc.bookId),
    lastReadDate: new Date(doc.lastReadAt || doc.updatedAt).toISOString().slice(0, 10),
    currentPage: doc.currentPage,
    totalPages: doc.totalPages,
    minutesSpent: doc.minutesSpent,
    status: doc.status,
  };
}

export async function getReadingHistory(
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

    const status = typeof req.query.status === 'string' ? req.query.status : 'All';
    if (status === 'In Progress' || status === 'Completed') {
      filter.status = status;
    }

    const items = await ReadingHistoryModel.find(filter).sort({ lastReadAt: -1 }).lean();
    res.json({ history: items.map(serializeHistory) });
  } catch (error) {
    next(error);
  }
}

export async function recordReadingProgress(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { bookId, currentPage, minutesSpentDelta } = req.body;
    const scope = resolveReadTenantScope(req.auth, null);
    if (!scope.ok) throw new AppError(403, 'TENANT_SCOPE_ERROR', scope.error);

    const bookFilter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(bookId) };
    if (scope.tenantId) {
      bookFilter.tenantId = new mongoose.Types.ObjectId(scope.tenantId);
    }

    const book = await BookModel.findOne(bookFilter).lean();
    if (!book) {
      throw new AppError(404, 'BOOK_NOT_FOUND', 'Book not found within your institutional catalog.');
    }

    const boundedPage = Math.min(book.pages, Math.max(1, currentPage));
    const status = boundedPage >= book.pages ? 'Completed' : 'In Progress';

    const existing = await ReadingHistoryModel.findOne({
      userId: new mongoose.Types.ObjectId(req.auth.userId),
      bookId: book._id,
    });

    let updated;
    if (existing) {
      existing.currentPage = boundedPage;
      existing.totalPages = book.pages;
      existing.minutesSpent += minutesSpentDelta;
      existing.status = status;
      existing.lastReadAt = new Date();
      updated = await existing.save();
    } else {
      updated = await ReadingHistoryModel.create({
        userId: new mongoose.Types.ObjectId(req.auth.userId),
        tenantId: book.tenantId,
        bookId: book._id,
        currentPage: boundedPage,
        totalPages: book.pages,
        minutesSpent: minutesSpentDelta,
        status,
        lastReadAt: new Date(),
      });
      await BookModel.findByIdAndUpdate(book._id, { $inc: { readCount: 1 } });
    }

    await ReadingEventModel.create({
      userId: new mongoose.Types.ObjectId(req.auth.userId),
      tenantId: book.tenantId,
      bookId: book._id,
      eventType: status === 'Completed' ? 'COMPLETE_BOOK' : 'PAGE_TURN',
      pageNumber: boundedPage,
      durationSeconds: minutesSpentDelta * 60,
    });

    res.json({ item: serializeHistory(updated) });
  } catch (error) {
    next(error);
  }
}

export async function clearReadingHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const result = await ReadingHistoryModel.deleteMany({
      userId: new mongoose.Types.ObjectId(req.auth.userId),
    });

    res.json({ deletedCount: result.deletedCount });
  } catch (error) {
    next(error);
  }
}

export async function trackReadingEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { bookId, eventType, pageNumber, durationSeconds } = req.body;
    const scope = resolveReadTenantScope(req.auth, null);
    if (!scope.ok) throw new AppError(403, 'TENANT_SCOPE_ERROR', scope.error);

    const bookFilter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(bookId) };
    if (scope.tenantId) {
      bookFilter.tenantId = new mongoose.Types.ObjectId(scope.tenantId);
    }

    const book = await BookModel.findOne(bookFilter).lean();
    if (!book) {
      throw new AppError(404, 'BOOK_NOT_FOUND', 'Book not found within your institutional catalog.');
    }

    const event = await ReadingEventModel.create({
      userId: new mongoose.Types.ObjectId(req.auth.userId),
      tenantId: book.tenantId,
      bookId: book._id,
      eventType,
      pageNumber,
      durationSeconds,
    });

    if (eventType === 'OPEN_BOOK') {
      await BookModel.findByIdAndUpdate(book._id, { $inc: { readCount: 1 } });
    }

    res.status(201).json({
      event: {
        id: String(event._id),
        bookId: String(event.bookId),
        eventType: event.eventType,
        pageNumber: event.pageNumber,
        createdAt: event.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}
