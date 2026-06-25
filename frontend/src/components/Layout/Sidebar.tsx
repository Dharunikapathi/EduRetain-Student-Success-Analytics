import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, AlertTriangle, Zap, BarChart3,
  FileText, Upload, Cpu, UsersRound, LogOut, ChevronLeft, ChevronRight,
  GraduationCap, Calendar, MessageSquare, Award, Sparkles, User, Settings,
  Clock, Shield, TrendingUp
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import clsx from 'clsx';

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  mobileOpen?: boolean;
  setMobileOpen?: (v: boolean) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getNavItems = () => {
    const role = user?.role;
    if (role === 'admin') {
      return [
        { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { to: '/students', icon: Users, label: 'Students' },
        { to: '/alerts', icon: AlertTriangle, label: 'Risk Alerts' },
        { to: '/interventions', icon: Zap, label: 'Interventions' },
        { to: '/reports', icon: FileText, label: 'Reports' },
        { to: '/upload', icon: Upload, label: 'Dataset Management' },
        { to: '/users', icon: Shield, label: 'User Management' },
        { to: '/settings', icon: Settings, label: 'Settings' },
      ];
    } else if (role === 'tutor' || role === 'advisor') {
      return [
        { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { to: '/students', icon: Users, label: 'My Students' },
        { to: '/alerts', icon: AlertTriangle, label: 'Risk Alerts' },
        { to: '/meetings', icon: Calendar, label: 'Meetings' },
        { to: '/interventions', icon: Zap, label: 'Interventions' },
        { to: '/reports', icon: FileText, label: 'Reports' },
      ];
    } else if (role === 'student') {
      return [
        { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { to: '/progress', icon: TrendingUp, label: 'Academic Progress' },
        { to: '/attendance', icon: Clock, label: 'Attendance' },
        { to: '/assessments', icon: Award, label: 'Assessments' },
        { to: '/recommendations', icon: Sparkles, label: 'AI Recommendations' },
        { to: '/messages', icon: MessageSquare, label: 'Messages' },
        { to: '/profile', icon: User, label: 'Profile' },
      ];
    }
    return [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    ];
  };

  const navItems = getNavItems();

  return (
    <aside
      className={clsx(
        'h-screen flex flex-col transition-all duration-300 ease-in-out border-r border-slate-200 shadow-sm bg-white',
        collapsed ? 'md:w-20' : 'md:w-64',
        'fixed md:sticky top-0 bottom-0 left-0 z-40',
        mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full md:translate-x-0'
      )}
    >
      {/* Logo */}
      <div className={clsx('flex items-center gap-3 px-5 py-6 border-b border-slate-100', collapsed && 'justify-center px-2')}>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #4f46e5, #6366f1)' }}>
          <GraduationCap size={18} className="text-white" />
        </div>
        {!collapsed && (
          <div>
            <div className="text-base font-extrabold text-slate-800 tracking-tight leading-tight">EduRetain</div>
            <div className="text-[9px] text-indigo-600 font-bold tracking-wider uppercase leading-tight mt-0.5">University Analytics</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-150 cursor-pointer text-decoration-none group relative',
                isActive
                  ? 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent',
                collapsed && 'justify-center px-2'
              )
            }
            title={collapsed ? label : undefined}
          >
            {({ isActive }) => (
              <>
                <Icon size={18} className={clsx('flex-shrink-0 transition-transform duration-150', isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600')} />
                {!collapsed && <span>{label}</span>}
                {isActive && !collapsed && (
                  <span className="absolute right-3 w-1.5 h-1.5 rounded-full bg-indigo-600" />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User Info */}
      <div className="p-3 border-t border-slate-100 space-y-1 bg-slate-50/50">
        {!collapsed && user && (
          <div className="px-4 py-2.5 mb-2 rounded-lg bg-white border border-slate-200/60 shadow-xs">
            <div className="text-xs font-bold text-slate-700 truncate">{user.name || 'Staff User'}</div>
            <div className="text-[9px] text-indigo-600 font-bold uppercase tracking-wider mt-0.5">{user.role || 'Advisor'}</div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={clsx(
            'flex items-center gap-3 px-4 py-2.5 w-full rounded-lg text-sm font-semibold transition-all duration-150',
            'text-slate-600 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-100',
            collapsed && 'justify-center px-2'
          )}
          title={collapsed ? 'Logout' : undefined}
        >
          <LogOut size={17} className="flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>

      {/* Collapse Toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full items-center justify-center
          bg-white border border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors z-30 shadow-sm cursor-pointer"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
    </aside>
  );
};

export default Sidebar;
