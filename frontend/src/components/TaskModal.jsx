import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, Sparkles, Tag, Crown } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const EMPTY_FORM = {
  title: '', description: '', status: 'todo',
  priority: 'medium', assignee: '1', dueDate: '',
  projectId: '', tags: []
};

const MEMBERS = [
  { id: '1', name: 'Alex Morgan' },
  { id: '2', name: 'Sarah Chen' },
  { id: '3', name: 'James Wilson' },
  { id: '4', name: 'Emily Davis' },
  { id: '5', name: 'Michael Kim' },
];

const TaskModal = ({ isOpen, onClose, task = null, onSuccess, initialData = {}, getSharedText, setTyping }) => {
  const { showToast } = useToast();
  const { subscription } = useAuth();
  const navigate = useNavigate();
  const [formData,        setFormData]        = useState(EMPTY_FORM);
  const [tagInput,        setTagInput]        = useState('');
  const [isMagicLoading,  setIsMagicLoading]  = useState(false);
  const [isSubmitting,    setIsSubmitting]    = useState(false);
  const [projects,        setProjects]        = useState([]);

  // Load projects for the selector
  useEffect(() => {
    if (isOpen) {
      api.getProjects().then(data => setProjects(Array.isArray(data) ? data : [])).catch(() => {});
    }
  }, [isOpen]);

  // Populate form when editing
  useEffect(() => {
    if (task) {
      setFormData({
        title:       task.title        || '',
        description: task.description  || '',
        status:      task.status       || 'todo',
        priority:    task.priority     || 'medium',
        assignee:    task.assignee     || '1',
        dueDate:     task.dueDate      || '',
        projectId:   task.projectId    || '',
        tags:        task.tags         || [],
      });
    } else {
      setFormData({ ...EMPTY_FORM, ...initialData, tags: initialData.tags || [] });
    }
    setTagInput('');
  }, [task, isOpen, initialData]);

  /* ── Tag helpers ─────────────────────────────────── */
  const commitTag = () => {
    const raw = tagInput.trim().replace(/,/g, '').toLowerCase();
    if (raw && !formData.tags.includes(raw)) {
      setFormData(f => ({ ...f, tags: [...f.tags, raw] }));
    }
    setTagInput('');
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commitTag(); }
    if (e.key === 'Backspace' && !tagInput && formData.tags.length) {
      setFormData(f => ({ ...f, tags: f.tags.slice(0, -1) }));
    }
  };

  const removeTag = (tag) => setFormData(f => ({ ...f, tags: f.tags.filter(t => t !== tag) }));

  /* ── Submit ──────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) { showToast('Task title is required.', 'error'); return; }

    setIsSubmitting(true);
    const finalData = { ...formData };

    // If there is a pending tag in the input box, include it
    const pendingTag = tagInput.trim().replace(/,/g, '').toLowerCase();
    if (pendingTag && !finalData.tags.includes(pendingTag)) {
      finalData.tags = [...finalData.tags, pendingTag];
    }

    try {
      if (task) {
        await api.updateTask(task.id, finalData);
        showToast('Task updated successfully!', 'success');
      } else {
        await api.createTask(finalData);
        showToast('Task created successfully!', 'success');
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      showToast('Error saving task: ' + (err.message || 'Unknown error'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ── AI Magic Suggest ────────────────────────────── */
  const handleMagicSuggest = async () => {
    // Billing Gate Check
    const PREMIUM_PLANS = ['Pro', 'Team', 'Business', 'Enterprise', 'Ultimate'];
    if (!subscription?.plan || !PREMIUM_PLANS.includes(subscription.plan) || subscription.status !== 'active') {
      showToast('AI Magic Suggest requires a Pro+ subscription! Redirecting...', 'info');
      onClose();
      navigate('/billing');
      return;
    }

    if (!formData.title) { showToast('Enter a task title first!', 'info'); return; }
    setIsMagicLoading(true);
    try {
      const s = await api.getMagicSuggestion(formData.title);
      setFormData(f => ({
        ...f,
        description: s.description || f.description,
        priority:    s.priority    || f.priority,
        tags:        s.tags        ? [...new Set([...f.tags, ...s.tags])] : f.tags,
      }));
      showToast('AI suggestion applied! ✨', 'success');
    } catch {
      showToast('AI service busy. Try again shortly.', 'error');
    } finally {
      setIsMagicLoading(false);
    }
  };

  const set = (field) => (e) => setFormData(f => ({ ...f, [field]: e.target.value }));

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="modal-overlay open" onClick={onClose}>
          <motion.div
            className="modal-content"
            onClick={e => e.stopPropagation()}
            initial={{ scale: 0.92, opacity: 0, y: 20 }}
            animate={{ scale: 1,    opacity: 1, y: 0  }}
            exit={{ scale: 0.92,    opacity: 0, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            style={{ maxWidth: 520 }}
          >
            <div className="modal-header">
              <h3 className="modal-title">{task ? '✏️ Edit Task' : '➕ New Task'}</h3>
              <button className="modal-close" onClick={onClose}><X size={20} /></button>
            </div>

            <form onSubmit={handleSubmit}>

              {/* ── Title + Magic ── */}
              <div className="form-group mb-md">
                <div className="flex justify-between items-center mb-xs">
                  <label className="form-label" style={{ marginBottom: 0 }}>Task Title *</label>
                  <button
                    type="button"
                    className={`btn-magic-sm ${isMagicLoading ? 'loading' : ''}`}
                    onClick={handleMagicSuggest}
                    disabled={isMagicLoading || !formData.title}
                    title="AI-generate description & priority"
                  >
                    {isMagicLoading
                      ? <Loader2 size={12} className="animate-spin" />
                      : <Sparkles size={12} />}
                    <span>Magic Suggest</span>
                    {(!subscription?.plan || !['Pro', 'Team', 'Business', 'Enterprise', 'Ultimate'].includes(subscription.plan) || subscription.status !== 'active') && 
                      <Crown size={12} className="ml-xs text-warning" title="Premium Feature" />
                    }
                  </button>
                </div>
                <input
                  className="form-input"
                  value={formData.title}
                  onChange={set('title')}
                  placeholder="e.g. Design Landing Page"
                  required
                  autoFocus={!task}
                />
              </div>

              {/* ── Description ── */}
              <div className="form-group mb-md">
                <label className="form-label">Description</label>
                <textarea
                  className="form-input"
                  rows={3}
                  value={formData.description}
                  onChange={set('description')}
                  placeholder="What needs to be done? Add details, acceptance criteria..."
                />
              </div>

              {/* ── Status + Priority ── */}
              <div className="flex gap-md mb-md">
                <div className="form-group flex-1">
                  <label className="form-label">Status</label>
                  <select className="form-input" value={formData.status} onChange={set('status')}>
                    <option value="todo">📋 To Do</option>
                    <option value="in-progress">⚡ In Progress</option>
                    <option value="review">🔍 In Review</option>
                    <option value="done">✅ Done</option>
                  </select>
                </div>
                <div className="form-group flex-1">
                  <label className="form-label">Priority</label>
                  <select className="form-input" value={formData.priority} onChange={set('priority')}>
                    <option value="low">🟢 Low</option>
                    <option value="medium">🟡 Medium</option>
                    <option value="high">🔴 High</option>
                    <option value="critical">🚨 Critical</option>
                  </select>
                </div>
              </div>

              {/* ── Assignee + Due Date ── */}
              <div className="flex gap-md mb-md">
                <div className="form-group flex-1">
                  <label className="form-label">Assignee</label>
                  <select className="form-input" value={formData.assignee} onChange={set('assignee')}>
                    {MEMBERS.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group flex-1">
                  <label className="form-label">Due Date</label>
                  <input type="date" className="form-input" value={formData.dueDate} onChange={set('dueDate')} />
                </div>
              </div>

              {/* ── Project ── */}
              <div className="form-group mb-md">
                <label className="form-label">Project</label>
                <select className="form-input" value={formData.projectId} onChange={set('projectId')}>
                  <option value="">— No Project —</option>
                  {projects.map(p => (
                    <option key={p.id || p._id} value={p.id || p._id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* ── Tags ── */}
              <div className="form-group mb-xl">
                <label className="form-label flex items-center gap-xs">
                  <Tag size={13} /> Tags
                </label>
                <div
                  style={{
                    display: 'flex', flexWrap: 'wrap', gap: '6px',
                    padding: '8px 10px',
                    background: 'var(--bg-glass)',
                    border: '1px solid var(--border-primary)',
                    borderRadius: 'var(--radius-md)',
                    minHeight: '44px',
                    cursor: 'text'
                  }}
                  onClick={() => document.getElementById('task-tag-input')?.focus()}
                >
                  {formData.tags.map(tag => (
                    <span key={tag} style={{
                      display: 'flex', alignItems: 'center', gap: 4,
                      background: 'var(--accent-primary)', color: '#fff',
                      borderRadius: 99, padding: '2px 10px', fontSize: 12, fontWeight: 500
                    }}>
                      #{tag}
                      <button type="button" onClick={() => removeTag(tag)}
                        style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: 0, lineHeight: 1, fontSize: 14 }}>
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    id="task-tag-input"
                    type="text"
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                    onBlur={commitTag}
                    placeholder={formData.tags.length === 0 ? 'Type tag & press Enter...' : ''}
                    style={{
                      border: 'none', background: 'transparent', outline: 'none',
                      color: 'var(--text-primary)', minWidth: 120, fontSize: 'var(--font-sm)', flex: 1
                    }}
                  />
                </div>
                <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>
                  Press Enter or comma to add · Backspace to remove last
                </p>
              </div>

              {/* ── Submit ── */}
              <button
                type="submit"
                className="btn btn-primary btn-block"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? <Loader2 size={16} className="animate-spin mx-auto" />
                  : task ? '✔ Update Task' : '🚀 Create Task'}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default TaskModal;
