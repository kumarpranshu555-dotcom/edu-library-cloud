export type UserRole = 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'STUDENT';

export type AccountStatus = 'Active' | 'Inactive' | 'Pending';

export type TenantPlan = 'Standard' | 'Institutional' | 'University';

export type TenantStatus = 'Active' | 'Trial' | 'Suspended';

export type BookDepartment =
  | 'Computer Applications'
  | 'Computer Science'
  | 'Database Systems'
  | 'Cloud Computing'
  | 'Software Engineering'
  | 'Data Science'
  | 'Mathematics'
  | 'Management';

export type BookAvailability = 'Available' | 'Reference Only' | 'Archived';

export type ReadingStatus = 'In Progress' | 'Completed';

export type EventCategory = 'Workshop' | 'Seminar' | 'Notice' | 'Exam Resource';

export interface Tenant {
  id: string;
  code: string;
  name: string;
  city: string;
  domain: string;
  adminName: string;
  adminEmail: string;
  plan: TenantPlan;
  status: TenantStatus;
  studentCount: number;
  bookCount: number;
  storageUsedGb: number;
  storageLimitGb: number;
  joinedDate: string;
}

export interface UserAccount {
  id: string;
  enrollmentId: string;
  name: string;
  email: string;
  role: UserRole;
  tenantId: string;
  tenantName: string;
  department: string;
  status: AccountStatus;
  joinedDate: string;
  lastActive: string;
}

export interface Book {
  id: string;
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  edition: string;
  publicationYear: number;
  department: BookDepartment;
  language: string;
  pages: number;
  fileSizeMb: number;
  format: 'PDF' | 'EPUB';
  tenantId: string;
  tenantName: string;
  availability: BookAvailability;
  coverImage: string;
  pdfFileName?: string;
  hasPdfFile?: boolean;
  storageProvider?: 'supabase-storage' | 'none';
  storagePath?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  pdfUploadedAt?: string | null;
  description: string;
  chapters: string[];
  uploadedBy: string;
  uploadedDate: string;
  readCount: number;
}

export interface StorageHealthStatus {
  provider: 'supabase-storage';
  configured: boolean;
  bucket: string;
  bucketConfigured: boolean;
  urlConfigured: boolean;
  serviceRoleKeyConfigured: boolean;
  credentialsConfigured: boolean;
  maxUploadMb: number;
  message: string;
}

export interface SuperAdminAnalyticsResponse {
  role: 'SUPER_ADMIN';
  metrics: {
    totalTenants: number;
    activeTenants: number;
    totalStudents: number;
    totalUsers: number;
    totalBooks: number;
    booksWithPdf: number;
    totalReads: number;
    totalStorageGb: number;
  };
  departmentBreakdown: Array<{
    department: string;
    count: number;
    percent: number;
  }>;
  readingEventsLast30d: Record<string, number>;
}

export interface BookmarkItem {
  id: string;
  bookId: string;
  savedDate: string;
  note: string;
  savedPage: number;
}

export interface ReadingHistoryItem {
  id: string;
  bookId: string;
  lastReadDate: string;
  currentPage: number;
  totalPages: number;
  minutesSpent: number;
  status: ReadingStatus;
}

export interface LibraryEvent {
  id: string;
  title: string;
  category: EventCategory;
  date: string;
  time: string;
  venue: string;
  tenantId: string;
  tenantName: string;
  organizer: string;
  summary: string;
  rsvpCount: number;
  isInterested?: boolean;
}

export interface UserProfile {
  name: string;
  email: string;
  role: UserRole;
  enrollmentId: string;
  tenantId: string;
  tenantName: string;
  department: string;
  phone: string;
  semesterOrDesignation: string;
  notifications: {
    newBooks: boolean;
    libraryEvents: boolean;
    readingReminders: boolean;
    adminNotices: boolean;
  };
}
