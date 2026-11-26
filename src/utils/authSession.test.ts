import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_TOKEN_STORAGE_KEY,
  evaluateTenantManagementAccess,
  isAuthTokenError,
  isLikelyJwtFormat,
  readStoredAuthToken,
  resolvePostLoginPath,
  writeStoredAuthToken,
} from './authSession';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

test('isLikelyJwtFormat validates 3-segment base64url tokens', () => {
  assert.equal(isLikelyJwtFormat('eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOiIxIn0.abc_123-XYZ'), true);
  assert.equal(isLikelyJwtFormat(''), false);
  assert.equal(isLikelyJwtFormat('not-a-jwt'), false);
  assert.equal(isLikelyJwtFormat('a.b'), false);
  assert.equal(isLikelyJwtFormat('Bearer a.b.c'), false);
});

test('writeStoredAuthToken and readStoredAuthToken persist and clear valid tokens', () => {
  const storage = createMemoryStorage();
  const sampleJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiU1VQRVJfQURNSU4ifQ.sig_value';

  assert.equal(readStoredAuthToken(storage), null);
  writeStoredAuthToken(sampleJwt, storage);
  assert.equal(storage.getItem(AUTH_TOKEN_STORAGE_KEY), sampleJwt);
  assert.equal(readStoredAuthToken(storage), sampleJwt);

  writeStoredAuthToken(null, storage);
  assert.equal(readStoredAuthToken(storage), null);
});

test('readStoredAuthToken ignores corrupted storage values', () => {
  const storage = createMemoryStorage();
  storage.setItem(AUTH_TOKEN_STORAGE_KEY, 'corrupted-value');
  assert.equal(readStoredAuthToken(storage), null);
});

test('isAuthTokenError distinguishes token errors from wrong-password login errors', () => {
  assert.equal(isAuthTokenError(401, 'AUTH_TOKEN_MISSING'), true);
  assert.equal(isAuthTokenError(401, 'AUTH_TOKEN_INVALID'), true);
  assert.equal(isAuthTokenError(401, 'AUTH_TOKEN_EMPTY'), true);
  assert.equal(isAuthTokenError(401, 'AUTH_REQUIRED'), true);
  assert.equal(isAuthTokenError(401, 'INVALID_CREDENTIALS'), false);
  assert.equal(isAuthTokenError(403, 'INSUFFICIENT_ROLE'), false);
});

test('evaluateTenantManagementAccess enforces authenticated SUPER_ADMIN session with token', () => {
  assert.deepEqual(
    evaluateTenantManagementAccess({ isAuthenticated: false, role: 'SUPER_ADMIN', hasToken: false }),
    { allowed: false, reason: 'UNAUTHENTICATED' }
  );
  assert.deepEqual(
    evaluateTenantManagementAccess({ isAuthenticated: true, role: 'SUPER_ADMIN', hasToken: false }),
    { allowed: false, reason: 'UNAUTHENTICATED' }
  );
  assert.deepEqual(
    evaluateTenantManagementAccess({ isAuthenticated: true, role: 'TENANT_ADMIN', hasToken: true }),
    { allowed: false, reason: 'FORBIDDEN' }
  );
  assert.deepEqual(
    evaluateTenantManagementAccess({ isAuthenticated: true, role: 'STUDENT', hasToken: true }),
    { allowed: false, reason: 'FORBIDDEN' }
  );
  assert.deepEqual(
    evaluateTenantManagementAccess({ isAuthenticated: true, role: 'SUPER_ADMIN', hasToken: true }),
    { allowed: true }
  );
});

test('resolvePostLoginPath allows role-appropriate return routes and blocks cross-role or external paths', () => {
  assert.equal(resolvePostLoginPath('SUPER_ADMIN', '/tenants'), '/tenants');
  assert.equal(resolvePostLoginPath('TENANT_ADMIN', '/tenants'), '/tenant-admin/dashboard');
  assert.equal(resolvePostLoginPath('STUDENT', '/tenants'), '/student/dashboard');
  assert.equal(resolvePostLoginPath('SUPER_ADMIN', '//evil.example'), '/super-admin/dashboard');
  assert.equal(resolvePostLoginPath('SUPER_ADMIN', null), '/super-admin/dashboard');
});
