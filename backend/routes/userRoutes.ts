import { Router } from 'express';
import {
  createUser,
  deleteUser,
  listUsers,
  updateUserStatus,
} from '../controllers/userController';
import { authenticateJwt, requireRoles } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createUserSchema, updateUserStatusSchema } from '../validation/schemas';

export const userRouter = Router();

userRouter.use(authenticateJwt, requireRoles('SUPER_ADMIN', 'TENANT_ADMIN'));

userRouter.get('/', listUsers);
userRouter.post('/', validateBody(createUserSchema), createUser);
userRouter.patch('/:id/status', validateBody(updateUserStatusSchema), updateUserStatus);
userRouter.delete('/:id', deleteUser);
