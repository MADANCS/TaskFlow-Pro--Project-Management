// ═══════════════════════════════════════════════════════
// ActivityPanel — Real-time slide-in activity feed panel
// ═══════════════════════════════════════════════════════
import React, { useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Activity, Trash2 } from 'lucide-react';

function timeAgo(date) {
  const secs = Math.floor((Date.now() - new Date(date)) / 1000);
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

const ActivityPanel = ({ isOpen, onClose, items, hasNew, clearNew, clearAll }) => {
  const handleOpen = useCallback(() => {
    if (hasNew) clearNew();
  }, [hasNew, clearNew]);

  // Clear "new" badge when opened
  React.useEffect(() => {
    if (isOpen && hasNew) clearNew();
  }, [isOpen, hasNew, clearNew]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="activity-overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="activity-panel"
            initial={{ x: 400, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 400, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            <div className="activity-panel-header">
              <div className="flex items-center gap-md">
                <Activity size={18} style={{ color: 'var(--accent-primary)' }} />
                <span style={{ fontWeight: 700, fontSize: 'var(--font-base)' }}>Live Activity</span>
                {items.length > 0 && (
                  <span className="badge badge-info">{items.length}</span>
                )}
              </div>
              <div className="flex items-center gap-sm">
                {items.length > 0 && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={clearAll}
                    title="Clear all"
                    style={{ padding: '4px 8px' }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
                <button className="btn btn-ghost btn-sm" onClick={onClose} style={{ padding: '4px 8px' }}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="activity-panel-body">
              {items.length === 0 ? (
                <div className="activity-panel-empty">
                  <Activity size={40} style={{ opacity: 0.2, marginBottom: 12 }} />
                  <div style={{ color: 'var(--text-tertiary)', fontSize: 'var(--font-sm)' }}>
                    No activity yet
                  </div>
                  <div style={{ color: 'var(--text-tertiary)', fontSize: 'var(--font-xs)', marginTop: 4 }}>
                    Events will appear here in real-time
                  </div>
                </div>
              ) : (
                <div className="activity-feed-list">
                  <AnimatePresence initial={false}>
                    {items.map((item, i) => (
                      <motion.div
                        key={item.id}
                        className="activity-feed-item"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ delay: i === 0 ? 0 : 0 }}
                      >
                        <div className="activity-feed-icon">{item.icon}</div>
                        <div className="activity-feed-content">
                          <div className="activity-feed-text">
                            <strong>{item.actor}</strong>{' '}
                            <span style={{ color: 'var(--text-secondary)' }}>{item.verb}</span>
                            {item.target && (
                              <em style={{ color: 'var(--accent-secondary)', fontStyle: 'normal' }}>
                                {' '}"{item.target.length > 40 ? item.target.slice(0, 40) + '…' : item.target}"
                              </em>
                            )}
                          </div>
                          <div className="activity-feed-time">{timeAgo(item.timestamp)}</div>
                        </div>
                        <div
                          className="activity-feed-pulse"
                          style={{ opacity: i === 0 ? 1 : 0 }}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>

            <div className="activity-panel-footer">
              <div className="flex items-center gap-xs">
                <span className="status-dot online" />
                <span style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>
                  Live — powered by WebSocket
                </span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ActivityPanel;
