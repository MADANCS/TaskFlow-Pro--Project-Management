import React from 'react';
import { Mail, CheckCircle, Info, Star, MessageSquare, Folder, Bell, Trash2, CheckCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const timeAgo = (dateStr) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`;
  return `${d}d ago`;
};

const typeConfig = {
  new_message: { icon: <Mail size={15} />, color: '#0984E3', bg: 'rgba(9,132,227,0.12)' },
  task_completed: { icon: <CheckCircle size={15} />, color: '#00B894', bg: 'rgba(0,184,148,0.12)' },
  task_assigned: { icon: <CheckCircle size={15} />, color: '#6C5CE7', bg: 'rgba(108,92,231,0.12)' },
  task_comment: { icon: <MessageSquare size={15} />, color: '#FDCB6E', bg: 'rgba(253,203,110,0.12)' },
  project_created: { icon: <Star size={15} />, color: '#E17055', bg: 'rgba(225,112,85,0.12)' },
  project_update: { icon: <Folder size={15} />, color: '#E84393', bg: 'rgba(232,67,147,0.12)' },
  default: { icon: <Info size={15} />, color: 'var(--text-tertiary)', bg: 'var(--bg-glass)' },
};

const NotificationPanel = ({ isOpen, notifications = [], onClose, markAsRead, markAllRead, clearAll }) => {
  if (!isOpen) return null;

  const unread = notifications.filter(n => !n.read).length;

  return (
    <>
      <div className="notification-overlay open" onClick={onClose} />
      <motion.div
        className="notification-panel open"
        initial={{ opacity: 0, y: -8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.97 }}
        transition={{ duration: 0.18 }}
      >
        {/* Header */}
        <div style={{ padding: 'var(--space-lg) var(--space-xl)', borderBottom: '1px solid var(--border-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
            <Bell size={16} />
            <span style={{ fontWeight: 700, fontSize: 'var(--font-base)' }}>Notifications</span>
            {unread > 0 && <span style={{ background: 'var(--accent-primary)', color: '#fff', borderRadius: 999, padding: '1px 7px', fontSize: 11, fontWeight: 700 }}>{unread}</span>}
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-xs)' }}>
            {unread > 0 && (
              <button onClick={markAllRead} title="Mark all read"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-primary)', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 'var(--radius-sm)' }}>
                <CheckCheck size={14} /> All read
              </button>
            )}
            {notifications.length > 0 && clearAll && (
              <button onClick={clearAll} title="Clear all"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: '4px 6px', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center' }}>
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </div>

        {/* List */}
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          {notifications.length === 0 ? (
            <div style={{ padding: 'var(--space-3xl)', textAlign: 'center', color: 'var(--text-tertiary)' }}>
              <Bell size={36} style={{ marginBottom: 12, opacity: 0.3 }} />
              <div style={{ fontWeight: 600, marginBottom: 4 }}>All caught up!</div>
              <div style={{ fontSize: 'var(--font-xs)' }}>No notifications to show</div>
            </div>
          ) : (
            <AnimatePresence>
              {notifications.map((n) => {
                const cfg = typeConfig[n.type] || typeConfig.default;
                return (
                  <motion.div key={n.id}
                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}
                    onClick={() => !n.read && markAsRead(n.id)}
                    style={{
                      display: 'flex', gap: 'var(--space-md)', padding: 'var(--space-md) var(--space-xl)', cursor: n.read ? 'default' : 'pointer',
                      borderBottom: '1px solid var(--border-primary)', background: !n.read ? 'rgba(108,92,231,0.04)' : 'transparent',
                      transition: 'background 0.15s'
                    }}
                    onMouseOver={e => e.currentTarget.style.background = 'var(--bg-glass)'}
                    onMouseOut={e => e.currentTarget.style.background = !n.read ? 'rgba(108,92,231,0.04)' : 'transparent'}>

                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: cfg.bg, color: cfg.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {cfg.icon}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: n.read ? 400 : 700, fontSize: 'var(--font-sm)', marginBottom: 2 }}>{n.title}</div>
                      <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-secondary)', lineHeight: 1.4, marginBottom: 4 }}>{n.message}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{timeAgo(n.createdAt)}</div>
                    </div>
                    {!n.read && <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent-primary)', flexShrink: 0, marginTop: 6 }} />}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
      </motion.div>
    </>
  );
};

export default NotificationPanel;
