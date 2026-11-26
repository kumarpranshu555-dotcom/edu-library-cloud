import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export type BackendUserRole = 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'STUDENT';

export interface JwtAuthPayload {
  userId: string;
  role: BackendUserRole;
  tenantId: string | null;
  email: string;
}

export function signAuthToken(payload: JwtAuthPayload): string {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
    issuer: 'edulibrary-cloud',
  };
  return jwt.sign(payload, env.jwtSecret, options);
}

export function verifyAuthToken(token: string): JwtAuthPayload {
  const decoded = jwt.verify(token, env.jwtSecret, {
    issuer: 'edulibrary-cloud',
  });

  if (typeof decoded !== 'object' || decoded === null) {
    throw new Error('Malformed JWT payload.');
  }

  const candidate = decoded as Partial<JwtAuthPayload>;
  if (!candidate.userId || !candidate.role || !candidate.email) {
    throw new Error('Incomplete JWT claims.');
  }

  if (
    candidate.role !== 'SUPER_ADMIN' &&
    candidate.role !== 'TENANT_ADMIN' &&
    candidate.role !== 'STUDENT'
  ) {
    throw new Error('Invalid role claim in JWT.');
  }

  return {
    userId: String(candidate.userId),
    role: candidate.role,
    tenantId: candidate.tenantId ? String(candidate.tenantId) : null,
    email: String(candidate.email),
  };
}
