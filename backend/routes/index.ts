import { Router } from 'express';
import { connectDatabase, getDatabaseHealth, isDatabaseConnected } from '../config/database';
import { getStorageHealth } from '../config/supabaseStorage';
import { env } from '../config/env';
import { requireDatabase } from '../middleware/databaseGuard';
import { authRouter } from './authRoutes';
import { tenantRouter } from './tenantRoutes';
import { userRouter } from './userRoutes';
import { bookRouter } from './bookRoutes';
import { bookmarkRouter } from './bookmarkRoutes';
import { readingRouter } from './readingRoutes';
import { eventRouter } from './eventRoutes';
import { analyticsRouter } from './analyticsRoutes';

export const apiRouter = Router();

apiRouter.get('/health', async (req, res) => {
  const forceRetry = req.query.retry === 'true' || req.query.retry === '1';
  if (!isDatabaseConnected()) {
    if (forceRetry) {
      await connectDatabase(true);
    } else {
      void connectDatabase(false);
    }
  }
  const db = getDatabaseHealth();
  const storage = getStorageHealth();
  res.json({
    service: 'EduLibrary Cloud API',
    status: db.status === 'connected' ? 'ok' : 'degraded',
    database: db,
    storage,
    jwtSecretConfigured: env.hasExplicitJwtSecret,
    seedSuperAdminConfigured: env.hasSeedSuperAdminConfig,
    modelsRegistered: ['Tenant', 'User', 'Book', 'Event', 'Bookmark'],
    timestamp: new Date().toISOString(),
  });
});

// All database-backed routes return an honest 503 if MongoDB Atlas is not connected.
apiRouter.use(requireDatabase);

apiRouter.use('/auth', authRouter);
apiRouter.use('/tenants', tenantRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/books', bookRouter);
apiRouter.use('/bookmarks', bookmarkRouter);
apiRouter.use('/reading', readingRouter);
apiRouter.use('/events', eventRouter);
apiRouter.use('/analytics', analyticsRouter);
