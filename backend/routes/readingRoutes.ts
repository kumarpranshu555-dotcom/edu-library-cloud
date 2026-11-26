import { Router } from 'express';
import {
  clearReadingHistory,
  getReadingHistory,
  recordReadingProgress,
  trackReadingEvent,
} from '../controllers/readingController';
import { authenticateJwt } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  recordReadingProgressSchema,
  trackReadingEventSchema,
} from '../validation/schemas';

export const readingRouter = Router();

readingRouter.use(authenticateJwt);

readingRouter.get('/history', getReadingHistory);
readingRouter.post('/history', validateBody(recordReadingProgressSchema), recordReadingProgress);
readingRouter.delete('/history', clearReadingHistory);
readingRouter.post('/events', validateBody(trackReadingEventSchema), trackReadingEvent);
