import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Bell,
  Search,
  ChevronRight,
  LogOut,
  User as UserIcon,
  Settings as SettingsIcon,
} from 'lucide-react';
import { useUIStore } from '@/store/ui.store';
import { useAuthStore } from '@/store/auth.store';
import {
  useAdminNotificationsQuery,
  useMarkAdminNotificationReadMutation,
} from '@/features/bookings/hooks/useBookings';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

export const Header: React.FC = () => {
  const { setMobileSidebarOpen } = useUIStore();
  const { user, isAuthenticated, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  const { data: notifications = [] } = useAdminNotificationsQuery(isAuthenticated);
  const markReadMutation = useMarkAdminNotificationReadMutation();
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // Compute breadcrumb title based on pathname
  const currentPath = location.pathname.replace('/', '') || 'dashboard';
  const pageTitle = currentPath.charAt(0).toUpperCase() + currentPath.slice(1);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-[#E1E5EA] bg-white px-4 lg:px-8">
      {/* Left side: Mobile menu toggle + breadcrumb / title */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileSidebarOpen(true)}
          className="lg:hidden h-9 w-9 text-[#64748B]"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
            <span>House Boy</span>
            <ChevronRight className="h-3 w-3" />
            <span className="font-medium text-[#182230]">{pageTitle}</span>
          </div>
          <h1 className="text-lg font-bold font-heading text-[#182230] leading-tight">
            {pageTitle}
          </h1>
        </div>
      </div>

      {/* Right side: Search, Notifications, Admin Profile */}
      <div className="flex items-center gap-3">
        {/* Search placeholder */}
        <div className="hidden md:flex items-center gap-2 rounded-lg border border-[#E1E5EA] bg-[#F8F9FA] px-3 py-1.5 text-xs text-[#64748B] w-64">
          <Search className="h-4 w-4 text-[#64748B]" />
          <span>Quick search (bookings, users)...</span>
          <kbd className="ml-auto rounded bg-white px-1.5 py-0.5 text-[10px] border border-[#E1E5EA] text-[#64748B]">
            ⌘K
          </kbd>
        </div>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-[#64748B] hover:text-[#182230] hover:bg-[#F8F9FA]"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
              </Button>
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF8A24] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF8A24]"></span>
                </span>
              )}
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 bg-white border-[#E1E5EA] p-1">
            <div className="px-3 py-2 text-xs font-semibold text-[#182230] border-b border-[#E1E5EA]">
              Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
            </div>
            {notifications.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[#64748B]">
                No notifications yet.
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto">
                {notifications.slice(0, 8).map((n) => {
                  const bookingId =
                    typeof n.metadata?.bookingId === 'string' ? n.metadata.bookingId : null;
                  return (
                    <DropdownMenuItem
                      key={n.id}
                      onClick={() => {
                        if (!n.isRead) {
                          markReadMutation.mutate(n.id);
                        }
                        if (bookingId) {
                          navigate(`/bookings?bookingId=${encodeURIComponent(bookingId)}`);
                        }
                      }}
                      className={`flex flex-col items-start gap-0.5 px-3 py-2 cursor-pointer text-xs ${
                        n.isRead ? 'opacity-70' : 'bg-blue-50/40 font-medium'
                      }`}
                    >
                      <span className="text-[#182230]">{n.title}</span>
                      <span className="text-[11px] text-[#64748B] line-clamp-2">{n.message}</span>
                    </DropdownMenuItem>
                  );
                })}
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User profile dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2.5 rounded-full p-1 hover:bg-[#F8F9FA] focus:outline-none">
              <Avatar className="h-8 w-8 border border-[#E1E5EA]">
                <AvatarFallback className="bg-[#1746A2] text-white text-xs font-semibold">
                  AD
                </AvatarFallback>
              </Avatar>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold text-[#182230] leading-none">
                  {user?.fullName || 'Administrator'}
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Super Admin
                </p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 bg-white border-[#E1E5EA]">
            <div className="flex items-center gap-2 p-2">
              <Avatar className="h-9 w-9">
                <AvatarFallback className="bg-[#1746A2] text-white text-xs">
                  AD
                </AvatarFallback>
              </Avatar>
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#182230]">{user?.fullName || 'Administrator'}</p>
                <p className="text-[11px] text-[#64748B]">{user?.email || 'admin@houseboy.com'}</p>
                <Badge variant="orange" className="text-[10px] py-0 px-1.5">
                  Super Admin
                </Badge>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => navigate('/settings')}
              className="cursor-pointer text-xs"
            >
              <SettingsIcon className="mr-2 h-4 w-4 text-[#64748B]" />
              Platform Settings
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => navigate('/settings')}
              className="cursor-pointer text-xs"
            >
              <UserIcon className="mr-2 h-4 w-4 text-[#64748B]" />
              Admin Profile
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleLogout}
              className="cursor-pointer text-xs text-red-600 focus:text-red-600 focus:bg-red-50"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};
