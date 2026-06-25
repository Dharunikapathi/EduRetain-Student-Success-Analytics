import React, { useState, useEffect } from 'react';
import { Bell, Search, HelpCircle, ChevronDown, User, LogOut, Settings, Menu, Check, Inbox } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import toast from 'react-hot-toast';

interface TopbarProps {
  title: string;
  subtitle?: string;
  onMenuClick?: () => void;
}

const Topbar: React.FC<TopbarProps> = ({ title, subtitle, onMenuClick }) => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  const fetchNotifications = async () => {
    try {
      const data = await apiService.getNotifications();
      setNotifications(data);
    } catch {}
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 12000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const markAllRead = async () => {
    try {
      await apiService.markAllNotificationsRead();
      fetchNotifications();
      toast.success("All notifications marked as read");
    } catch {
      toast.error("Failed to mark notifications");
    }
  };

  const handleMarkRead = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    try {
      await apiService.markNotificationRead(id);
      fetchNotifications();
    } catch {
      toast.error("Failed to update notification");
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const getPortalLabel = () => {
    const role = user?.role;
    if (role === 'admin') return { label: 'Admin Portal', color: 'bg-indigo-50 text-indigo-700 border-indigo-200/60' };
    if (role === 'tutor' || role === 'advisor') return { label: 'Tutor Portal', color: 'bg-emerald-50 text-emerald-700 border-emerald-200/60' };
    if (role === 'student') return { label: 'Student Portal', color: 'bg-sky-50 text-sky-700 border-sky-200/60' };
    return { label: 'University Portal', color: 'bg-slate-50 text-slate-700 border-slate-200/60' };
  };

  const portal = getPortalLabel();

  return (
    <header className="flex items-center justify-between px-6 py-4.5 border-b border-slate-200 flex-shrink-0 relative z-10 bg-white shadow-xs">
      {/* Title & Portal Badge */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          type="button"
          className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-800 md:hidden hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <Menu size={16} />
        </button>
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg md:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">{title}</h1>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${portal.color} hidden sm:inline-block`}>
              {portal.label}
            </span>
          </div>
          {subtitle && <p className="text-xs text-slate-500 font-semibold mt-0.5 hidden sm:block">{subtitle}</p>}
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-3.5">
        {/* Notifications Icon & Panel */}
        <div className="relative">
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="relative w-9 h-9 rounded-lg flex items-center justify-center border border-slate-200
              bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-all duration-150 cursor-pointer"
          >
            <Bell size={17} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-red-500 text-[9px] font-extrabold text-white flex items-center justify-center select-none shadow-sm animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>
          
          {notificationsOpen && (
            <div className="absolute right-0 mt-2.5 w-80 rounded-xl bg-white border border-slate-200 shadow-xl p-4 animate-fade-in z-50">
              <div className="flex justify-between items-center mb-3 border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">System Alerts</span>
                {unreadCount > 0 && (
                  <button onClick={markAllRead} className="text-[10px] text-indigo-600 font-bold hover:underline cursor-pointer">
                    Mark all read
                  </button>
                )}
              </div>
              
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {notifications.length === 0 ? (
                  <div className="text-center py-6 text-slate-400">
                    <Inbox size={22} className="mx-auto mb-1.5 opacity-60" />
                    <p className="text-[11px] font-medium">No recent notifications</p>
                  </div>
                ) : (
                  notifications.map(n => (
                    <div
                      key={n.id}
                      className={`p-2.5 rounded-lg border text-left transition-colors relative group/item ${
                        n.is_read 
                          ? 'bg-slate-50/50 border-slate-100 text-slate-500' 
                          : 'bg-indigo-50/30 border-indigo-100/50 text-slate-700'
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <span className={`text-[10px] font-extrabold uppercase ${
                          n.is_read ? 'text-slate-400' : 'text-indigo-600'
                        }`}>{n.title}</span>
                        {!n.is_read && (
                          <button
                            onClick={(e) => handleMarkRead(e, n.id)}
                            className="text-slate-400 hover:text-indigo-600 p-0.5 rounded cursor-pointer"
                            title="Mark as read"
                          >
                            <Check size={11} />
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] font-medium leading-relaxed mt-1">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200
              bg-white hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="w-6.5 h-6.5 rounded-md flex items-center justify-center text-xs font-bold text-white bg-indigo-600"
              style={{ background: 'linear-gradient(135deg, #4f46e5, #6366f1)' }}>
              {user?.name?.[0]?.toUpperCase() ?? 'U'}
            </div>
            <span className="text-xs font-bold text-slate-700 hidden md:block">{user?.name || 'User'}</span>
            <ChevronDown size={12} className="text-slate-500 hidden md:block" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2.5 w-48 rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden py-1 animate-fade-in z-50">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50">
                <p className="text-xs font-bold text-slate-800 truncate">{user?.name}</p>
                <p className="text-[9px] text-slate-500 font-bold uppercase mt-0.5">{user?.email}</p>
              </div>
              <button
                onClick={() => { setDropdownOpen(false); navigate('/dashboard'); }}
                className="w-full text-left px-4 py-2 text-xs text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors flex items-center gap-2 cursor-pointer"
              >
                <User size={13} /> Dashboard
              </button>
              <button
                onClick={handleLogout}
                className="w-full text-left px-4 py-2 text-xs text-red-500 hover:bg-red-50 transition-colors flex items-center gap-2 border-t border-slate-100 cursor-pointer"
              >
                <LogOut size={13} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Topbar;
