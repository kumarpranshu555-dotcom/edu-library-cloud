import type { NextFunction, Request, Response } from 'express';
import { type BackendUserRole, type JwtAuthPayload, verifyAuthToken } from '../utils/jwt';
import { hasAllowedRole } from '../utils/tenantScope';

declare global {
  namespace Express {
    interface Request {
      auth?: JwtAuthPayload;
    }
  }
}

/**
 * Extracts and verifies the Bearer JWT from the Authorization header.
 * Populates `req.auth` with verified `{ userId, role, tenantId, email }`.
 */
export function authenticateJwt(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required',
      code: 'AUTH_TOKEN_MISSING',
      message: 'Please sign in with your institutional account to continue.',
    });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      error: 'Authentication required',
      code: 'AUTH_TOKEN_EMPTY',
      message: 'Please sign in with your institutional account to continue.',
    });
    return;
  }

  try {
    req.auth = verifyAuthToken(token);
    next();
  } catch {
    res.status(401).json({
      error: 'Invalid or expired token',
      code: 'AUTH_TOKEN_INVALID',
      message: 'Your session has expired. Please sign in again.',
    });
  }
}

/**
 * Role-based authorization middleware.
 * Must be placed after `authenticateJwt`.
 */
export function requireRoles(...allowedRoles: BackendUserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({
        error: 'Authentication required',
        code: 'AUTH_REQUIRED',
        message: 'Sign in before accessing this endpoint.',
      });
      return;
    }

    if (!hasAllowedRole(req.auth.role, allowedRoles)) {
      res.status(403).json({
        error: 'Forbidden',
        code: 'INSUFFICIENT_ROLE',
        message: `Role ${req.auth.role} is not authorized for this operation.`,
      });
      return;
    }

    next();
  };
}
