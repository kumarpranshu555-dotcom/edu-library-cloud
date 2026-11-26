import { Router } from 'express';
import {
  createTenant,
  listPublicTenants,
  listTenants,
  updateTenantStatus,
} from '../controllers/tenantController';
import { authenticateJwt, requireRoles } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createTenantSchema, updateTenantStatusSchema } from '../validation/schemas';

export const tenantRouter = Router();

// Public college list for student/librarian registration dropdown
tenantRouter.get('/public', listPublicTenants);

// Super Admin tenant management
tenantRouter.get('/', authenticateJwt, requireRoles('SUPER_ADMIN'), listTenants);
tenantRouter.post(
  '/',
  authenticateJwt,
  requireRoles('SUPER_ADMIN'),
  validateBody(createTenantSchema),
  createTenant
);
tenantRouter.patch(
  '/:id/status',
  authenticateJwt,
  requireRoles('SUPER_ADMIN'),
  validateBody(updateTenantStatusSchema),
  updateTenantStatus
);
