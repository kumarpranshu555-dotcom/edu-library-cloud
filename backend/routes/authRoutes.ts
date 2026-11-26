import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  bootstrapSuperAdmin,
  changeCurrentPassword,
  getBootstrapStatus,
  getCurrentUser,
  loginUser,
  registerUser,
  updateCurrentProfile,
} from '../controllers/authController';
import { authenticateJwt } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  bootstrapSuperAdminSchema,
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validation/schemas';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts',
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Please wait a few minutes before trying again.',
  },
});

export const authRouter = Router();

authRouter.get('/bootstrap-status', getBootstrapStatus);
authRouter.post(
  '/bootstrap-super-admin',
  authLimiter,
  validateBody(bootstrapSuperAdminSchema),
  bootstrapSuperAdmin
);
authRouter.post('/register', authLimiter, validateBody(registerSchema), registerUser);
authRouter.post('/login', authLimiter, validateBody(loginSchema), loginUser);

authRouter.get('/me', authenticateJwt, getCurrentUser);
authRouter.patch('/profile', authenticateJwt, validateBody(updateProfileSchema), updateCurrentProfile);
authRouter.patch(
  '/password',
  authenticateJwt,
  validateBody(changePasswordSchema),
  changeCurrentPassword
);
