import type {
  AccountStatus,
  Book,
  BookAvailability,
  EventCategory,
  LibraryEvent,
  ReadingHistoryItem,
  ReadingStatus,
  Tenant,
  TenantPlan,
  TenantStatus,
  UserAccount,
  UserRole,
} from '../types';

export interface BookFilterOptions {
  search: string;
  department: string;
  availability: 'All' | BookAvailability;
  tenantId: string;
  sortBy: 'title' | 'recent' | 'popular';
}

export function filterAndSortBooks(books: Book[], options: BookFilterOptions): Book[] {
  const query = options.search.trim().toLowerCase();

  const filtered = books.filter((book) => {
    const matchesSearch =
      !query ||
      book.title.toLowerCase().includes(query) ||
      book.author.toLowerCase().includes(query) ||
      book.isbn.toLowerCase().includes(query) ||
      book.department.toLowerCase().includes(query);

    const matchesDept = options.department === 'All' || book.department === options.department;
    const matchesAvailability =
      options.availability === 'All' || book.availability === options.availability;
    const matchesTenant = options.tenantId === 'All' || book.tenantId === options.tenantId;

    return matchesSearch && matchesDept && matchesAvailability && matchesTenant;
  });

  return [...filtered].sort((a, b) => {
    if (options.sortBy === 'popular') {
      return b.readCount - a.readCount;
    }
    if (options.sortBy === 'recent') {
      return b.uploadedDate.localeCompare(a.uploadedDate);
    }
    return a.title.localeCompare(b.title);
  });
}

export interface UserFilterOptions {
  search: string;
  role: 'All' | UserRole;
  status: 'All' | AccountStatus;
  tenantScopeId?: string;
}

export function filterUsers(users: UserAccount[], options: UserFilterOptions): UserAccount[] {
  const query = options.search.trim().toLowerCase();

  return users.filter((user) => {
    const matchesScope = !options.tenantScopeId || user.tenantId === options.tenantScopeId;
    const matchesRole = options.role === 'All' || user.role === options.role;
    const matchesStatus = options.status === 'All' || user.status === options.status;
    const matchesSearch =
      !query ||
      user.name.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query) ||
      user.enrollmentId.toLowerCase().includes(query) ||
      user.department.toLowerCase().includes(query) ||
      user.tenantName.toLowerCase().includes(query);

    return matchesScope && matchesRole && matchesStatus && matchesSearch;
  });
}

export interface TenantFilterOptions {
  search: string;
  plan: 'All' | TenantPlan;
  status: 'All' | TenantStatus;
}

export function filterTenants(tenants: Tenant[], options: TenantFilterOptions): Tenant[] {
  const query = options.search.trim().toLowerCase();

  return tenants.filter((tenant) => {
    const matchesPlan = options.plan === 'All' || tenant.plan === options.plan;
    const matchesStatus = options.status === 'All' || tenant.status === options.status;
    const matchesSearch =
      !query ||
      tenant.name.toLowerCase().includes(query) ||
      tenant.code.toLowerCase().includes(query) ||
      tenant.city.toLowerCase().includes(query) ||
      tenant.domain.toLowerCase().includes(query);

    return matchesPlan && matchesStatus && matchesSearch;
  });
}

export function filterReadingHistory(
  history: ReadingHistoryItem[],
  books: Book[],
  search: string,
  status: 'All' | ReadingStatus
): Array<ReadingHistoryItem & { book: Book }> {
  const query = search.trim().toLowerCase();
  const bookMap = new Map(books.map((book) => [book.id, book]));

  return history
    .map((item) => {
      const book = bookMap.get(item.bookId);
      return book ? { ...item, book } : null;
    })
    .filter((entry): entry is ReadingHistoryItem & { book: Book } => {
      if (!entry) return false;
      const matchesStatus = status === 'All' || entry.status === status;
      const matchesSearch =
        !query ||
        entry.book.title.toLowerCase().includes(query) ||
        entry.book.author.toLowerCase().includes(query) ||
        entry.book.department.toLowerCase().includes(query);
      return matchesStatus && matchesSearch;
    })
    .sort((a, b) => b.lastReadDate.localeCompare(a.lastReadDate));
}

export function filterEvents(
  events: LibraryEvent[],
  search: string,
  category: 'All' | EventCategory
): LibraryEvent[] {
  const query = search.trim().toLowerCase();
  return events
    .filter((evt) => {
      const matchesCategory = category === 'All' || evt.category === category;
      const matchesSearch =
        !query ||
        evt.title.toLowerCase().includes(query) ||
        evt.summary.toLowerCase().includes(query) ||
        evt.venue.toLowerCase().includes(query) ||
        evt.tenantName.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function calculateProgressPercent(currentPage: number, totalPages: number): number {
  if (totalPages <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((currentPage / totalPages) * 100)));
}

export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'Super Admin';
    case 'TENANT_ADMIN':
      return 'Tenant Admin';
    case 'STUDENT':
      return 'Student';
  }
}
