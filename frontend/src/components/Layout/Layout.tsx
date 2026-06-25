import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

const routeMeta: Record<string, { title: string; subtitle?: string }> = {
  '/dashboard':     { title: 'Dashboard', subtitle: 'Overview of student success metrics' },
  '/students':      { title: 'Students', subtitle: 'Browse and manage student profiles' },
  '/alerts':        { title: 'Alerts', subtitle: 'Active risk alerts requiring attention' },
  '/interventions': { title: 'Interventions', subtitle: 'Track intervention history and outcomes' },
  '/analytics':     { title: 'Analytics', subtitle: 'Engagement trends and cohort analysis' },
  '/peer-groups':   { title: 'Peer Groups', subtitle: 'AI-generated peer groupings for comparison' },
  '/reports':       { title: 'Reports', subtitle: 'Exportable analytics reports' },
  '/upload':        { title: 'Data Upload', subtitle: 'Import student and activity data' },
  '/training':      { title: 'Model Training', subtitle: 'Machine learning pipeline management' },
};

const Layout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  // Close mobile sidebar on route change
  React.useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const basePath = '/' + location.pathname.split('/')[1];
  const meta = routeMeta[basePath] ?? { title: 'EduRetain' };

  return (
    <div className="flex h-screen overflow-hidden relative" style={{ background: 'var(--navy-950)' }}>
      {/* Mobile sidebar overlay backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 md:hidden backdrop-blur-xs transition-opacity duration-300"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar
          title={meta.title}
          subtitle={meta.subtitle}
          onMenuClick={() => setMobileOpen(!mobileOpen)}
        />
        <main className="flex-1 overflow-y-auto p-6 animate-fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
