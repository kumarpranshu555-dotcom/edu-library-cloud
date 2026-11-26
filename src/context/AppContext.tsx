import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AccountStatus,
  Book,
  BookmarkItem,
  LibraryEvent,
  ReadingHistoryItem,
  Tenant,
  TenantStatus,
  UserAccount,
  UserProfile,
  UserRole,
} from '../types';
import { SAMPLE_BOOKS } from '../sampleData/books';
import { SAMPLE_TENANTS } from '../sampleData/tenants';
import { DEFAULT_ROLE_PROFILES, SAMPLE_USERS } from '../sampleData/users';
import {
  SAMPLE_BOOKMARKS,
  SAMPLE_EVENTS,
  SAMPLE_READING_HISTORY,
} from '../sampleData/studentActivity';
import {
  api,
  ApiError,
  getApiToken,
  type HealthResponse,
  setApiToken,
  setUnauthorizedHandler,
} from '../services/api';
import { isAuthTokenError } from '../utils/authSession';

interface AppContextValue {
  role: UserRole;
  setRole: (role: UserRole) => void;
  isAuthenticated: boolean;
  isRestoringSession: boolean;
  sessionExpiredNotice: string | null;
  clearSessionExpiredNotice: () => void;
  authHealth: HealthResponse | null;
  isLoadingData: boolean;
  analyticsVersion: number;
  apiBannerError: string | null;
  clearApiBannerError: () => void;
  currentProfile: UserProfile;
  signIn: (email: string, password: string) => Promise<UserRole>;
  registerAccount: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'STUDENT' | 'TENANT_ADMIN';
    tenantId: string;
    enrollmentId: string;
    department: string;
  }) => Promise<UserRole>;
  bootstrapSuperAdmin: (payload: {
    name: string;
    email: string;
    password: string;
    enrollmentId?: string;
  }) => Promise<UserRole>;
  signOut: () => void;
  refreshData: () => Promise<void>;
  updateProfile: (updated: UserProfile) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<string>;
  books: Book[];
  addBook: (payload: {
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
  }) => Promise<Book>;
  uploadBookPdf: (bookId: string, file: File) => Promise<Book>;
  tenants: Tenant[];
  addTenant: (payload: {
    code: string;
    name: string;
    city: string;
    domain: string;
    adminName: string;
    adminEmail: string;
    plan: Tenant['plan'];
    storageLimitGb: number;
  }) => Promise<Tenant>;
  updateTenantStatus: (tenantId: string, status: TenantStatus) => Promise<void>;
  users: UserAccount[];
  addUser: (payload: {
    name: string;
    email: string;
    enrollmentId: string;
    role: UserRole;
    tenantId?: string | null;
    department: string;
    password?: string;
  }) => Promise<UserAccount>;
  updateUserStatus: (userId: string, status: AccountStatus) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;
  bookmarks: BookmarkItem[];
  toggleBookmark: (bookId: string, savedPage?: number, note?: string) => Promise<void>;
  updateBookmarkNote: (bookmarkId: string, note: string, savedPage: number) => Promise<void>;
  removeBookmark: (bookmarkId: string) => Promise<void>;
  readingHistory: ReadingHistoryItem[];
  recordReadingVisit: (book: Book, page?: number) => Promise<void>;
  clearReadingHistory: () => Promise<void>;
  events: LibraryEvent[];
  addEvent: (payload: {
    title: string;
    category: LibraryEvent['category'];
    date: string;
    time: string;
    venue: string;
    summary: string;
    tenantId?: string | null;
  }) => Promise<LibraryEvent>;
  toggleEventInterest: (eventId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>('SUPER_ADMIN');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(() => Boolean(getApiToken()));
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);
  const [authProfile, setAuthProfile] = useState<UserProfile | null>(null);
  const [authHealth, setAuthHealth] = useState<HealthResponse | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [analyticsVersion, setAnalyticsVersion] = useState(0);
  const [apiBannerError, setApiBannerError] = useState<string | null>(null);

  // Sample display records are shown ONLY when browsing unauthenticated preview mode;
  // once signed in against MongoDB Atlas, all arrays are hydrated from real API responses.
  const [books, setBooks] = useState<Book[]>(SAMPLE_BOOKS);
  const [tenants, setTenants] = useState<Tenant[]>(SAMPLE_TENANTS);
  const [users, setUsers] = useState<UserAccount[]>(SAMPLE_USERS);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(SAMPLE_BOOKMARKS);
  const [readingHistory, setReadingHistory] = useState<ReadingHistoryItem[]>(
    SAMPLE_READING_HISTORY
  );
  const [events, setEvents] = useState<LibraryEvent[]>(SAMPLE_EVENTS);

  const checkHealth = useCallback(async (retry = false) => {
    try {
      const health = await api.getHealth(retry);
      setAuthHealth(health);
    } catch {
      setAuthHealth({
        service: 'EduLibrary Cloud API',
        status: 'degraded',
        database: {
          status: 'disconnected',
          configured: false,
          message: 'Backend API is unreachable.',
        },
        jwtSecretConfigured: false,
        timestamp: new Date().toISOString(),
      });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const hydrateLiveData = useCallback(async (activeRole: UserRole) => {
    setIsLoadingData(true);
    setApiBannerError(null);
    try {
      const requests: Array<Promise<void>> = [
        api.listBooks().then((res) => setBooks(Array.isArray(res?.books) ? res.books : [])),
        api
          .listBookmarks()
          .then((res) => setBookmarks(Array.isArray(res?.bookmarks) ? res.bookmarks : [])),
        api
          .getReadingHistory()
          .then((res) => setReadingHistory(Array.isArray(res?.history) ? res.history : [])),
        api.listEvents().then((res) => setEvents(Array.isArray(res?.events) ? res.events : [])),
      ];

      if (activeRole === 'SUPER_ADMIN') {
        requests.push(
          api.listTenants().then((res) => setTenants(Array.isArray(res?.tenants) ? res.tenants : []))
        );
      }
      if (activeRole === 'SUPER_ADMIN' || activeRole === 'TENANT_ADMIN') {
        requests.push(
          api.listUsers().then((res) => setUsers(Array.isArray(res?.users) ? res.users : []))
        );
      }

      await Promise.all(requests);
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Unable to load library records. Please try again.';
      setApiBannerError(message);
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  const resetToUnauthenticatedState = useCallback(() => {
    setApiToken(null);
    setIsAuthenticated(false);
    setAuthProfile(null);
    setBooks(SAMPLE_BOOKS);
    setTenants(SAMPLE_TENANTS);
    setUsers(SAMPLE_USERS);
    setBookmarks(SAMPLE_BOOKMARKS);
    setReadingHistory(SAMPLE_READING_HISTORY);
    setEvents(SAMPLE_EVENTS);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((error) => {
      resetToUnauthenticatedState();
      setSessionExpiredNotice(
        error.code === 'AUTH_TOKEN_INVALID'
          ? 'Your session has expired. Please sign in again.'
          : 'Please sign in to continue.'
      );
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [resetToUnauthenticatedState]);

  useEffect(() => {
    const existingToken = getApiToken();
    if (!existingToken) {
      setIsRestoringSession(false);
      return;
    }

    let cancelled = false;
    setIsRestoringSession(true);

    api
      .getMe()
      .then(async (res) => {
        if (cancelled || !res?.user) return;
        setAuthProfile(res.user);
        setRoleState(res.user.role);
        setIsAuthenticated(true);
        setSessionExpiredNotice(null);
        await hydrateLiveData(res.user.role);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error instanceof ApiError && isAuthTokenError(error.status, error.code)) {
          resetToUnauthenticatedState();
          setSessionExpiredNotice('Your session has expired. Please sign in again.');
        } else {
          // Preserve token on transient network/DB hiccup; allow manual retry or sign-in
          setIsAuthenticated(false);
          setAuthProfile(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsRestoringSession(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [hydrateLiveData, resetToUnauthenticatedState]);

  const setRole = (nextRole: UserRole) => {
    // When signed in with a real JWT, role comes strictly from the verified backend session.
    if (isAuthenticated) return;
    setRoleState(nextRole);
  };

  const currentProfile: UserProfile = authProfile ?? DEFAULT_ROLE_PROFILES[role];

  const completeAuthSession = async (token: string, user: UserProfile) => {
    setApiToken(token);
    setAuthProfile(user);
    setRoleState(user.role);
    setIsAuthenticated(true);
    setSessionExpiredNotice(null);
    setApiBannerError(null);
    await hydrateLiveData(user.role);
    return user.role;
  };

  const signIn = async (email: string, password: string): Promise<UserRole> => {
    const res = await api.login({ email, password });
    return completeAuthSession(res.token, res.user);
  };

  const registerAccount = async (payload: {
    name: string;
    email: string;
    password: string;
    role: 'STUDENT' | 'TENANT_ADMIN';
    tenantId: string;
    enrollmentId: string;
    department: string;
  }): Promise<UserRole> => {
    const res = await api.register(payload);
    return completeAuthSession(res.token, res.user);
  };

  const bootstrapSuperAdmin = async (payload: {
    name: string;
    email: string;
    password: string;
    enrollmentId?: string;
  }): Promise<UserRole> => {
    const res = await api.bootstrapSuperAdmin(payload);
    return completeAuthSession(res.token, res.user);
  };

  const signOut = () => {
    resetToUnauthenticatedState();
    setApiBannerError(null);
    setSessionExpiredNotice(null);
  };

  const refreshData = async () => {
    await checkHealth(true);
    if (isAuthenticated && getApiToken()) {
      await hydrateLiveData(role);
      setAnalyticsVersion((v) => v + 1);
    }
  };

  const captureError = (error: unknown): never => {
    const msg =
      error instanceof ApiError
        ? isAuthTokenError(error.status, error.code)
          ? 'Your session has expired. Please sign in again.'
          : error.message
        : 'Unable to complete the request. Please try again.';
    setApiBannerError(msg);
    throw error;
  };

  const updateProfile = async (updated: UserProfile) => {
    try {
      setApiBannerError(null);
      const res = await api.updateProfile({
        name: updated.name,
        email: updated.email,
        department: updated.department,
        phone: updated.phone,
        semesterOrDesignation: updated.semesterOrDesignation,
        notifications: updated.notifications,
      });
      setAuthProfile(res.user);
    } catch (error) {
      captureError(error);
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    try {
      setApiBannerError(null);
      const res = await api.changePassword({ currentPassword, newPassword });
      return res.message;
    } catch (error) {
      return captureError(error);
    }
  };

  const syncTenantsForSuperAdmin = async () => {
    if (role === 'SUPER_ADMIN' && isAuthenticated && getApiToken()) {
      try {
        const tenantRes = await api.listTenants();
        if (Array.isArray(tenantRes?.tenants)) {
          setTenants(tenantRes.tenants);
        }
      } catch {
        // Non-blocking secondary refresh
      }
    }
  };

  const addBook: AppContextValue['addBook'] = async (payload) => {
    try {
      setApiBannerError(null);
      const res = await api.createBook(payload);
      if (!res?.book) {
        throw new ApiError(502, 'INVALID_BOOK_RESPONSE', 'Server returned an empty book payload.');
      }
      setBooks((prev) => [res.book, ...prev.filter(Boolean)]);
      setAnalyticsVersion((v) => v + 1);
      void syncTenantsForSuperAdmin();
      return res.book;
    } catch (error) {
      return captureError(error);
    }
  };

  const uploadBookPdf: AppContextValue['uploadBookPdf'] = async (bookId, file) => {
    try {
      setApiBannerError(null);
      const res = await api.uploadBookPdf(bookId, file);
      if (!res?.book) {
        throw new ApiError(502, 'INVALID_BOOK_RESPONSE', 'Server returned an empty book payload.');
      }
      setBooks((prev) =>
        prev.filter(Boolean).map((book) => (book.id === bookId ? res.book : book))
      );
      setAnalyticsVersion((v) => v + 1);
      void syncTenantsForSuperAdmin();
      return res.book;
    } catch (error) {
      return captureError(error);
    }
  };

  const addTenant: AppContextValue['addTenant'] = async (payload) => {
    try {
      setApiBannerError(null);
      const res = await api.createTenant(payload);
      if (!res?.tenant) {
        throw new ApiError(502, 'INVALID_TENANT_RESPONSE', 'Server returned an empty tenant payload.');
      }
      setTenants((prev) => [res.tenant, ...prev.filter(Boolean)]);
      setAnalyticsVersion((v) => v + 1);
      return res.tenant;
    } catch (error) {
      return captureError(error);
    }
  };

  const updateTenantStatus = async (tenantId: string, status: TenantStatus) => {
    try {
      setApiBannerError(null);
      await api.updateTenantStatus(tenantId, status);
      setTenants((prev) =>
        prev.map((tenant) => (tenant.id === tenantId ? { ...tenant, status } : tenant))
      );
      setAnalyticsVersion((v) => v + 1);
    } catch (error) {
      captureError(error);
    }
  };

  const addUser: AppContextValue['addUser'] = async (payload) => {
    try {
      setApiBannerError(null);
      const res = await api.createUser(payload);
      if (!res?.user) {
        throw new ApiError(502, 'INVALID_USER_RESPONSE', 'Server returned an empty user payload.');
      }
      setUsers((prev) => [res.user, ...prev.filter(Boolean)]);
      setAnalyticsVersion((v) => v + 1);
      void syncTenantsForSuperAdmin();
      return res.user;
    } catch (error) {
      return captureError(error);
    }
  };

  const updateUserStatus = async (userId: string, status: AccountStatus) => {
    try {
      setApiBannerError(null);
      const res = await api.updateUserStatus(userId, status);
      if (!res?.user) return;
      setUsers((prev) => prev.filter(Boolean).map((user) => (user.id === userId ? res.user : user)));
      setAnalyticsVersion((v) => v + 1);
    } catch (error) {
      captureError(error);
    }
  };

  const deleteUser = async (userId: string) => {
    try {
      setApiBannerError(null);
      await api.deleteUser(userId);
      setUsers((prev) => prev.filter((user) => user.id !== userId));
      setAnalyticsVersion((v) => v + 1);
      void syncTenantsForSuperAdmin();
    } catch (error) {
      captureError(error);
    }
  };

  const toggleBookmark = async (bookId: string, savedPage = 1, note = '') => {
    try {
      setApiBannerError(null);
      const existing = bookmarks.find((b) => b.bookId === bookId);
      if (existing) {
        await api.deleteBookmark(existing.id);
        setBookmarks((prev) => prev.filter((b) => b.bookId !== bookId));
      } else {
        const res = await api.upsertBookmark({ bookId, savedPage, note });
        if (res?.bookmark) {
          setBookmarks((prev) => [res.bookmark, ...prev.filter((b) => b && b.bookId !== bookId)]);
        }
      }
    } catch (error) {
      captureError(error);
    }
  };

  const updateBookmarkNote = async (bookmarkId: string, note: string, savedPage: number) => {
    try {
      setApiBannerError(null);
      const res = await api.updateBookmark(bookmarkId, { note, savedPage });
      if (!res?.bookmark) return;
      setBookmarks((prev) =>
        prev.filter(Boolean).map((item) => (item.id === bookmarkId ? res.bookmark : item))
      );
    } catch (error) {
      captureError(error);
    }
  };

  const removeBookmark = async (bookmarkId: string) => {
    try {
      setApiBannerError(null);
      await api.deleteBookmark(bookmarkId);
      setBookmarks((prev) => prev.filter((item) => item.id !== bookmarkId));
    } catch (error) {
      captureError(error);
    }
  };

  const recordReadingVisit = async (book: Book, page?: number) => {
    try {
      setApiBannerError(null);
      const existing = readingHistory.find((item) => item.bookId === book.id);
      const nextPage = page ?? Math.min(book.pages, (existing?.currentPage ?? 0) + 12);
      const res = await api.recordReadingProgress({
        bookId: book.id,
        currentPage: nextPage,
        minutesSpentDelta: 15,
      });
      await api.trackReadingEvent({
        bookId: book.id,
        eventType: nextPage >= book.pages ? 'COMPLETE_BOOK' : 'OPEN_BOOK',
        pageNumber: nextPage,
      });
      if (res?.item) {
        setReadingHistory((prev) => {
          const without = prev.filter((h) => h && h.bookId !== book.id);
          return [res.item, ...without];
        });
      }
    } catch (error) {
      captureError(error);
    }
  };

  const clearReadingHistory = async () => {
    try {
      setApiBannerError(null);
      await api.clearReadingHistory();
      setReadingHistory([]);
    } catch (error) {
      captureError(error);
    }
  };

  const addEvent: AppContextValue['addEvent'] = async (payload) => {
    try {
      setApiBannerError(null);
      const res = await api.createEvent(payload);
      if (!res?.event) {
        throw new ApiError(502, 'INVALID_EVENT_RESPONSE', 'Server returned an empty event payload.');
      }
      setEvents((prev) => [res.event, ...prev.filter(Boolean)]);
      return res.event;
    } catch (error) {
      return captureError(error);
    }
  };

  const toggleEventInterest = async (eventId: string) => {
    try {
      setApiBannerError(null);
      const res = await api.toggleEventRsvp(eventId);
      if (!res?.event) return;
      setEvents((prev) => prev.filter(Boolean).map((evt) => (evt.id === eventId ? res.event : evt)));
    } catch (error) {
      captureError(error);
    }
  };

  return (
    <AppContext.Provider
      value={{
        role,
        setRole,
        isAuthenticated,
        isRestoringSession,
        sessionExpiredNotice,
        clearSessionExpiredNotice: () => setSessionExpiredNotice(null),
        authHealth,
        isLoadingData,
        analyticsVersion,
        apiBannerError,
        clearApiBannerError: () => setApiBannerError(null),
        currentProfile,
        signIn,
        registerAccount,
        bootstrapSuperAdmin,
        signOut,
        refreshData,
        updateProfile,
        changePassword,
        books,
        addBook,
        uploadBookPdf,
        tenants,
        addTenant,
        updateTenantStatus,
        users,
        addUser,
        updateUserStatus,
        deleteUser,
        bookmarks,
        toggleBookmark,
        updateBookmarkNote,
        removeBookmark,
        readingHistory,
        recordReadingVisit,
        clearReadingHistory,
        events,
        addEvent,
        toggleEventInterest,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
