import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Bell, LogOut, Shield, ChevronDown, Terminal, Settings } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { Badge } from '../ui/Badge';

export const TopNavBar = () => {
  const { user, logout, isAdmin } = useAuth();
  const { notifications, unreadNotificationCount, markNotificationRead, markAllNotificationsRead } = useSocket();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchInputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    };

    const handleGlobalKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
      if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        searchInputRef.current?.blur();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/resources?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="frosted-topbar sticky top-0 z-40 w-full h-16 px-4 lg:px-6 flex items-center justify-between">
      {/* Left: Preserved Class Connect Logo */}
      <div className="flex items-center gap-3 shrink-0">
        <Link to="/dashboard" className="flex items-center gap-2.5 select-none">
          <div className="w-8 h-8 rounded-sm bg-[#6C35F5] flex items-center justify-center text-white">
            <Terminal className="w-4 h-4" />
          </div>
          <span className="font-semibold text-[17px] tracking-[-0.025em] text-[#0B0B0F]">
            Class Connect
          </span>
        </Link>
      </div>

      {/* Center: Frosted Search Pill */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-6">
        <form onSubmit={handleSearchSubmit} className="relative w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#86868B] pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="w-full h-9 pl-10 pr-4 text-[13px] bg-[#EFEFF4]/85 rounded-full text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:bg-white focus:ring-2 focus:ring-accent/20 transition-all"
          />
        </form>
      </div>

      {/* Right: Notifications & Profile */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative w-9 h-9 rounded-full flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-[#EFEFF4] transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadNotificationCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-accent text-white rounded-full text-[10px] font-semibold flex items-center justify-center">
                {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 frosted-popover rounded-[22px] p-4 z-50">
              <div className="flex items-center justify-between pb-3 border-b border-black/[0.06] mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-[#0B0B0F]">Notifications</span>
                  {unreadNotificationCount > 0 && <Badge variant="purple">{unreadNotificationCount}</Badge>}
                </div>
                {unreadNotificationCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto scroll-inset-sm pr-1 space-y-1.5">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#86868B]">No notifications</div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif._id}
                      onClick={() => {
                        if (!notif.isRead) markNotificationRead(notif._id);
                        if (notif.link) {
                          navigate(notif.link);
                          setShowNotifications(false);
                        }
                      }}
                      className={`p-3 cursor-pointer rounded-[14px] transition-colors ${notif.isRead ? 'opacity-65 hover:bg-[#F5F5F7]' : 'bg-accent-tint/65 hover:bg-accent-tint'
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-[#1D1D1F] leading-snug">{notif.title}</p>
                        {!notif.isRead && <span className="w-2 h-2 rounded-full bg-accent shrink-0 mt-1" />}
                      </div>
                      <p className="text-[11px] text-[#6E6E73] mt-0.5 leading-normal">{notif.message}</p>
                      <span className="text-[10px] text-[#86868B] mt-1 block">
                        {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full hover:bg-[#EFEFF4] transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-[#1D1D1F] flex items-center justify-center text-xs font-semibold text-white">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <span className="hidden lg:block text-[13px] font-medium text-[#1D1D1F]">
              {user?.name || 'Student'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#86868B]" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white shadow-[0_0_0_0.5px_rgba(15,23,42,0.08),0_16px_40px_rgba(15,23,42,0.12)] rounded-[20px] p-2 z-50">
              <div className="px-3 py-2 border-b border-black/[0.06] mb-1">
                <p className="text-[13px] font-semibold text-[#1D1D1F] truncate">{user?.name}</p>
                <p className="text-[11px] text-[#86868B] truncate">{user?.email}</p>
              </div>

              <div className="space-y-0.5">
                <Link
                  to="/profile"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-[#1D1D1F] hover:bg-[#F5F5F7] rounded-[12px] transition-colors"
                >
                  <Settings className="w-4 h-4 text-[#6E6E73]" />
                  <span>Settings</span>
                </Link>

                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setShowProfileMenu(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-accent font-medium hover:bg-accent-tint rounded-[12px] transition-colors"
                  >
                    <Shield className="w-4 h-4 text-accent" />
                    <span>Admin Approval</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    logout();
                    navigate('/login');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] text-[#FF3B30] hover:bg-[#FEECEB] rounded-[12px] transition-colors text-left"
                >
                  <LogOut className="w-4 h-4 text-[#FF3B30]" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
