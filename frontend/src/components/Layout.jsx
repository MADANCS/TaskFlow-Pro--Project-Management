import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import CommandPalette from './CommandPalette';
import ProjectTicker from './ProjectTicker';
import ActivityPanel from './ActivityPanel';
import { useActivityFeed } from '../hooks/useActivityFeed';
import KeyboardShortcuts from './KeyboardShortcuts';

const Layout = () => {
  const [cmdOpen, setCmdOpen]          = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const location = useLocation();

  const { items, hasNew, clearNew, clearAll } = useActivityFeed();

  // Global Cmd/Ctrl+K listener
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCmdOpen(o => !o);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const showTicker = ['/', '/dashboard', '/projects'].some(p =>
    location.pathname === p || location.pathname.startsWith('/projects')
  );

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-area">
        <Header
          onOpenActivity={() => setActivityOpen(true)}
          activityHasNew={hasNew}
        />
        {showTicker && <ProjectTicker />}
        <main className="page-content">
          <Outlet />
        </main>
      </div>

      {/* Global Command Palette */}
      <CommandPalette isOpen={cmdOpen} onClose={() => setCmdOpen(false)} />

      {/* Global Activity Panel */}
      <ActivityPanel
        isOpen={activityOpen}
        onClose={() => setActivityOpen(false)}
        items={items}
        hasNew={hasNew}
        clearNew={clearNew}
        clearAll={clearAll}
      />

      {/* Global Keyboard Shortcuts */}
      <KeyboardShortcuts />
    </div>
  );
};

export default Layout;
