import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { BookModel } from '../models/Book';
import { BookmarkModel } from '../models/Bookmark';
import { EventModel } from '../models/Event';
import { ReadingEventModel } from '../models/ReadingEvent';
import { ReadingHistoryModel } from '../models/ReadingHistory';
import { TenantModel } from '../models/Tenant';
import { UserModel } from '../models/User';
import { AppError } from '../middleware/errorHandler';

/**
 * Role-scoped analytics endpoint powered by live MongoDB aggregations.
 */
export async function getDashboardAnalytics(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    if (req.auth.role === 'SUPER_ADMIN') {
      const [
        totalTenants,
        activeTenants,
        totalStudents,
        totalUsers,
        totalBooks,
        booksWithPdf,
        readsAgg,
        storageAgg,
        departmentAgg,
        readingEventsLast30d,
      ] = await Promise.all([
        TenantModel.countDocuments(),
        TenantModel.countDocuments({ status: 'Active' }),
        UserModel.countDocuments({ role: 'STUDENT' }),
        UserModel.countDocuments(),
        BookModel.countDocuments(),
        BookModel.countDocuments({
          storageProvider: 'supabase-storage',
          storagePath: { $ne: '' },
        }),
        BookModel.aggregate([{ $group: { _id: null, totalReads: { $sum: '$readCount' } } }]),
        TenantModel.aggregate([{ $group: { _id: null, totalGb: { $sum: '$storageUsedGb' } } }]),
        BookModel.aggregate([
          { $group: { _id: '$department', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ]),
        ReadingEventModel.aggregate([
          {
            $match: {
              createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
            },
          },
          { $group: { _id: '$eventType', count: { $sum: 1 } } },
        ]),
      ]);

      res.json({
        role: 'SUPER_ADMIN',
        metrics: {
          totalTenants,
          activeTenants,
          totalStudents,
          totalUsers,
          totalBooks,
          booksWithPdf,
          totalReads: readsAgg[0]?.totalReads ?? 0,
          totalStorageGb: Number((storageAgg[0]?.totalGb ?? 0).toFixed(2)),
        },
        departmentBreakdown: departmentAgg.map((row) => ({
          department: row._id,
          count: row.count,
          percent: totalBooks > 0 ? Math.round((row.count / totalBooks) * 100) : 0,
        })),
        readingEventsLast30d: Object.fromEntries(
          readingEventsLast30d.map((row) => [row._id, row.count])
        ),
      });
      return;
    }

    if (req.auth.role === 'TENANT_ADMIN') {
      if (!req.auth.tenantId) {
        throw new AppError(403, 'TENANT_SCOPE_ERROR', 'Tenant scope missing from token.');
      }
      const tenantObjId = new mongoose.Types.ObjectId(req.auth.tenantId);

      const [tenant, bookCount, activeUsers, pendingUsers, readsAgg, readingEventsLast30d, upcomingEvents] =
        await Promise.all([
          TenantModel.findById(tenantObjId).lean(),
          BookModel.countDocuments({ tenantId: tenantObjId }),
          UserModel.countDocuments({ tenantId: tenantObjId, status: 'Active' }),
          UserModel.countDocuments({ tenantId: tenantObjId, status: 'Pending' }),
          BookModel.aggregate([
            { $match: { tenantId: tenantObjId } },
            { $group: { _id: null, totalReads: { $sum: '$readCount' } } },
          ]),
          ReadingEventModel.countDocuments({
            tenantId: tenantObjId,
            createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
          }),
          EventModel.countDocuments({ $or: [{ tenantId: tenantObjId }, { tenantId: null }] }),
        ]);

      res.json({
        role: 'TENANT_ADMIN',
        metrics: {
          tenantName: tenant?.name ?? 'Assigned Institution',
          bookCount,
          activeUsers,
          pendingUsers,
          totalReads: readsAgg[0]?.totalReads ?? 0,
          readingEventsLast30d,
          upcomingEvents,
          storageUsedGb: tenant?.storageUsedGb ?? 0,
          storageLimitGb: tenant?.storageLimitGb ?? 50,
        },
      });
      return;
    }

    // STUDENT analytics scoped strictly to userId + tenantId
    const userObjId = new mongoose.Types.ObjectId(req.auth.userId);
    const [bookmarksCount, historyDocs, totalEvents] = await Promise.all([
      BookmarkModel.countDocuments({ userId: userObjId }),
      ReadingHistoryModel.find({ userId: userObjId }).lean(),
      ReadingEventModel.countDocuments({ userId: userObjId }),
    ]);

    const completedCount = historyDocs.filter((h) => h.status === 'Completed').length;
    const inProgressCount = historyDocs.filter((h) => h.status === 'In Progress').length;
    const totalMinutes = historyDocs.reduce((sum, h) => sum + (h.minutesSpent || 0), 0);

    res.json({
      role: 'STUDENT',
      metrics: {
        booksOpened: historyDocs.length,
        completedCount,
        inProgressCount,
        bookmarksCount,
        totalHours: Number((totalMinutes / 60).toFixed(1)),
        trackedReadingEvents: totalEvents,
      },
    });
  } catch (error) {
    next(error);
  }
}
