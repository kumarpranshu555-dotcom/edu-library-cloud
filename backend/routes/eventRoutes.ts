import { Router } from 'express';
import { createEvent, listEvents, toggleEventRsvp } from '../controllers/eventController';
import { authenticateJwt, requireRoles } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createEventSchema } from '../validation/schemas';

export const eventRouter = Router();

eventRouter.use(authenticateJwt);

eventRouter.get('/', listEvents);
eventRouter.post(
  '/',
  requireRoles('SUPER_ADMIN', 'TENANT_ADMIN'),
  validateBody(createEventSchema),
  createEvent
);
eventRouter.post('/:id/rsvp', toggleEventRsvp);
