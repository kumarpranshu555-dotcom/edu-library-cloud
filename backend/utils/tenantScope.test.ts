import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import {
  canAccessTenantResource,
  escapeRegex,
  hasAllowedRole,
  resolveReadTenantScope,
  resolveWriteTenantId,
} from './tenantScope';
import { signAuthToken, verifyAuthToken } from './jwt';
import { evaluateSuperAdminSeed } from './autoSeed';
import { TenantModel } from '../models/Tenant';
import { UserModel } from '../models/User';
import { BookModel } from '../models/Book';
import { EventModel } from '../models/Event';
import { BookmarkModel } from '../models/Bookmark';

test('resolveReadTenantScope ignores client-supplied tenantId for STUDENT and TENANT_ADMIN', () => {
  const studentScope = resolveReadTenantScope(
    { role: 'STUDENT', tenantId: 'tenant-A' },
    'tenant-B-spoofed'
  );
  assert.deepEqual(studentScope, { ok: true, tenantId: 'tenant-A' });

  const adminScope = resolveReadTenantScope(
    { role: 'TENANT_ADMIN', tenantId: 'tenant-A' },
    'tenant-B-spoofed'
  );
  assert.deepEqual(adminScope, { ok: true, tenantId: 'tenant-A' });
});

test('resolveReadTenantScope allows SUPER_ADMIN to filter or query all tenants', () => {
  assert.deepEqual(
    resolveReadTenantScope({ role: 'SUPER_ADMIN', tenantId: null }, undefined),
    { ok: true, tenantId: null }
  );
  assert.deepEqual(
    resolveReadTenantScope({ role: 'SUPER_ADMIN', tenantId: null }, 'tenant-B'),
    { ok: true, tenantId: 'tenant-B' }
  );
});

test('resolveWriteTenantId strictly enforces JWT tenantId for non-super-admins', () => {
  const spoofAttempt = resolveWriteTenantId(
    { role: 'TENANT_ADMIN', tenantId: 'tenant-A' },
    'tenant-Z'
  );
  assert.deepEqual(spoofAttempt, { ok: true, tenantId: 'tenant-A' });

  const missingTenant = resolveWriteTenantId({ role: 'TENANT_ADMIN', tenantId: null }, 'tenant-Z');
  assert.equal(missingTenant.ok, false);

  const superAdminNeedsTarget = resolveWriteTenantId(
    { role: 'SUPER_ADMIN', tenantId: null },
    undefined,
    false
  );
  assert.equal(superAdminNeedsTarget.ok, false);

  const superAdminPlatformEvent = resolveWriteTenantId(
    { role: 'SUPER_ADMIN', tenantId: null },
    'platform',
    true
  );
  assert.deepEqual(superAdminPlatformEvent, { ok: true, tenantId: null });
});

test('canAccessTenantResource blocks cross-tenant access', () => {
  assert.equal(canAccessTenantResource({ role: 'STUDENT', tenantId: 't1' }, 't1'), true);
  assert.equal(canAccessTenantResource({ role: 'STUDENT', tenantId: 't1' }, 't2'), false);
  assert.equal(canAccessTenantResource({ role: 'TENANT_ADMIN', tenantId: 't1' }, 't2'), false);
  assert.equal(canAccessTenantResource({ role: 'SUPER_ADMIN', tenantId: null }, 't2'), true);
});

test('hasAllowedRole and escapeRegex behave safely', () => {
  assert.equal(hasAllowedRole('STUDENT', ['SUPER_ADMIN', 'TENANT_ADMIN']), false);
  assert.equal(hasAllowedRole('TENANT_ADMIN', ['SUPER_ADMIN', 'TENANT_ADMIN']), true);
  assert.equal(escapeRegex('c++ (2025).*'), 'c\\+\\+ \\(2025\\)\\.\\*');
});

test('JWT signAuthToken and verifyAuthToken round-trip claims cleanly', () => {
  const token = signAuthToken({
    userId: '507f1f77bcf86cd799439011',
    role: 'TENANT_ADMIN',
    tenantId: '507f1f77bcf86cd799439022',
    email: 'librarian@sxit.edu.in',
  });
  const verified = verifyAuthToken(token);
  assert.equal(verified.userId, '507f1f77bcf86cd799439011');
  assert.equal(verified.role, 'TENANT_ADMIN');
  assert.equal(verified.tenantId, '507f1f77bcf86cd799439022');
  assert.equal(verified.email, 'librarian@sxit.edu.in');
});

test('evaluateSuperAdminSeed prevents duplicate Super Admin creation and bcrypt hashes passwords', async () => {
  assert.deepEqual(
    evaluateSuperAdminSeed({
      email: '',
      password: '',
      existingSuperAdminCount: 0,
      existingEmailMatch: false,
    }),
    { shouldCreate: false, reason: 'MISSING_ENV_CONFIG' }
  );

  assert.deepEqual(
    evaluateSuperAdminSeed({
      email: 'admin@edulibrary.edu',
      password: 'StrongPassword123!',
      existingSuperAdminCount: 0,
      existingEmailMatch: false,
    }),
    { shouldCreate: true, reason: 'CREATED' }
  );

  assert.deepEqual(
    evaluateSuperAdminSeed({
      email: 'admin@edulibrary.edu',
      password: 'StrongPassword123!',
      existingSuperAdminCount: 1,
      existingEmailMatch: false,
    }),
    { shouldCreate: false, reason: 'ALREADY_EXISTS' }
  );

  const hash = await bcrypt.hash('StrongPassword123!', 10);
  assert.equal(await bcrypt.compare('StrongPassword123!', hash), true);
  assert.equal(await bcrypt.compare('WrongPassword', hash), false);
});

test('Required Mongoose models (Tenant, User, Book, Event, Bookmark) register schemas cleanly', () => {
  assert.equal(TenantModel.modelName, 'Tenant');
  assert.equal(UserModel.modelName, 'User');
  assert.equal(BookModel.modelName, 'Book');
  assert.equal(EventModel.modelName, 'Event');
  assert.equal(BookmarkModel.modelName, 'Bookmark');
});
