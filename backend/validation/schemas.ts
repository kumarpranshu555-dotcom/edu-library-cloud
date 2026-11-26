import { z } from 'zod';

const objectIdString = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid MongoDB ObjectId');

export const loginSchema = z.object({
  email: z.string().trim().email('Valid institutional email is required.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(3, 'Full name must be at least 3 characters.').max(120),
  email: z.string().trim().email('Valid institutional email is required.').max(180),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  role: z.enum(['STUDENT', 'TENANT_ADMIN']).default('STUDENT'),
  tenantId: objectIdString,
  enrollmentId: z.string().trim().min(4, 'Enrollment or staff ID is required.').max(40),
  department: z.string().trim().min(2, 'Department is required.').max(120),
});

export const bootstrapSuperAdminSchema = z.object({
  name: z.string().trim().min(3).max(120),
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(128),
  enrollmentId: z.string().trim().min(3).max(40).optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(3).max(120),
  email: z.string().trim().email().max(180),
  department: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional().default(''),
  semesterOrDesignation: z.string().trim().max(120).optional(),
  notifications: z
    .object({
      newBooks: z.boolean(),
      libraryEvents: z.boolean(),
      readingReminders: z.boolean(),
      adminNotices: z.boolean(),
    })
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

export const createTenantSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{3,12}$/, 'Code must be 3–12 alphanumeric characters or hyphens.'),
  name: z.string().trim().min(4).max(160),
  city: z.string().trim().min(2).max(80),
  domain: z
    .string()
    .trim()
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, 'Must be a valid domain name.'),
  adminName: z.string().trim().min(3).max(120),
  adminEmail: z.string().trim().email().max(180),
  plan: z.enum(['Standard', 'Institutional', 'University']).default('Institutional'),
  storageLimitGb: z.coerce.number().min(10).max(1000).default(50),
});

export const updateTenantStatusSchema = z.object({
  status: z.enum(['Active', 'Trial', 'Suspended']),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(3).max(120),
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(128).optional(),
  enrollmentId: z.string().trim().min(4).max(40),
  role: z.enum(['SUPER_ADMIN', 'TENANT_ADMIN', 'STUDENT']),
  tenantId: z.string().trim().optional().nullable(),
  department: z.string().trim().min(2).max(120),
  status: z.enum(['Active', 'Inactive', 'Pending']).default('Active'),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(['Active', 'Inactive', 'Pending']),
});

export const createBookSchema = z.object({
  isbn: z
    .string()
    .trim()
    .refine(
      (val) => /^(97(8|9))?\d{9}(\d|X)$/i.test(val.replace(/[-\s]/g, '')),
      'Must be a valid ISBN-10 or ISBN-13.'
    ),
  title: z.string().trim().min(3).max(220),
  author: z.string().trim().min(3).max(180),
  publisher: z.string().trim().min(2).max(160),
  edition: z.string().trim().max(60).default('1st Edition'),
  publicationYear: z.coerce.number().int().min(1950).max(2030),
  department: z.enum([
    'Computer Applications',
    'Computer Science',
    'Database Systems',
    'Cloud Computing',
    'Software Engineering',
    'Data Science',
    'Mathematics',
    'Management',
  ]),
  language: z.string().trim().max(40).default('English'),
  pages: z.coerce.number().int().min(10).max(5000),
  fileSizeMb: z.coerce.number().min(0.01).max(50).default(4.5),
  format: z.enum(['PDF', 'EPUB']).default('PDF'),
  availability: z.enum(['Available', 'Reference Only', 'Archived']).default('Available'),
  coverImage: z.string().trim().max(400).optional(),
  description: z.string().trim().min(20).max(2000),
  chapters: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
  pdfFileName: z.string().trim().max(260).optional(),
  // Optional for SUPER_ADMIN only; ignored for TENANT_ADMIN
  tenantId: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    objectIdString.optional()
  ),
});

export const updateBookSchema = createBookSchema.partial();

export const upsertBookmarkSchema = z.object({
  bookId: objectIdString,
  savedPage: z.coerce.number().int().min(1).max(5000).default(1),
  note: z.string().trim().max(1000).optional().default(''),
});

export const updateBookmarkSchema = z.object({
  savedPage: z.coerce.number().int().min(1).max(5000),
  note: z.string().trim().max(1000),
});

export const recordReadingProgressSchema = z.object({
  bookId: objectIdString,
  currentPage: z.coerce.number().int().min(1).max(5000),
  minutesSpentDelta: z.coerce.number().int().min(1).max(600).default(10),
});

export const trackReadingEventSchema = z.object({
  bookId: objectIdString,
  eventType: z.enum(['OPEN_BOOK', 'PAGE_TURN', 'COMPLETE_BOOK', 'BOOKMARK_ADDED']),
  pageNumber: z.coerce.number().int().min(1).max(5000).optional(),
  durationSeconds: z.coerce.number().int().min(0).max(86400).optional(),
});

export const createEventSchema = z.object({
  title: z.string().trim().min(5).max(200),
  category: z.enum(['Workshop', 'Seminar', 'Notice', 'Exam Resource']),
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  time: z.string().trim().min(2).max(80),
  venue: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(15).max(1500),
  // Optional for SUPER_ADMIN only (omit or "platform" for platform-wide)
  tenantId: z.string().trim().optional().nullable(),
});
