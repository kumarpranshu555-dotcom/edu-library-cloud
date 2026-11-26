import type { BackendUserRole, JwtAuthPayload } from './jwt';

/**
 * Pure multi-tenant isolation & authorization helpers.
 *
 * SECURITY INVARIANT:
 * For TENANT_ADMIN and STUDENT users, tenantId MUST ALWAYS come from the
 * verified JWT payload (`auth.tenantId`), NEVER from req.body, req.query,
 * or req.params supplied by the client.
 */

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function hasAllowedRole(
  userRole: BackendUserRole,
  allowedRoles: readonly BackendUserRole[]
): boolean {
  return allowedRoles.includes(userRole);
}

/**
 * Resolves the effective tenant filter for database reads.
 * - SUPER_ADMIN: may filter by an explicit optional tenantId query, or view all tenants (null).
 * - TENANT_ADMIN / STUDENT: ALWAYS forced to their JWT tenantId; client-supplied tenantId is ignored.
 */
export function resolveReadTenantScope(
  auth: Pick<JwtAuthPayload, 'role' | 'tenantId'>,
  requestedTenantId?: string | null
): { ok: true; tenantId: string | null } | { ok: false; error: string } {
  if (auth.role === 'SUPER_ADMIN') {
    const clean = requestedTenantId && requestedTenantId !== 'All' ? requestedTenantId.trim() : null;
    return { ok: true, tenantId: clean };
  }

  if (!auth.tenantId) {
    return {
      ok: false,
      error: 'Authenticated account is not bound to a valid tenant institution.',
    };
  }

  return { ok: true, tenantId: auth.tenantId };
}

/**
 * Resolves the tenantId to stamp on newly created tenant-owned records (e.g., books, users, events).
 * - SUPER_ADMIN: must supply a valid target tenantId (or null for platform-wide events if allowed).
 * - TENANT_ADMIN / STUDENT: ALWAYS forced to auth.tenantId regardless of payload.
 */
export function resolveWriteTenantId(
  auth: Pick<JwtAuthPayload, 'role' | 'tenantId'>,
  requestedTenantId?: string | null,
  allowPlatformWideForSuperAdmin = false
): { ok: true; tenantId: string | null } | { ok: false; error: string } {
  if (auth.role === 'SUPER_ADMIN') {
    if (requestedTenantId && requestedTenantId.trim() && requestedTenantId !== 'platform') {
      return { ok: true, tenantId: requestedTenantId.trim() };
    }
    if (allowPlatformWideForSuperAdmin) {
      return { ok: true, tenantId: null };
    }
    return {
      ok: false,
      error: 'Super Admin must specify a valid target tenantId for this resource.',
    };
  }

  if (!auth.tenantId) {
    return {
      ok: false,
      error: 'Tenant context missing from verified JWT.',
    };
  }

  return { ok: true, tenantId: auth.tenantId };
}

/**
 * Verifies whether the authenticated actor is permitted to access or mutate a resource
 * belonging to `resourceTenantId`.
 */
export function canAccessTenantResource(
  auth: Pick<JwtAuthPayload, 'role' | 'tenantId'>,
  resourceTenantId: string | null
): boolean {
  if (auth.role === 'SUPER_ADMIN') {
    return true;
  }
  if (!auth.tenantId) {
    return false;
  }
  // Platform-wide notices/events have resourceTenantId === null (readable by all tenants)
  if (resourceTenantId === null) {
    return true;
  }
  return auth.tenantId === resourceTenantId;
}
