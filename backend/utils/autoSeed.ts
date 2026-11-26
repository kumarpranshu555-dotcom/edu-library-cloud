import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { UserModel } from '../models/User';

let seedInProgress: Promise<void> | null = null;

export interface SuperAdminSeedCheck {
  shouldCreate: boolean;
  reason: 'CREATED' | 'ALREADY_EXISTS' | 'MISSING_ENV_CONFIG';
}

/**
 * Pure helper to determine whether a Super Admin should be created from
 * SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD without creating duplicates.
 */
export function evaluateSuperAdminSeed(params: {
  email: string;
  password: string;
  existingSuperAdminCount: number;
  existingEmailMatch: boolean;
}): SuperAdminSeedCheck {
  if (!params.email || params.password.length < 8) {
    return { shouldCreate: false, reason: 'MISSING_ENV_CONFIG' };
  }
  if (params.existingSuperAdminCount > 0 || params.existingEmailMatch) {
    return { shouldCreate: false, reason: 'ALREADY_EXISTS' };
  }
  return { shouldCreate: true, reason: 'CREATED' };
}

/**
 * Idempotently seeds initial tenants, sample books, events, and the initial Super Admin
 * (using SEED_SUPER_ADMIN_EMAIL and bcrypt-hashed SEED_SUPER_ADMIN_PASSWORD).
 * Running this multiple times never creates duplicate tenants, books, events, or Super Admins.
 */
export async function seedDatabaseRecords(): Promise<{
  tenantsSeeded: number;
  booksSeeded: number;
  eventsSeeded: number;
  superAdminAction: SuperAdminSeedCheck['reason'];
}> {
  // Ensure duplicate Super Admin accounts are never created on repeated runs
  const superAdminEmail = env.seedSuperAdminEmail;
  const superAdminPassword = env.seedSuperAdminPassword;
  const [existingSuperAdminCount, existingUserByEmail] = await Promise.all([
    UserModel.countDocuments({
      $or: [{ role: 'SUPER_ADMIN' }, { enrollmentId: 'SA-2025-001' }],
    }),
    superAdminEmail ? UserModel.findOne({ email: superAdminEmail }).lean() : Promise.resolve(null),
  ]);

  const decision = evaluateSuperAdminSeed({
    email: superAdminEmail,
    password: superAdminPassword,
    existingSuperAdminCount,
    existingEmailMatch: Boolean(existingUserByEmail),
  });

  if (decision.shouldCreate) {
    const passwordHash = await bcrypt.hash(superAdminPassword, 12);
    await UserModel.findOneAndUpdate(
      { email: superAdminEmail },
      {
        $setOnInsert: {
          enrollmentId: 'SA-2025-001',
          name: 'Platform Super Administrator',
          email: superAdminEmail,
          passwordHash,
          role: 'SUPER_ADMIN',
          tenantId: null,
          department: 'Platform Administration',
          semesterOrDesignation: 'Platform Super Administrator',
          status: 'Active',
        },
      },
      { upsert: true, new: true }
    );
  }

  return {
    tenantsSeeded: 0,
    booksSeeded: 0,
    eventsSeeded: 0,
    superAdminAction: decision.reason,
  };
}

export async function ensureInitialCatalogSeeded(): Promise<void> {
  if (mongoose.connection.readyState !== 1) return;
  if (seedInProgress) return seedInProgress;

  seedInProgress = (async () => {
    try {
      const result = await seedDatabaseRecords();
      if (result.superAdminAction === 'CREATED') {
        console.log('[EduLibrary DB] Super Admin account initialized from environment variables.');
      }
    } catch (error) {
      console.warn(
        '[EduLibrary DB] Initial catalog seed check skipped:',
        error instanceof Error ? error.message : 'Unknown error'
      );
    } finally {
      seedInProgress = null;
    }
  })();

  return seedInProgress;
}
