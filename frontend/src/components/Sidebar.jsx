import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FolderKanban, CheckSquare, BarChart3,
  Users, Calendar, Settings, LogOut, CreditCard, Timer, User, Crown
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTasks, useProjects } from '../hooks/useQueries';
import { useNotifications } from '../hooks/useNotifications';

const Sidebar = () => {
  const { user, loading, logout, subscription } = useAuth();

  const { data: tasks }      = useTasks();
  const { data: projects }   = useProjects();
  const { onlineUsers, isConnected } = useNotifications();

  const activeTasksCount    = Array.isArray(tasks) ? tasks.filter(t => t.status !== 'done').length : 0;
  const projectCount        = Array.isArray(projects) ? projects.length : 0;

  // Plan-based project limits
  const planLimits = {
    'Free': 3,
    'Starter': 10,
    'Basic': 25,
    'Pro': 100,
    'Team': 500,
    'Business': 2000,
    'Enterprise': 10000,
    'Ultimate': Infinity
  };

  const limit = planLimits[subscription?.plan] || 3;
  const usagePercent = limit === Infinity ? 0 : Math.min(100, (projectCount / limit) * 100);
  const isLimited = limit !== Infinity;

  const handleLogout = () => {
    if (window.confirm('Sign out?')) logout();
  };

  const navItems = [
    { name: 'Dashboard',  icon: <LayoutDashboard size={20}/>, path: '/dashboard' },
    { name: 'Projects',   icon: <FolderKanban size={20}/>,    path: '/projects' },
    { name: 'Task Board', icon: <CheckSquare size={20}/>,     path: '/tasks',    badge: activeTasksCount > 0 ? activeTasksCount : null },
    { name: 'Analytics',  icon: <BarChart3 size={20}/>,       path: '/analytics' },
  ];

  const workspaceItems = [
    { name: 'Team',        icon: <Users size={20}/>,        path: '/team' },

    { name: 'Calendar',    icon: <Calendar size={20}/>,      path: '/calendar' },
    { name: 'Focus Timer', icon: <Timer size={20}/>,         path: '/focus' },
    { name: 'Billing',     icon: <CreditCard size={20}/>,    path: '/billing' },
    { name: 'Settings',    icon: <Settings size={20}/>,      path: '/settings' },
  ];

  const isUserValid = user && typeof user === 'object';

  // Show up to 4 online users that aren't "self"
  const onlineList = isUserValid
    ? (onlineUsers || []).filter(u => u !== user?.id).slice(0, 4)
    : [];

  return (
    <div className="sidebar">
      {/* ── Brand ───────────────────────────────── */}
      <div className="sidebar-header">
        <div className="sidebar-logo">⚡</div>
        <span className="sidebar-brand">TaskFlow Pro</span>
      </div>

      {/* ── Nav Items (always visible) ───────────── */}
      <nav className="sidebar-nav">
        <div className="sidebar-section">
          <div className="sidebar-section-title">Main</div>
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
            >
              <span className="sidebar-item-icon">{item.icon}</span>
              <span>{item.name}</span>
              {item.badge && <span className="sidebar-item-badge">{item.badge}</span>}
            </NavLink>
          ))}
        </div>

        <div className="sidebar-section">
          <div className="sidebar-section-title">Workspace</div>
          {workspaceItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
            >
              <span className="sidebar-item-icon">{item.icon}</span>
              <span>{item.name}</span>
              {item.badge && <span className="sidebar-item-badge">{item.badge}</span>}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* ── Online Presence ──────────────────────── */}
      <div className="sidebar-presence">
        <div className="sidebar-presence-header">
          <span
            className={`status-dot ${isConnected ? 'online' : 'offline'}`}
            style={{ width: 7, height: 7 }}
          />
          <span className="sidebar-presence-label">
            {isConnected ? `${onlineUsers?.length || 0} online` : 'Reconnecting…'}
          </span>
        </div>
        {onlineList.length > 0 && (
          <div className="sidebar-presence-avatars">
            {onlineList.map((uid, i) => (
              <div
                key={uid}
                className="sidebar-presence-avatar"
                style={{
                  background: `hsl(${(parseInt(uid, 36) * 47) % 360}, 70%, 55%)`,
                  zIndex: onlineList.length - i,
                }}
                title={`User ${uid}`}
              >
                {String(uid).charAt(0).toUpperCase()}
              </div>
            ))}
            {(onlineUsers?.length || 0) > 4 && (
              <div className="sidebar-presence-avatar sidebar-presence-overflow">
                +{(onlineUsers?.length || 0) - 4}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Subscription Status ─────────────── */}
      <div className="sidebar-section" style={{ marginTop: 'auto', paddingTop: 'var(--space-md)', borderTop: '1px solid var(--border-primary)' }}>
        {subscription?.plan && (
          <div className="sidebar-item" style={{ cursor: 'default', background: 'transparent' }}>
             <span className="sidebar-item-icon" style={{ color: subscription.plan === 'Free' ? 'var(--text-tertiary)' : 'var(--accent-primary)' }}>
               {subscription.plan === 'Free' ? <CreditCard size={18} /> : <Crown size={18} />}
             </span>
             <div style={{ display: 'flex', flexDirection: 'column' }}>
               <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Plan</span>
               <span style={{ fontSize: '12px', fontWeight: 600 }}>{subscription.plan} Tier</span>
             </div>
          </div>
        )}
        
        {/* Simple project limit indicator for limited plans */}
        {isLimited && (
          <div style={{ padding: '0 var(--space-lg)', marginTop: 'var(--space-xs)' }}>
            <div className="progress-bar" style={{ height: 4 }}>
              <div className="progress-bar-fill" style={{ width: `${usagePercent}%`, height: 4 }}></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', marginTop: '4px', color: 'var(--text-tertiary)' }}>
              <span>Project Usage</span>
              <span>{projectCount}/{limit}</span>
            </div>
          </div>
        )}
      </div>

      {/* ── User Footer ──────────────────────────── */}
      <div className="sidebar-footer">
        {loading && !isUserValid ? (
          /* skeleton while auth loads */
          <div className="sidebar-user" style={{ cursor: 'default' }}>
            <div className="sidebar-avatar skeleton" style={{ opacity: 0.4 }}>?</div>
            <div className="sidebar-user-info">
              <div className="skeleton-text" style={{ width: '80%', height: 12, borderRadius: 4 }} />
              <div className="skeleton-text" style={{ width: '50%', height: 10, marginTop: 6, borderRadius: 4 }} />
            </div>
          </div>
        ) : isUserValid ? (
          <div className="sidebar-user" onClick={handleLogout} style={{ cursor: 'pointer' }} title="Click to sign out">
            <div className="sidebar-avatar">
              {user.avatar || user.name?.charAt(0)?.toUpperCase() || <User size={14} />}
            </div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user.name || 'User'}</div>
              <div className="sidebar-user-role">{user.role || 'Member'}</div>
            </div>
            <LogOut size={16} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default Sidebar;
