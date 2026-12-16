import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Students', path: '/admin/students', icon: Users },
  { label: 'Admissions', path: '/admin/admissions', icon: UserPlus },
  { label: 'Parents', path: '/admin/parents', icon: UserCheck },
  { label: 'Attendance', path: '/admin/attendance', icon: ClipboardCheck },
  { label: 'Fees & Payments', path: '/admin/fees', icon: CreditCard },
  { label: 'Batches & Timetable', path: '/admin/batches', icon: CalendarClock },
  { label: 'Tournaments', path: '/admin/tournaments', icon: Trophy },
  { label: 'Belt Exams', path: '/admin/belt-exams', icon: Award },
  { label: 'Announcements', path: '/admin/announcements', icon: Megaphone },
  { label: 'Reports', path: '/admin/reports', icon: BarChart3 },
];

const MOBILE_BOTTOM_ITEMS: NavItem[] = [
  { label: 'Home', path: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Students', path: '/admin/students', icon: Users },
  { label: 'Attendance', path: '/admin/attendance', icon: ClipboardCheck },
  { label: 'Fees', path: '/admin/fees', icon: CreditCard },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeNav = ADMIN_NAV_ITEMS.find((item) =>
    location.pathname.startsWith(item.path)
  );
  const pageTitle = activeNav?.label || 'Admin Portal';

  const renderSidebarLinks = (onItemClick?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={onItemClick}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-legacy-red text-white font-semibold'
                  : 'text-gray-300 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-legacy-bg flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-legacy-black text-white border-r border-gray-800">
        {/* Academy Brand Header */}
        <div className="h-16 px-4 flex items-center gap-3 border-b border-white/10">
          <div className="w-10 h-10 rounded-full overflow-hidden border border-white/25 bg-black shrink-0">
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
              Instructor Portal
            </p>
          </div>
        </div>

        {renderSidebarLinks()}

        {/* Admin Profile & Logout */}
        <div className="p-3 border-t border-white/10">
          <div className="px-3 py-2 mb-2">
            <p className="text-sm font-semibold text-white truncate">
              {user?.fullName}
            </p>
            <p className="text-xs text-gray-400 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 h-10 rounded-lg bg-white/10 hover:bg-legacy-red text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Out Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-legacy-black text-white flex flex-col z-10 h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full overflow-hidden border border-white/25 bg-black">
                  <img
                    src="/legacy-logo.jpeg"
                    alt="LEGACY Logo"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <p className="text-sm font-extrabold">LEGACY</p>
                  <p className="text-[11px] text-gray-400">Admin Menu</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-gray-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {renderSidebarLinks(() => setMobileMenuOpen(false))}

            <div className="p-3 border-t border-white/10">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 h-11 rounded-lg bg-legacy-red text-sm font-semibold text-white cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Responsive Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-gray-200 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-legacy-black hover:bg-gray-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="lg:hidden w-8 h-8 rounded-full overflow-hidden border border-legacy-black bg-black shrink-0">
              <img
                src="/legacy-logo.jpeg"
                alt="LEGACY Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <h1 className="text-lg font-bold text-legacy-black truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Desktop Quick Search */}
            <div className="hidden md:flex items-center relative w-64">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                placeholder="Search student or ID..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-300 bg-gray-50 text-sm focus:bg-white focus:outline-none focus:border-legacy-black"
              />
            </div>

            <button
              type="button"
              aria-label="Notifications"
              className="relative p-2 rounded-lg text-legacy-muted hover:text-legacy-black hover:bg-gray-100 cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              <span className="w-2 h-2 rounded-full bg-legacy-red absolute top-2 right-2" />
            </button>
          </div>
        </header>

        {/* Active Page Content (extra bottom padding on mobile for bottom tab bar) */}
        <main className="flex-1 p-4 lg:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 grid grid-cols-5 h-16">
        {MOBILE_BOTTOM_ITEMS.map((item) => {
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
              <span>{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-legacy-muted cursor-pointer"
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}