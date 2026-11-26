import { Router } from 'express';
import {
  createBook,
  deleteBook,
  getBookById,
  listBooks,
  streamBookPdf,
  updateBook,
  uploadBookPdf,
} from '../controllers/bookController';
import { authenticateJwt, requireRoles } from '../middleware/auth';
import { maybeParseBookMultipart, parseRequiredPdfUpload } from '../middleware/upload';
import { validateBody } from '../middleware/validate';
import { createBookSchema, updateBookSchema } from '../validation/schemas';

export const bookRouter = Router();

bookRouter.use(authenticateJwt);

bookRouter.get('/', listBooks);
bookRouter.get('/:id/pdf', streamBookPdf);
bookRouter.get('/:id', getBookById);

bookRouter.post(
  '/',
  requireRoles('SUPER_ADMIN', 'TENANT_ADMIN'),
  maybeParseBookMultipart,
  validateBody(createBookSchema),
  createBook
);
bookRouter.post(
  '/:id/pdf',
  requireRoles('SUPER_ADMIN', 'TENANT_ADMIN'),
  parseRequiredPdfUpload,
  uploadBookPdf
);
bookRouter.patch(
  '/:id',
  requireRoles('SUPER_ADMIN', 'TENANT_ADMIN'),
  validateBody(updateBookSchema),
  updateBook
);
bookRouter.delete('/:id', requireRoles('SUPER_ADMIN', 'TENANT_ADMIN'), deleteBook);
