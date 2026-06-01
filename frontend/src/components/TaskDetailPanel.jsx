import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Loader2, Calendar, User, Tag, Paperclip, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';

const PRIORITY_META = {
  critical: { color: 'var(--danger)',  label: '🚨 Critical' },
  high:     { color: 'var(--pink)',    label: '🔴 High'     },
  medium:   { color: 'var(--warning)', label: '🟡 Medium'   },
  low:      { color: 'var(--success)', label: '🟢 Low'      },
};

const STATUS_META = {
  'todo':        { icon: <Clock size={13}/>,        label: 'To Do',        cls: 'badge-neutral'  },
  'in-progress': { icon: <AlertTriangle size={13}/>, label: 'In Progress',  cls: 'badge-warning'  },
  'review':      { icon: <Paperclip size={13}/>,    label: 'In Review',    cls: 'badge-info'     },
  'done':        { icon: <CheckCircle2 size={13}/>, label: 'Done',         cls: 'badge-success'  },
};

const avatarMap = { '1': 'AM', '2': 'SC', '3': 'JW', '4': 'ED', '5': 'MK' };
const colorMap  = { '1': '#6C5CE7', '2': '#00B894', '3': '#E17055', '4': '#0984E3', '5': '#E84393' };

const TaskDetailPanel = ({ task, onClose, onUpdated }) => {
  const { showToast } = useToast();
  const [comments,       setComments]       = useState([]);
  const [commentText,    setCommentText]    = useState('');
  const [loadingComments,setLoadingComments]= useState(true);
  const [sendingComment, setSendingComment] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    if (!task) return;
    setLoadingComments(true);
    api.getTask(task.id)
      .then(fullTask => setComments(fullTask.comments || []))
      .catch(() => setComments([]))
      .finally(() => setLoadingComments(false));
  }, [task]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSendingComment(true);
    try {
      await api.addComment(task.id, commentText.trim());
      const updated = await api.getTask(task.id);
      setComments(updated.comments || []);
      setCommentText('');
      showToast('Comment added!', 'success');
    } catch (err) {
      showToast('Failed to add comment.', 'error');
    } finally {
      setSendingComment(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    setUpdatingStatus(true);
    try {
      await api.updateTask(task.id, { status: newStatus });
      showToast('Status updated!', 'success');
      onUpdated?.();
    } catch (err) {
      showToast('Failed to update status.', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const isOverdue = task?.dueDate && new Date(task.dueDate) < new Date() && task?.status !== 'done';
  const pm = PRIORITY_META[task?.priority] || PRIORITY_META.medium;
  const sm = STATUS_META[task?.status] || STATUS_META.todo;

  return (
    <AnimatePresence>
      {task && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 200, backdropFilter: 'blur(2px)' }}
          />

          {/* Slide-in Panel */}
          <motion.div
            key="panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            style={{
              position: 'fixed', top: 0, right: 0, bottom: 0, width: 420,
              background: 'var(--bg-card)', borderLeft: '1px solid var(--border-primary)',
              zIndex: 201, display: 'flex', flexDirection: 'column',
              boxShadow: '-8px 0 32px rgba(0,0,0,0.3)'
            }}
          >
            {/* Header */}
            <div style={{ padding: 'var(--space-xl)', borderBottom: '1px solid var(--border-primary)', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 'var(--font-lg)', marginBottom: 8, lineHeight: 1.3 }}>
                  {task.title}
                </div>
                <div className="flex gap-sm flex-wrap">
                  <span className={`badge ${sm.cls} flex items-center gap-xs`}>{sm.icon} {sm.label}</span>
                  <span className="badge" style={{ background: `${pm.color}20`, color: pm.color, border: `1px solid ${pm.color}40` }}>
                    {pm.label}
                  </span>
                  {isOverdue && <span className="badge badge-danger">⚠️ Overdue</span>}
                </div>
              </div>
              <button
                className="btn-icon-sm"
                onClick={onClose}
                style={{ flexShrink: 0, width: 32, height: 32 }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--space-xl)' }}>

              {/* Description */}
              {task.description && (
                <div style={{ marginBottom: 'var(--space-xl)' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                    Description
                  </div>
                  <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                    {task.description}
                  </p>
                </div>
              )}

              {/* Meta row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)', marginBottom: 'var(--space-xl)' }}>
                <div style={{ background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Assignee</div>
                  <div className="flex items-center gap-sm">
                    <div style={{ width: 24, height: 24, borderRadius: '50%', background: colorMap[task.assignee] || '#6C5CE7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, color: '#fff', fontWeight: 700 }}>
                      {avatarMap[task.assignee] || '?'}
                    </div>
                    <span style={{ fontSize: 'var(--font-sm)', fontWeight: 600 }}>{avatarMap[task.assignee] || 'Unassigned'}</span>
                  </div>
                </div>
                <div style={{ background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Due Date</div>
                  <div className="flex items-center gap-sm">
                    <Calendar size={13} style={{ color: isOverdue ? 'var(--danger)' : 'var(--text-secondary)' }} />
                    <span style={{ fontSize: 'var(--font-sm)', fontWeight: 600, color: isOverdue ? 'var(--danger)' : 'var(--text-primary)' }}>
                      {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'Not set'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Tags */}
              {task.tags?.length > 0 && (
                <div style={{ marginBottom: 'var(--space-xl)' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                    Tags
                  </div>
                  <div className="flex gap-xs flex-wrap">
                    {task.tags.map(tag => (
                      <span key={tag} className="kanban-card-tag" style={{ fontSize: 12 }}>#{tag}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Status Change */}
              <div style={{ marginBottom: 'var(--space-xl)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                  Move to
                </div>
                <div className="flex gap-sm flex-wrap">
                  {Object.entries(STATUS_META).filter(([k]) => k !== task.status).map(([k, v]) => (
                    <button
                      key={k}
                      className="btn btn-secondary btn-xs"
                      onClick={() => handleStatusChange(k)}
                      disabled={updatingStatus}
                      style={{ fontSize: 11 }}
                    >
                      {v.icon} {v.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Comments */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>
                  Comments ({comments.length})
                </div>

                {loadingComments ? (
                  <div className="flex justify-center p-xl">
                    <Loader2 size={20} className="animate-spin text-tertiary" />
                  </div>
                ) : comments.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 'var(--space-xl)', color: 'var(--text-tertiary)', fontSize: 'var(--font-xs)', background: 'var(--bg-glass)', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border-primary)' }}>
                    💬 No comments yet. Be the first!
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
                    {comments.map((c, i) => (
                      <div key={i} style={{ background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)' }}>
                        <div className="flex items-center gap-sm" style={{ marginBottom: 6 }}>
                          <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, color: '#fff', fontWeight: 700 }}>
                            {(c.author?.name || c.user || 'U')[0].toUpperCase()}
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 600 }}>{c.author?.name || c.user || 'User'}</span>
                          <span style={{ fontSize: 10, color: 'var(--text-tertiary)', marginLeft: 'auto' }}>
                            {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : ''}
                          </span>
                        </div>
                        <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                          {c.text || c.content || c}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Comment Input */}
            <form
              onSubmit={handleAddComment}
              style={{ padding: 'var(--space-lg)', borderTop: '1px solid var(--border-primary)', display: 'flex', gap: 'var(--space-sm)', background: 'var(--bg-secondary)' }}
            >
              <input
                type="text"
                className="form-input"
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                style={{ flex: 1, fontSize: 'var(--font-sm)' }}
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={sendingComment || !commentText.trim()}
                style={{ flexShrink: 0 }}
              >
                {sendingComment ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              </button>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default TaskDetailPanel;
