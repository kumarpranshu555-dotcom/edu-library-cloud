import type { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { UserModel } from '../models/User';
import { TenantModel } from '../models/Tenant';
import {
  escapeRegex,
  resolveReadTenantScope,
  resolveWriteTenantId,
} from '../utils/tenantScope';
import { AppError } from '../middleware/errorHandler';

function serializeUserRow(user: any) {
  const tenant = user.tenantId as { _id: string; name: string } | null;
  return {
    id: String(user._id),
    enrollmentId: user.enrollmentId,
    name: user.name,
    email: user.email,
    role: user.role,
    tenantId: tenant ? String(tenant._id) : 'platform',
    tenantName: tenant?.name || 'EduLibrary Platform Office',
    department: user.department,
    status: user.status,
    joinedDate: new Date(user.createdAt).toISOString().slice(0, 10),
    lastActive: new Date(user.lastActiveAt || user.updatedAt).toISOString().slice(0, 10),
  };
}

export async function listUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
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
        throw new AppError(400, 'INVALID_TENANT_ID', 'Invalid tenant filter.');
      }
      query.tenantId = new mongoose.Types.ObjectId(scope.tenantId);
    }

    const roleFilter = typeof req.query.role === 'string' ? req.query.role : 'All';
    if (roleFilter !== 'All' && ['SUPER_ADMIN', 'TENANT_ADMIN', 'STUDENT'].includes(roleFilter)) {
      query.role = roleFilter;
    }

    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'All';
    if (statusFilter !== 'All' && ['Active', 'Inactive', 'Pending'].includes(statusFilter)) {
      query.status = statusFilter;
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { name: pattern },
        { email: pattern },
        { enrollmentId: pattern },
        { department: pattern },
      ];
    }

    const users = await UserModel.find(query)
      .populate('tenantId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ users: users.map(serializeUserRow) });
  } catch (error) {
    next(error);
  }
}

export async function createUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { name, email, password, enrollmentId, role, tenantId, department, status } = req.body;

    // TENANT_ADMIN cannot create SUPER_ADMIN accounts
    if (req.auth.role === 'TENANT_ADMIN' && role === 'SUPER_ADMIN') {
      throw new AppError(403, 'FORBIDDEN_ROLE', 'Tenant Admins cannot create Super Admin accounts.');
    }

    let resolvedTenantId: string | null = null;
    if (role !== 'SUPER_ADMIN') {
      const writeScope = resolveWriteTenantId(req.auth, tenantId, false);
      if (!writeScope.ok) {
        throw new AppError(400, 'TENANT_REQUIRED', writeScope.error);
      }
      resolvedTenantId = writeScope.tenantId;
      if (!resolvedTenantId || !mongoose.Types.ObjectId.isValid(resolvedTenantId)) {
        throw new AppError(400, 'INVALID_TENANT_ID', 'Valid college/tenant is required.');
      }
      const tenantExists = await TenantModel.exists({ _id: resolvedTenantId });
      if (!tenantExists) {
        throw new AppError(404, 'TENANT_NOT_FOUND', 'Target institution does not exist.');
      }
    }

    const rawPassword = password || crypto.randomBytes(12).toString('base64url');
    const passwordHash = await bcrypt.hash(rawPassword, 12);

    const created = await UserModel.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      enrollmentId: enrollmentId.toUpperCase(),
      role,
      tenantId: resolvedTenantId ? new mongoose.Types.ObjectId(resolvedTenantId) : null,
      department,
      semesterOrDesignation: department,
      status,
    });

    const populated = await UserModel.findById(created._id).populate('tenantId', 'name').lean();
    res.status(201).json({
      user: serializeUserRow(populated),
      temporaryPasswordGenerated: !password,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateUserStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_USER_ID', 'Invalid user identifier.');
    }

    const filter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(id) };
    if (req.auth.role === 'TENANT_ADMIN') {
      if (!req.auth.tenantId) throw new AppError(403, 'TENANT_SCOPE_ERROR', 'Missing tenant scope.');
      filter.tenantId = new mongoose.Types.ObjectId(req.auth.tenantId);
      filter.role = { $ne: 'SUPER_ADMIN' };
    }

    const updated = await UserModel.findOneAndUpdate(
      filter,
      { $set: { status: req.body.status } },
      { new: true, runValidators: true }
    )
      .populate('tenantId', 'name')
      .lean();

    if (!updated) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found within your authorized tenant scope.');
    }

    res.json({ user: serializeUserRow(updated) });
  } catch (error) {
    next(error);
  }
}

export async function deleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_USER_ID', 'Invalid user identifier.');
    }
    if (id === req.auth.userId) {
      throw new AppError(400, 'SELF_DELETE_FORBIDDEN', 'You cannot delete your own active account.');
    }

    const filter: Record<string, unknown> = { _id: new mongoose.Types.ObjectId(id) };
    if (req.auth.role === 'TENANT_ADMIN') {
      if (!req.auth.tenantId) throw new AppError(403, 'TENANT_SCOPE_ERROR', 'Missing tenant scope.');
      filter.tenantId = new mongoose.Types.ObjectId(req.auth.tenantId);
      filter.role = { $ne: 'SUPER_ADMIN' };
    }

    const deleted = await UserModel.findOneAndDelete(filter).lean();
    if (!deleted) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found within your authorized tenant scope.');
    }

    res.json({ deletedId: id });
  } catch (error) {
    next(error);
  }
}
