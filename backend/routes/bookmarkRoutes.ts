import { Router } from 'express';
import {
  deleteBookmark,
  listBookmarks,
  updateBookmark,
  upsertBookmark,
} from '../controllers/bookmarkController';
import { authenticateJwt } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { updateBookmarkSchema, upsertBookmarkSchema } from '../validation/schemas';

export const bookmarkRouter = Router();

bookmarkRouter.use(authenticateJwt);

bookmarkRouter.get('/', listBookmarks);
bookmarkRouter.post('/', validateBody(upsertBookmarkSchema), upsertBookmark);
bookmarkRouter.patch('/:id', validateBody(updateBookmarkSchema), updateBookmark);
bookmarkRouter.delete('/:id', deleteBookmark);
