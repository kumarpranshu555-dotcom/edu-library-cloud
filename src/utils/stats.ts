import type {
  Book,
  BookmarkItem,
  LibraryEvent,
  ReadingHistoryItem,
  Tenant,
  UserAccount,
} from '../types';

export function computeSuperAdminStats(tenants: Tenant[], books: Book[], users: UserAccount[]) {
  const activeTenants = tenants.filter((t) => t.status === 'Active').length;
  const totalStudents = tenants.reduce((acc, t) => acc + t.studentCount, 0);
  const totalStorageGb = Number(
    tenants.reduce((acc, t) => acc + t.storageUsedGb, 0).toFixed(1)
  );
  const totalReads = books.reduce((acc, b) => acc + b.readCount, 0);

  return {
    totalTenants: tenants.length,
    activeTenants,
    totalStudents,
    totalCatalogBooks: books.length,
    totalSampleAccounts: users.length,
    totalStorageGb,
    totalReads,
  };
}

export function computeTenantAdminStats(
  tenantId: string,
  tenants: Tenant[],
  books: Book[],
  users: UserAccount[],
  events: LibraryEvent[]
) {
  const tenant = tenants.find((t) => t.id === tenantId);
  const collegeBooks = books.filter((b) => b.tenantId === tenantId);
  const collegeUsers = users.filter((u) => u.tenantId === tenantId);
  const collegeEvents = events.filter(
    (e) => e.tenantId === tenantId || e.tenantId === 'platform'
  );
  const totalReads = collegeBooks.reduce((sum, b) => sum + b.readCount, 0);

  return {
    tenantName: tenant?.name ?? 'Assigned Institution',
    storageUsedGb: tenant?.storageUsedGb ?? 0,
    storageLimitGb: tenant?.storageLimitGb ?? 100,
    bookCount: collegeBooks.length,
    activeUsers: collegeUsers.filter((u) => u.status === 'Active').length,
    pendingUsers: collegeUsers.filter((u) => u.status === 'Pending').length,
    upcomingEvents: collegeEvents.length,
    totalReads,
  };
}

export function computeStudentStats(
  bookmarks: BookmarkItem[],
  history: ReadingHistoryItem[],
  events: LibraryEvent[]
) {
  const completedCount = history.filter((h) => h.status === 'Completed').length;
  const inProgressCount = history.filter((h) => h.status === 'In Progress').length;
  const totalMinutes = history.reduce((sum, h) => sum + h.minutesSpent, 0);
  const totalHours = Number((totalMinutes / 60).toFixed(1));

  return {
    booksOpened: history.length,
    completedCount,
    inProgressCount,
    bookmarksCount: bookmarks.length,
    totalHours,
    upcomingEventsCount: events.length,
  };
}

export function computeDepartmentBreakdown(books: Book[]): Array<{ department: string; count: number; percent: number }> {
  if (books.length === 0) return [];
  const counts = new Map<string, number>();
  for (const book of books) {
    counts.set(book.department, (counts.get(book.department) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([department, count]) => ({
      department,
      count,
      percent: Math.round((count / books.length) * 100),
    }))
    .sort((a, b) => b.count - a.count);
}
