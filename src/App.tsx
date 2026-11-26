import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { MainLayout } from './components/layout/MainLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { SuperAdminDashboard } from './pages/dashboards/SuperAdminDashboard';
import { TenantAdminDashboard } from './pages/dashboards/TenantAdminDashboard';
import { StudentDashboard } from './pages/dashboards/StudentDashboard';
import { BooksListPage } from './pages/books/BooksListPage';
import { BookDetailsPage } from './pages/books/BookDetailsPage';
import { BookUploadPage } from './pages/books/BookUploadPage';
import { UserManagementPage } from './pages/management/UserManagementPage';
import { TenantManagementPage } from './pages/management/TenantManagementPage';
import { BookmarksPage } from './pages/student/BookmarksPage';
import { ReadingHistoryPage } from './pages/student/ReadingHistoryPage';
import { EventsPage } from './pages/shared/EventsPage';
import { ProfileSettingsPage } from './pages/shared/ProfileSettingsPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          {/* Public authentication screens */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Role-based workspace layout */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<Navigate to="/super-admin/dashboard" replace />} />
            <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
            <Route path="/tenant-admin/dashboard" element={<TenantAdminDashboard />} />
            <Route path="/student/dashboard" element={<StudentDashboard />} />

            <Route path="/books" element={<BooksListPage />} />
            <Route path="/books/upload" element={<BookUploadPage />} />
            <Route path="/books/:id" element={<BookDetailsPage />} />

            <Route path="/users" element={<UserManagementPage />} />
            <Route path="/tenants" element={<TenantManagementPage />} />

            <Route path="/bookmarks" element={<BookmarksPage />} />
            <Route path="/history" element={<ReadingHistoryPage />} />

            <Route path="/events" element={<EventsPage />} />
            <Route path="/settings" element={<ProfileSettingsPage />} />
          </Route>

          {/* Fallback redirect */}
          <Route path="*" element={<Navigate to="/super-admin/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
