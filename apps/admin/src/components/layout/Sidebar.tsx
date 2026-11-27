import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Wrench,
  CalendarCheck,
  CreditCard,
  BarChart3,
  Settings,
  Star,
  ChevronLeft,
  ChevronRight,
  Shield,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/store/ui.store';
import { Button } from '@/components/ui/button';

export interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
}

export const navigationItems: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Customers', href: '/customers', icon: Users },
  { name: 'Workers', href: '/workers', icon: UserCheck },
  { name: 'Services', href: '/services', icon: Wrench },
  { name: 'Bookings', href: '/bookings', icon: CalendarCheck },
  { name: 'Payments', href: '/payments', icon: CreditCard },
  { name: 'Reviews', href: '/reviews', icon: Star },
  { name: 'Reports', href: '/reports', icon: BarChart3 },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const { sidebarCollapsed, toggleSidebar, mobileSidebarOpen, setMobileSidebarOpen } =
    useUIStore();
  const location = useLocation();

  return (
    <>
      {/* Mobile backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#E1E5EA] bg-white transition-all duration-300 lg:static',
          sidebarCollapsed ? 'w-20' : 'w-64',
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Logo area */}
        <div className="flex h-16 items-center justify-between border-b border-[#E1E5EA] px-4">
          <NavLink to="/dashboard" className="flex items-center gap-3 overflow-hidden">
            {sidebarCollapsed ? (
              <img
                src="/brand/house-boy-icon.svg"
                alt="House Boy Icon"
                className="h-9 w-9 shrink-0 transition-transform duration-200"
              />
            ) : (
              <img
                src="/brand/house-boy-horizontal.svg"
                alt="House Boy Logo"
                className="h-9 w-auto max-w-[170px] shrink-0"
              />
            )}
          </NavLink>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            className="hidden h-8 w-8 text-[#64748B] hover:text-[#182230] hover:bg-[#F8F9FA] lg:flex"
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
          <div className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
            {!sidebarCollapsed && 'Platform Management'}
          </div>

          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.href);

            return (
              <NavLink
                key={item.name}
                to={item.href}
                onClick={() => setMobileSidebarOpen(false)}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'bg-[#1746A2] text-white shadow-sm'
                    : 'text-[#182230] hover:bg-[#F8F9FA] hover:text-[#1746A2]'
                )}
                title={sidebarCollapsed ? item.name : undefined}
              >
                <Icon
                  className={cn(
                    'h-5 w-5 shrink-0 transition-colors',
                    isActive ? 'text-white' : 'text-[#64748B] group-hover:text-[#1746A2]'
                  )}
                />

                {!sidebarCollapsed && (
                  <span className="flex-1 truncate">{item.name}</span>
                )}

                {!sidebarCollapsed && item.badge && (
                  <span
                    className={cn(
                      'ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold',
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#FF8A24]/10 text-[#FF8A24]'
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer info in sidebar */}
        <div className="border-t border-[#E1E5EA] p-3">
          {!sidebarCollapsed ? (
            <div className="flex items-center gap-3 rounded-lg bg-[#F8F9FA] p-2.5 border border-[#E1E5EA]/60">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1746A2]/10 text-[#1746A2]">
                <Shield className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#182230]">Stage 4 Admin</p>
                <p className="truncate text-[11px] text-[#64748B]">House Boy v0.1.0</p>
              </div>
            </div>
          ) : (
            <div className="flex justify-center py-2" title="House Boy v0.1.0">
              <Shield className="h-5 w-5 text-[#1746A2]" />
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
