import { NavLink, Outlet } from 'react-router-dom';
import {
  CalendarClock,
  CreditCard,
  Home,
  LogOut,
  Megaphone,
  Trophy,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface ParentNavItem {
  label: string;
  mobileLabel: string;
  path: string;
  icon: LucideIcon;
}

const PARENT_NAV_ITEMS: ParentNavItem[] = [
  {
    label: 'Dashboard',
    mobileLabel: 'Home',
    path: '/parent/dashboard',
    icon: Home,
  },
  {
    label: 'Timetable',
    mobileLabel: 'Schedule',
    path: '/parent/timetable',
    icon: CalendarClock,
  },
  {
    label: 'Fees',
    mobileLabel: 'Fees',
    path: '/parent/fees',
    icon: CreditCard,
  },
  {
    label: 'Tournaments',
    mobileLabel: 'Events',
    path: '/parent/tournaments',
    icon: Trophy,
  },
  {
    label: 'Announcements',
    mobileLabel: 'Notices',
    path: '/parent/announcements',
    icon: Megaphone,
  },
];

export default function ParentLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-legacy-bg flex flex-col">
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 bg-legacy-black text-white border-b border-gray-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full overflow-hidden border border-white/25 bg-black shrink-0">
              <img
                src="/legacy-logo.jpeg"
                alt="LEGACY Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="text-base font-extrabold tracking-tight leading-tight">
                LEGACY
              </p>
              <p className="text-[11px] text-gray-400 truncate">
                Parent &amp; Family Portal
              </p>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {PARENT_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-legacy-red text-white font-semibold'
                        : 'text-gray-300 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Parent Name & Sign Out */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-white">
                {user?.fullName}
              </p>
              <p className="text-[11px] text-gray-400">{user?.phone}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign Out"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white/10 hover:bg-legacy-red text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 grid grid-cols-5 h-16">
        {PARENT_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                  isActive ? 'text-legacy-red' : 'text-legacy-muted'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{item.mobileLabel}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}