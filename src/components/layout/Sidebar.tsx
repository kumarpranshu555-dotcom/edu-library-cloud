import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  BookOpen,
  Bookmark,
  Building2,
  CalendarDays,
  Clock,
  LayoutDashboard,
  LogOut,
  Settings,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { UserRole } from '../../types';
import { formatRoleLabel } from '../../utils/filters';
import { BrandLogo } from '../common/BrandLogo';

export interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function getNavItemsForRole(role: UserRole): NavItem[] {
  if (role === 'SUPER_ADMIN') {
    return [
      { label: 'Platform Overview', to: '/super-admin/dashboard', icon: LayoutDashboard },
      { label: 'Colleges & Tenants', to: '/tenants', icon: Building2 },
      { label: 'User Management', to: '/users', icon: Users },
      { label: 'E-Books Catalog', to: '/books', icon: BookOpen },
      { label: 'Upload E-Book', to: '/books/upload', icon: Upload },
      { label: 'Events & Notices', to: '/events', icon: CalendarDays },
      { label: 'Profile & Settings', to: '/settings', icon: Settings },
    ];
  }

  if (role === 'TENANT_ADMIN') {
    return [
      { label: 'College Dashboard', to: '/tenant-admin/dashboard', icon: LayoutDashboard },
      { label: 'E-Books Catalog', to: '/books', icon: BookOpen },
      { label: 'Upload E-Book', to: '/books/upload', icon: Upload },
      { label: 'College Users', to: '/users', icon: Users },
      { label: 'Events & Notices', to: '/events', icon: CalendarDays },
      { label: 'Profile & Settings', to: '/settings', icon: Settings },
    ];
  }

  return [
    { label: 'Student Dashboard', to: '/student/dashboard', icon: LayoutDashboard },
    { label: 'Browse E-Books', to: '/books', icon: BookOpen },
    { label: 'My Bookmarks', to: '/bookmarks', icon: Bookmark },
    { label: 'Reading History', to: '/history', icon: Clock },
    { label: 'Events & Notices', to: '/events', icon: CalendarDays },
    { label: 'Profile & Settings', to: '/settings', icon: Settings },
  ];
}

interface SidebarProps {
  role: UserRole;
  userName: string;
  tenantName: string;
  isAuthenticated: boolean;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  role,
  userName,
  tenantName,
  isAuthenticated,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navItems = getNavItemsForRole(role);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0F294A] text-white">
      <div className="flex h-16 items-center justify-between px-5 border-b border-white/10">
        <BrandLogo variant="light" size="sm" />
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-sky-100 hover:bg-white/10"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="px-5 py-3.5 border-b border-white/10">
        <p className="text-xs font-medium text-sky-200">{formatRoleLabel(role)} Workspace</p>
        <p className="mt-0.5 text-xs text-slate-300 truncate" title={tenantName}>
          {tenantName}
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Sidebar navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/books'}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-sky-500/20 text-white'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0 text-sky-200" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4 space-y-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-white truncate">{userName}</p>
          <p className="text-xs text-sky-200/80">
            {isAuthenticated ? 'Signed In · Active Account' : 'Guest Preview Mode'}
          </p>
        </div>
        <NavLink
          to="/login"
          onClick={() => {
            if (isAuthenticated) onSignOut();
            onCloseMobile();
          }}
          className="flex items-center justify-center gap-2 w-full rounded-md border border-white/20 px-3 py-2 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isAuthenticated ? 'Sign Out' : 'Sign In'}</span>
        </NavLink>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
