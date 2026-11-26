import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu } from 'lucide-react';
import type { UserRole } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { BrandLogo } from '../common/BrandLogo';

const ROUTE_BREADCRUMBS: Record<string, string> = {
  '/super-admin/dashboard': 'Super Admin / Platform Overview',
  '/tenant-admin/dashboard': 'Tenant Admin / College Dashboard',
  '/student/dashboard': 'Student / Dashboard',
  '/books': 'Library / E-Books Catalog',
  '/books/upload': 'Library / Upload E-Book',
  '/users': 'Administration / User Management',
  '/tenants': 'Platform / College & Tenant Management',
  '/bookmarks': 'Student / My Bookmarks',
  '/history': 'Student / Reading History',
  '/events': 'Campus / Events & Announcements',
  '/settings': 'Account / Profile & Settings',
};

const ROLE_DEFAULT_HOME: Record<UserRole, string> = {
  SUPER_ADMIN: '/super-admin/dashboard',
  TENANT_ADMIN: '/tenant-admin/dashboard',
  STUDENT: '/student/dashboard',
};

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const { role, setRole, isAuthenticated, currentProfile } = useAppContext();
  const location = useLocation();
  const navigate = useNavigate();

  const breadcrumb =
    ROUTE_BREADCRUMBS[location.pathname] ??
    (location.pathname.startsWith('/books/') ? 'Library / Book Details' : 'EduLibrary Cloud');

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRole(nextRole);
    navigate(ROLE_DEFAULT_HOME[nextRole]);
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="lg:hidden shrink-0">
          <BrandLogo variant="dark" size="sm" />
        </div>
        <span className="hidden sm:inline lg:hidden text-slate-300" aria-hidden="true">
          |
        </span>
        <p className="hidden sm:block lg:block text-sm font-medium text-slate-600 truncate">
          {breadcrumb}
        </p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {isAuthenticated ? (
          <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
            {role === 'SUPER_ADMIN'
              ? 'Super Admin'
              : role === 'TENANT_ADMIN'
                ? 'College Librarian'
                : 'Student'}
          </span>
        ) : (
          <div className="flex items-center gap-2">
            <label
              htmlFor="role-preview-select"
              className="hidden sm:inline text-xs font-medium text-slate-500 whitespace-nowrap"
            >
              Workspace:
            </label>
            <select
              id="role-preview-select"
              aria-label="Switch workspace view"
              value={role}
              onChange={(e) => handleRoleSwitch(e.target.value as UserRole)}
              className="rounded-md border border-slate-300 bg-slate-50 pl-2.5 pr-7 py-1.5 text-xs font-medium text-[#0F294A] focus:border-blue-600 focus:outline-none"
            >
              <option value="SUPER_ADMIN">Super Admin</option>
              <option value="TENANT_ADMIN">Tenant Admin</option>
              <option value="STUDENT">Student</option>
            </select>
          </div>
        )}

        <Link
          to="/settings"
          className="hidden sm:inline-flex items-center gap-2 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F294A] transition-colors whitespace-nowrap shrink-0"
        >
          <span>{currentProfile.name}</span>
        </Link>
      </div>
    </header>
  );
}
