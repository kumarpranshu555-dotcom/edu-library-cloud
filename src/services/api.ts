import type {
  AccountStatus,
  Book,
  BookmarkItem,
  LibraryEvent,
  ReadingHistoryItem,
  StorageHealthStatus,
  SuperAdminAnalyticsResponse,
  Tenant,
  TenantStatus,
  UserAccount,
  UserProfile,
  UserRole,
} from '../types';

import {
  isAuthTokenError,
  readStoredAuthToken,
  writeStoredAuthToken,
} from '../utils/authSession';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

let inMemoryAuthToken: string | null = readStoredAuthToken();
let unauthorizedListener: ((error: ApiError) => void) | null = null;

export function setApiToken(token: string | null): void {
  const normalized = token && token.trim() ? token.trim() : null;
  inMemoryAuthToken = normalized;
  writeStoredAuthToken(normalized);
}

export function getApiToken(): string | null {
  if (!inMemoryAuthToken) {
    inMemoryAuthToken = readStoredAuthToken();
  }
  return inMemoryAuthToken;
}

export function setUnauthorizedHandler(handler: ((error: ApiError) => void) | null): void {
  unauthorizedListener = handler;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Array<{ field: string; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Array<{ field: string; message: string }>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (!headers.has('Content-Type') && init.body && !isFormData) {
    headers.set('Content-Type', 'application/json');
  }
  const activeToken = getApiToken();
  if (activeToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the library server. Please check your connection and try again.'
    );
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  let body: any = null;
  if (contentType.includes('application/json')) {
    try {
      body = await response.json();
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const code = body?.code || 'API_ERROR';
    const message =
      body?.message ||
      body?.error ||
      `Request failed with status ${response.status}.`;
    const apiError = new ApiError(response.status, code, message, body?.details);

    if (isAuthTokenError(response.status, code)) {
      const hadToken = Boolean(activeToken);
      if (hadToken) {
        setApiToken(null);
      }
      if (unauthorizedListener) {
        unauthorizedListener(apiError);
      }
    }

    throw apiError;
  }

  if (body === null || typeof body !== 'object') {
    throw new ApiError(
      response.status || 502,
      'INVALID_API_RESPONSE',
      'Received an unexpected response from the server. Please try again.'
    );
  }

  return body as T;
}

export interface HealthResponse {
  service: string;
  status: 'ok' | 'degraded';
  database: {
    status: 'connected' | 'disconnected' | 'error';
    configured: boolean;
    message: string;
  };
  storage?: StorageHealthStatus;
  jwtSecretConfigured: boolean;
  timestamp: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile & { id: string; status?: AccountStatus };
}

export interface PublicTenantOption {
  id: string;
  code: string;
  name: string;
  city: string;
  domain: string;
}

export const api = {
  getHealth: (retry = false) =>
    request<HealthResponse>(retry ? '/health?retry=true' : '/health'),

  getBootstrapStatus: () => request<{ needsBootstrap: boolean }>('/auth/bootstrap-status'),

  bootstrapSuperAdmin: (payload: {
    name: string;
    email: string;
    password: string;
    enrollmentId?: string;
  }) =>
    request<AuthResponse>('/auth/bootstrap-super-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'STUDENT' | 'TENANT_ADMIN';
    tenantId: string;
    enrollmentId: string;
    department: string;
  }) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => request<{ user: UserProfile & { id: string } }>('/auth/me'),

  updateProfile: (payload: {
    name: string;
    email: string;
    department: string;
    phone: string;
    semesterOrDesignation?: string;
    notifications?: UserProfile['notifications'];
  }) =>
    request<{ user: UserProfile & { id: string } }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ message: string }>('/auth/password', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listPublicTenants: () => request<{ tenants: PublicTenantOption[] }>('/tenants/public'),

  listTenants: (params?: { search?: string; plan?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.plan && params.plan !== 'All') qs.set('plan', params.plan);
    if (params?.status && params.status !== 'All') qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ tenants: Tenant[] }>(`/tenants${suffix}`);
  },

  createTenant: (payload: {
    code: string;
    name: string;
    city: string;
    domain: string;
    adminName: string;
    adminEmail: string;
    plan: Tenant['plan'];
    storageLimitGb: number;
  }) =>
    request<{ tenant: Tenant }>('/tenants', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTenantStatus: (id: string, status: TenantStatus) =>
    request<{ tenant: { id: string; status: TenantStatus } }>(`/tenants/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  listUsers: (params?: { search?: string; role?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.role && params.role !== 'All') qs.set('role', params.role);
    if (params?.status && params.status !== 'All') qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ users: UserAccount[] }>(`/users${suffix}`);
  },

  createUser: (payload: {
    name: string;
    email: string;
    enrollmentId: string;
    role: UserRole;
    tenantId?: string | null;
    department: string;
    password?: string;
  }) =>
    request<{ user: UserAccount; temporaryPasswordGenerated: boolean }>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUserStatus: (id: string, status: AccountStatus) =>
    request<{ user: UserAccount }>(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteUser: (id: string) =>
    request<{ deletedId: string }>(`/users/${id}`, {
      method: 'DELETE',
    }),

  listBooks: (params?: {
    search?: string;
    department?: string;
    availability?: string;
    tenantId?: string;
    sortBy?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.department && params.department !== 'All') qs.set('department', params.department);
    if (params?.availability && params.availability !== 'All') {
      qs.set('availability', params.availability);
    }
    if (params?.tenantId && params.tenantId !== 'All') qs.set('tenantId', params.tenantId);
    if (params?.sortBy) qs.set('sortBy', params.sortBy);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ books: Book[] }>(`/books${suffix}`);
  },

  getBookById: (id: string) => request<{ book: Book }>(`/books/${id}`),

  createBook: (payload: {
    isbn: string;
    title: string;
    author: string;
    publisher: string;
    edition: string;
    publicationYear: number;
    department: Book['department'];
    language: string;
    pages: number;
    fileSizeMb: number;
    format: 'PDF' | 'EPUB';
    availability: Book['availability'];
    description: string;
    pdfFileName?: string;
    tenantId?: string;
    pdfFile?: File | null;
  }) => {
    if (payload.pdfFile) {
      const formData = new FormData();
      formData.append('isbn', payload.isbn);
      formData.append('title', payload.title);
      formData.append('author', payload.author);
      formData.append('publisher', payload.publisher);
      formData.append('edition', payload.edition);
      formData.append('publicationYear', String(payload.publicationYear));
      formData.append('department', payload.department);
      formData.append('language', payload.language);
      formData.append('pages', String(payload.pages));
      formData.append('fileSizeMb', String(payload.fileSizeMb));
      formData.append('format', 'PDF');
      formData.append('availability', payload.availability);
      formData.append('description', payload.description);
      if (payload.pdfFileName) formData.append('pdfFileName', payload.pdfFileName);
      if (payload.tenantId) formData.append('tenantId', payload.tenantId);
      formData.append('pdf', payload.pdfFile, payload.pdfFile.name);
      return request<{ book: Book }>('/books', {
        method: 'POST',
        body: formData,
      });
    }

    const { pdfFile: _unused, ...jsonPayload } = payload;
    return request<{ book: Book }>('/books', {
      method: 'POST',
      body: JSON.stringify(jsonPayload),
    });
  },

  uploadBookPdf: (bookId: string, file: File) => {
    const formData = new FormData();
    formData.append('pdf', file, file.name);
    return request<{ book: Book }>(`/books/${bookId}/pdf`, {
      method: 'POST',
      body: formData,
    });
  },

  fetchBookPdfBlob: async (bookId: string): Promise<{ blob: Blob; fileName: string }> => {
    const headers = new Headers();
    const activeToken = getApiToken();
    if (activeToken) {
      headers.set('Authorization', `Bearer ${activeToken}`);
    }

    let response: Response;
    try {
      response = await fetch(`${API_BASE}/books/${bookId}/pdf`, {
        method: 'GET',
        headers,
      });
    } catch {
      throw new ApiError(
        0,
        'NETWORK_ERROR',
        'Unable to reach the library server while loading the PDF document.'
      );
    }

    if (!response.ok) {
      const contentType = response.headers.get('content-type') || '';
      const body = contentType.includes('application/json') ? await response.json() : null;
      const code = body?.code || 'API_ERROR';
      const message =
        body?.message ||
        body?.error ||
        `Unable to open PDF (status ${response.status}).`;
      const apiError = new ApiError(response.status, code, message, body?.details);
      if (isAuthTokenError(response.status, code)) {
        if (activeToken) setApiToken(null);
        if (unauthorizedListener) unauthorizedListener(apiError);
      }
      throw apiError;
    }

    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/i);
    const fileName = match?.[1] || 'ebook.pdf';
    return { blob, fileName };
  },

  deleteBook: (id: string) =>
    request<{ deletedId: string }>(`/books/${id}`, {
      method: 'DELETE',
    }),

  listBookmarks: () => request<{ bookmarks: BookmarkItem[] }>('/bookmarks'),

  upsertBookmark: (payload: { bookId: string; savedPage?: number; note?: string }) =>
    request<{ bookmark: BookmarkItem }>('/bookmarks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBookmark: (id: string, payload: { savedPage: number; note: string }) =>
    request<{ bookmark: BookmarkItem }>(`/bookmarks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteBookmark: (id: string) =>
    request<{ deletedId: string; bookId: string }>(`/bookmarks/${id}`, {
      method: 'DELETE',
    }),

  getReadingHistory: (status?: string) => {
    const suffix = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
    return request<{ history: ReadingHistoryItem[] }>(`/reading/history${suffix}`);
  },

  recordReadingProgress: (payload: {
    bookId: string;
    currentPage: number;
    minutesSpentDelta?: number;
  }) =>
    request<{ item: ReadingHistoryItem }>('/reading/history', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  clearReadingHistory: () =>
    request<{ deletedCount: number }>('/reading/history', {
      method: 'DELETE',
    }),

  trackReadingEvent: (payload: {
    bookId: string;
    eventType: 'OPEN_BOOK' | 'PAGE_TURN' | 'COMPLETE_BOOK' | 'BOOKMARK_ADDED';
    pageNumber?: number;
    durationSeconds?: number;
  }) =>
    request<{ event: { id: string } }>('/reading/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listEvents: (params?: { search?: string; category?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category && params.category !== 'All') qs.set('category', params.category);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ events: LibraryEvent[] }>(`/events${suffix}`);
  },

  createEvent: (payload: {
    title: string;
    category: LibraryEvent['category'];
    date: string;
    time: string;
    venue: string;
    summary: string;
    tenantId?: string | null;
  }) =>
    request<{ event: LibraryEvent }>('/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleEventRsvp: (id: string) =>
    request<{ event: LibraryEvent }>(`/events/${id}/rsvp`, {
      method: 'POST',
    }),

  getDashboardAnalytics: () =>
    request<SuperAdminAnalyticsResponse | Record<string, unknown>>('/analytics/dashboard'),
};
