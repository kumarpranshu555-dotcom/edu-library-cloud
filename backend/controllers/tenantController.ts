import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { TenantModel } from '../models/Tenant';
import { UserModel } from '../models/User';
import { BookModel } from '../models/Book';
import { escapeRegex } from '../utils/tenantScope';
import { AppError } from '../middleware/errorHandler';

/**
 * Minimal public list of active/trial colleges so students & librarians can
 * select their college on the Registration page without leaking admin emails or quotas.
 */
export async function listPublicTenants(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenants = await TenantModel.find({ status: { $ne: 'Suspended' } })
      .select('_id code name city domain')
      .sort({ name: 1 })
      .lean();

    res.json({
      tenants: tenants.map((t) => ({
        id: String(t._id),
        code: t.code,
        name: t.name,
        city: t.city,
        domain: t.domain,
      })),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Full tenant directory with computed student and book counts.
 * Restricted to SUPER_ADMIN by route middleware.
 */
export async function listTenants(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const plan = typeof req.query.plan === 'string' ? req.query.plan : 'All';
    const status = typeof req.query.status === 'string' ? req.query.status : 'All';

    const query: Record<string, unknown> = {};
    if (plan !== 'All' && ['Standard', 'Institutional', 'University'].includes(plan)) {
      query.plan = plan;
    }
    if (status !== 'All' && ['Active', 'Trial', 'Suspended'].includes(status)) {
      query.status = status;
    }
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { name: pattern },
        { code: pattern },
        { city: pattern },
        { domain: pattern },
      ];
    }

    const [tenants, studentCounts, bookCounts] = await Promise.all([
      TenantModel.find(query).sort({ createdAt: -1 }).lean(),
      UserModel.aggregate([
        { $match: { role: 'STUDENT', tenantId: { $ne: null } } },
        { $group: { _id: '$tenantId', count: { $sum: 1 } } },
      ]),
      BookModel.aggregate([
        { $group: { _id: '$tenantId', count: { $sum: 1 }, storageMb: { $sum: '$fileSizeMb' } } },
      ]),
    ]);

    const studentMap = new Map<string, number>(
      studentCounts.map((row) => [String(row._id), row.count])
    );
    const bookMap = new Map<string, { count: number; storageMb: number }>(
      bookCounts.map((row) => [String(row._id), { count: row.count, storageMb: row.storageMb }])
    );

    res.json({
      tenants: tenants.map((t) => {
        const id = String(t._id);
        const bookInfo = bookMap.get(id);
        const computedStorageGb = bookInfo
          ? Number((bookInfo.storageMb / 1024).toFixed(2))
          : t.storageUsedGb;

        return {
          id,
          code: t.code,
          name: t.name,
          city: t.city,
          domain: t.domain,
          adminName: t.adminName,
          adminEmail: t.adminEmail,
          plan: t.plan,
          status: t.status,
          studentCount: studentMap.get(id) ?? 0,
          bookCount: bookInfo?.count ?? 0,
          storageUsedGb: Math.max(t.storageUsedGb, computedStorageGb),
          storageLimitGb: t.storageLimitGb,
          joinedDate: new Date(t.createdAt).toISOString().slice(0, 10),
        };
      }),
    });
  } catch (error) {
    next(error);
  }
}

export async function createTenant(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { code, name, city, domain, adminName, adminEmail, plan, storageLimitGb } = req.body;
    const created = await TenantModel.create({
      code: code.toUpperCase(),
      name,
      city,
      domain: domain.toLowerCase(),
      adminName,
      adminEmail: adminEmail.toLowerCase(),
      plan,
      storageLimitGb,
      status: 'Active',
      storageUsedGb: 0,
    });

    res.status(201).json({
      tenant: {
        id: String(created._id),
        code: created.code,
        name: created.name,
        city: created.city,
        domain: created.domain,
        adminName: created.adminName,
        adminEmail: created.adminEmail,
        plan: created.plan,
        status: created.status,
        studentCount: 0,
        bookCount: 0,
        storageUsedGb: created.storageUsedGb,
        storageLimitGb: created.storageLimitGb,
        joinedDate: created.createdAt.toISOString().slice(0, 10),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateTenantStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_TENANT_ID', 'Invalid college/tenant identifier.');
    }

    const updated = await TenantModel.findByIdAndUpdate(
      id,
      { $set: { status: req.body.status } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'TENANT_NOT_FOUND', 'College/tenant not found.');
    }

    res.json({
      tenant: {
        id: String(updated._id),
        status: updated.status,
      },
    });
  } catch (error) {
    next(error);
  }
}
