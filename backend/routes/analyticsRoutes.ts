import { Router } from 'express';
import { getDashboardAnalytics } from '../controllers/analyticsController';
import { authenticateJwt } from '../middleware/auth';

export const analyticsRouter = Router();

analyticsRouter.use(authenticateJwt);

analyticsRouter.get('/dashboard', getDashboardAnalytics);
