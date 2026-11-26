import type { UserRole } from '../types';

export const AUTH_TOKEN_STORAGE_KEY = 'edulibrary_cloud_auth_token';

const AUTH_TOKEN_ERROR_CODES = new Set([
  'AUTH_TOKEN_MISSING',
  'AUTH_TOKEN_EMPTY',
  'AUTH_TOKEN_INVALID',
  'AUTH_REQUIRED',
]);

export const ROLE_DEFAULT_ROUTES: Record<UserRole, string> = {
  SUPER_ADMIN: '/super-admin/dashboard',
  TENANT_ADMIN: '/tenant-admin/dashboard',
  STUDENT: '/student/dashboard',
};

const ROLE_ALLOWED_RETURN_PREFIXES: Record<UserRole, string[]> = {
  SUPER_ADMIN: ['/super-admin', '/tenants', '/users', '/books', '/events', '/settings'],
  TENANT_ADMIN: ['/tenant-admin', '/users', '/books', '/events', '/settings'],
  STUDENT: ['/student', '/books', '/bookmarks', '/history', '/events', '/settings'],
};

interface MinimalStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserSessionStorage(): MinimalStorage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore storage access errors in restricted iframe sandboxes
  }
  return null;
}

/**
 * Checks whether a token string matches the standard 3-segment JWT shape
 * without decoding or logging the token contents.
 */
export function isLikelyJwtFormat(token: string | null | undefined): boolean {
  if (!token) return false;
  const trimmed = token.trim();
  if (!trimmed) return false;
  const segments = trimmed.split('.');
  return segments.length === 3 && segments.every((segment) => /^[A-Za-z0-9_-]+$/.test(segment));
}

export function readStoredAuthToken(storage: MinimalStorage | null = getBrowserSessionStorage()): string | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const trimmed = raw.trim();
    return isLikelyJwtFormat(trimmed) ? trimmed : null;
  } catch {
    return null;
  }
}

export function writeStoredAuthToken(
  token: string | null,
  storage: MinimalStorage | null = getBrowserSessionStorage()
): void {
  if (!storage) return;
  try {
    if (!token || !token.trim()) {
      storage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      return;
    }
    storage.setItem(AUTH_TOKEN_STORAGE_KEY, token.trim());
  } catch {
    // Fallback gracefully to in-memory token only when storage is blocked
  }
}

/**
 * Identifies 401 responses caused by a missing, malformed, or expired Bearer JWT
 * (as opposed to login form credential errors like INVALID_CREDENTIALS).
 */
export function isAuthTokenError(status: number, code?: string): boolean {
  if (status !== 401) return false;
  if (!code) return true;
  return AUTH_TOKEN_ERROR_CODES.has(code);
}

/**
 * Evaluates whether the current frontend session can invoke SUPER_ADMIN tenant endpoints.
 */
export function evaluateTenantManagementAccess(params: {
  isAuthenticated: boolean;
  role: UserRole;
  hasToken: boolean;
}): { allowed: boolean; reason?: 'UNAUTHENTICATED' | 'FORBIDDEN' } {
  if (!params.isAuthenticated || !params.hasToken) {
    return { allowed: false, reason: 'UNAUTHENTICATED' };
  }
  if (params.role !== 'SUPER_ADMIN') {
    return { allowed: false, reason: 'FORBIDDEN' };
  }
  return { allowed: true };
}

/**
 * Resolves a safe post-login route for the authenticated user role,
 * preventing cross-role redirects or open redirects.
 */
export function resolvePostLoginPath(role: UserRole, requestedPath?: string | null): string {
  if (!requestedPath || typeof requestedPath !== 'string') {
    return ROLE_DEFAULT_ROUTES[role];
  }
  const trimmed = requestedPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return ROLE_DEFAULT_ROUTES[role];
  }
  const allowedPrefixes = ROLE_ALLOWED_RETURN_PREFIXES[role];
  const isAllowed = allowedPrefixes.some(
    (prefix) => trimmed === prefix || trimmed.startsWith(`${prefix}/`)
  );
  return isAllowed ? trimmed : ROLE_DEFAULT_ROUTES[role];
}
