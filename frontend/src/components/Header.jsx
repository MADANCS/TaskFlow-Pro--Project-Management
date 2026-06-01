import React, { useState } from 'react';
import { Search, Bell, HelpCircle, User, Sun, Moon, Activity, Command } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../hooks/useNotifications';
import { useTheme } from '../context/ThemeContext';
import NotificationPanel from './NotificationPanel';

const Header = ({ onOpenActivity, activityHasNew }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllRead,
    clearAll
  } = useNotifications();

  const getPageTitle = () => {
    const path = location.pathname.substring(1);
    if (!path) return 'Dashboard';
    if (path.startsWith('projects/')) return 'Project Details';
    if (path.startsWith('tasks/')) return 'Task Details';
    if (path === 'focus') return 'Focus Timer';
    return path.charAt(0).toUpperCase() + path.slice(1);
  };

  const handleSearch = (e) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      navigate(`/messages?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
    }
  };

  return (
    <div className="header">
      <div className="header-left">
        <h1 className="header-title">{getPageTitle()}</h1>
      </div>
      <div className="header-right">
        {/* Search — shows ⌘K hint */}
        <div className="header-search">
          <span className="header-search-icon">
            <Search size={18} />
          </span>
          <input
            type="text"
            placeholder="Search or ⌘K..."
            id="globalSearch"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearch}
          />
        </div>

        {/* Activity Feed Button */}
        <div style={{ position: 'relative' }}>
          <button
            className="header-icon-btn"
            title="Live Activity Feed"
            onClick={onOpenActivity}
          >
            <Activity size={18} />
            {activityHasNew && (
              <span className="notification-badge animate-pulse" style={{ background: 'var(--success)' }}>
                •
              </span>
            )}
          </button>
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            className="header-icon-btn"
            title="Notifications"
            onClick={() => setIsNotifOpen(!isNotifOpen)}
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="notification-badge animate-pulse" id="notifBadge">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <NotificationPanel
            isOpen={isNotifOpen}
            notifications={notifications}
            onClose={() => setIsNotifOpen(false)}
            markAsRead={markAsRead}
            markAllRead={markAllRead}
            clearAll={clearAll}
          />
        </div>

        {/* Theme Toggle */}
        <button
          className="header-icon-btn"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          onClick={toggleTheme}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <button className="header-icon-btn" title="Help">
          <HelpCircle size={18} />
        </button>

        <div style={{ position: 'relative' }}>
          <div
            className="sidebar-avatar"
            style={{ width: '34px', height: '34px', fontSize: 'var(--font-xs)', cursor: 'pointer' }}
            id="headerAvatar"
          >
            {user?.avatar || (user?.name ? user.name.charAt(0) : <User size={14} />)}
          </div>
          {/* Online dot */}
          <span style={{
            position: 'absolute', bottom: 0, right: 0,
            width: 10, height: 10, borderRadius: '50%',
            background: 'var(--success)', border: '2px solid var(--bg-primary)'
          }}></span>
        </div>
      </div>
    </div>
  );
};

export default Header;
