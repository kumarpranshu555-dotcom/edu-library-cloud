import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { TenantModel } from '../models/Tenant';
import { UserModel } from '../models/User';
import { signAuthToken } from '../utils/jwt';
import { AppError } from '../middleware/errorHandler';

const BCRYPT_ROUNDS = 12;

function serializeUserProfile(user: any, tenantName: string) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    enrollmentId: user.enrollmentId,
    tenantId: user.tenantId ? String(user.tenantId) : 'platform',
    tenantName,
    department: user.department,
    phone: user.phone || '',
    semesterOrDesignation: user.semesterOrDesignation || user.department,
    status: user.status,
    notifications: user.notifications || {
      newBooks: true,
      libraryEvents: true,
      readingReminders: true,
      adminNotices: true,
    },
  };
}

export async function registerUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password, role, tenantId, enrollmentId, department } = req.body;

    const tenant = await TenantModel.findById(tenantId).lean();
    if (!tenant) {
      throw new AppError(404, 'TENANT_NOT_FOUND', 'Selected college/institution does not exist.');
    }
    if (tenant.status === 'Suspended') {
      throw new AppError(403, 'TENANT_SUSPENDED', 'Registration is disabled for suspended institutions.');
    }

    const existing = await UserModel.findOne({ email: email.toLowerCase() }).lean();
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this institutional email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const created = await UserModel.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role, // Restricted by Zod schema to STUDENT | TENANT_ADMIN
      tenantId: tenant._id,
      enrollmentId: enrollmentId.toUpperCase(),
      department,
      semesterOrDesignation: role === 'TENANT_ADMIN' ? 'College Librarian' : department,
      status: 'Active',
    });

    const token = signAuthToken({
      userId: String(created._id),
      role: created.role,
      tenantId: String(tenant._id),
      email: created.email,
    });

    res.status(201).json({
      token,
      user: serializeUserProfile(created, tenant.name),
    });
  } catch (error) {
    next(error);
  }
}

export async function loginUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body;
    const user = await UserModel.findOne({ email: email.toLowerCase() })
      .select('+passwordHash')
      .populate('tenantId', 'name status');

    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (user.status === 'Inactive') {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'Your account is inactive. Contact your library administrator.');
    }

    const populatedTenant = user.tenantId as unknown as { _id: string; name: string; status: string } | null;
    if (user.role !== 'SUPER_ADMIN' && populatedTenant?.status === 'Suspended') {
      throw new AppError(403, 'TENANT_SUSPENDED', 'Your institution account is currently suspended.');
    }

    user.lastActiveAt = new Date();
    await user.save();

    const tenantIdStr = populatedTenant ? String(populatedTenant._id) : null;
    const tenantName = populatedTenant?.name || 'EduLibrary Platform Office';

    const token = signAuthToken({
      userId: String(user._id),
      role: user.role,
      tenantId: tenantIdStr,
      email: user.email,
    });

    res.json({
      token,
      user: serializeUserProfile(
        { ...user.toObject(), tenantId: tenantIdStr },
        tenantName
      ),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * One-time bootstrap endpoint to create the initial SUPER_ADMIN account when the database
 * has no SUPER_ADMIN yet. Automatically locks itself once any SUPER_ADMIN exists.
 */
export async function bootstrapSuperAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const existingSuperAdmin = await UserModel.exists({ role: 'SUPER_ADMIN' });
    if (existingSuperAdmin) {
      throw new AppError(
        403,
        'BOOTSTRAP_LOCKED',
        'A Super Admin account already exists. Initial bootstrap is disabled.'
      );
    }

    const { name, email, password, enrollmentId } = req.body;
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const created = await UserModel.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'SUPER_ADMIN',
      tenantId: null,
      enrollmentId: (enrollmentId || 'SA-001').toUpperCase(),
      department: 'Platform Administration',
      semesterOrDesignation: 'Platform Super Administrator',
      status: 'Active',
    });

    const token = signAuthToken({
      userId: String(created._id),
      role: 'SUPER_ADMIN',
      tenantId: null,
      email: created.email,
    });

    res.status(201).json({
      token,
      user: serializeUserProfile(created, 'EduLibrary Platform Office'),
    });
  } catch (error) {
    next(error);
  }
}

export async function getBootstrapStatus(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const hasSuperAdmin = Boolean(await UserModel.exists({ role: 'SUPER_ADMIN' }));
    res.json({ needsBootstrap: !hasSuperAdmin });
  } catch (error) {
    next(error);
  }
}

export async function getCurrentUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');
    }
    const user = await UserModel.findById(req.auth.userId)
      .populate('tenantId', 'name')
      .lean();
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Authenticated user record no longer exists.');
    }

    const populatedTenant = user.tenantId as unknown as { _id: string; name: string } | null;
    res.json({
      user: serializeUserProfile(
        { ...user, tenantId: populatedTenant ? String(populatedTenant._id) : null },
        populatedTenant?.name || 'EduLibrary Platform Office'
      ),
    });
  } catch (error) {
    next(error);
  }
}

export async function updateCurrentProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');
    }

    const { name, email, department, phone, semesterOrDesignation, notifications } = req.body;
    const updateDoc: Record<string, unknown> = {
      name,
      email: email.toLowerCase(),
      department,
      phone,
    };
    if (semesterOrDesignation !== undefined) {
      updateDoc.semesterOrDesignation = semesterOrDesignation;
    }
    if (notifications !== undefined) {
      updateDoc.notifications = notifications;
    }

    const updated = await UserModel.findByIdAndUpdate(
      req.auth.userId,
      { $set: updateDoc },
      { new: true, runValidators: true }
    )
      .populate('tenantId', 'name')
      .lean();

    if (!updated) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
    }

    const populatedTenant = updated.tenantId as unknown as { _id: string; name: string } | null;
    res.json({
      user: serializeUserProfile(
        { ...updated, tenantId: populatedTenant ? String(populatedTenant._id) : null },
        populatedTenant?.name || 'EduLibrary Platform Office'
      ),
    });
  } catch (error) {
    next(error);
  }
}

export async function changeCurrentPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required.');
    }

    const { currentPassword, newPassword } = req.body;
    const user = await UserModel.findById(req.auth.userId).select('+passwordHash');
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
    }

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await user.save();

    res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
}
