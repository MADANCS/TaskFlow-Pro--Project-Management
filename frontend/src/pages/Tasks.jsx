import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import ConfirmModal from '../components/ConfirmModal';
import LiveCursors from '../components/LiveCursors';
import { useCollaboration } from '../hooks/useCollaboration';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Calendar, MessageSquare, Edit2, Trash2,
  ClipboardList, Search, CheckCircle2, Filter,
  ChevronDown, ChevronUp, Copy, Tag
} from 'lucide-react';
import TaskModal from '../components/TaskModal';
import TaskDetailPanel from '../components/TaskDetailPanel';

const avatarMap = { '1': 'AM', '2': 'SC', '3': 'JW', '4': 'ED', '5': 'MK' };
const colorMap  = { '1': '#6C5CE7', '2': '#00B894', '3': '#E17055', '4': '#0984E3', '5': '#E84393' };

const COLUMNS = [
  { key: 'todo',        title: 'To Do',       icon: '📋', color: '#E17055' },
  { key: 'in-progress', title: 'In Progress',  icon: '⚡', color: '#FDCB6E' },
  { key: 'review',      title: 'In Review',    icon: '🔍', color: '#0984E3' },
  { key: 'done',        title: 'Done',         icon: '✅', color: '#00B894' },
];

const PRIORITY_COLORS = {
  critical: 'var(--danger)',
  high:     'var(--pink)',
  medium:   'var(--warning)',
  low:      'var(--success)',
};

const Tasks = () => {
  const { user }      = useAuth();
  const { theme }     = useTheme();
  const { showToast } = useToast();

  const [tasks,             setTasks]             = useState([]);
  const [loading,           setLoading]           = useState(true);
  const [error,             setError]             = useState(null);
  const [isModalOpen,       setIsModalOpen]       = useState(false);
  const [currentTask,       setCurrentTask]       = useState(null);
  const [draggedTaskId,     setDraggedTaskId]     = useState(null);
  const [dragOverCol,       setDragOverCol]       = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [taskToDelete,      setTaskToDelete]      = useState(null);
  const [searchQuery,       setSearchQuery]       = useState('');
  const [priorityFilter,    setPriorityFilter]    = useState('all');
  const [assigneeFilter,    setAssigneeFilter]    = useState('all');
  const [collapsedCols,     setCollapsedCols]     = useState({});
  const [showFilters,       setShowFilters]       = useState(false);
  const [detailTask,        setDetailTask]        = useState(null);

  const boardRef = useRef(null);

  /* ── Load tasks ─────────────────────────────── */
  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getTasks();
      setTasks(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Tasks load error:', err);
      setError('Could not load tasks. Make sure the backend is running.');
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  /* ── Real-time Collaboration ────────────────── */
  const { users: roomUsers, socket, getSharedText, setTyping } = useCollaboration('tasks', 'global-tasks', user);

  useEffect(() => {
    if (!socket) return;
    socket.on('task-move', () => { loadTasks(); });
    return () => { socket.off('task-move'); };
  }, [socket, loadTasks]);

  /* ── Handlers ───────────────────────────────── */
  const handleOpenModal = useCallback((task = null) => {
    setCurrentTask(task);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => { setIsModalOpen(false); }, []);

  const handleTaskSuccess = () => {
    if (socket) socket.emit('task-move', { type: 'update' });
    loadTasks();
  };

  const handleDeleteClick = useCallback((task) => {
    setTaskToDelete(task);
    setIsDeleteModalOpen(true);
  }, []);

  const confirmDelete = async () => {
    if (!taskToDelete) return;
    try {
      await api.deleteTask(taskToDelete.id);
      if (socket) socket.emit('task-move', { type: 'delete', taskId: taskToDelete.id });
      loadTasks();
      showToast(`Task "${taskToDelete.title}" deleted.`, 'success');
    } catch (err) {
      showToast('Error deleting task: ' + err.message, 'error');
    } finally {
      setIsDeleteModalOpen(false);
      setTaskToDelete(null);
    }
  };

  const handleDuplicateTask = async (task) => {
    try {
      await api.createTask({
        title:       `${task.title} (Copy)`,
        description: task.description,
        status:      'todo',
        priority:    task.priority,
        assignee:    task.assignee,
        dueDate:     task.dueDate,
        projectId:   task.projectId,
        tags:        task.tags || [],
      });
      if (socket) socket.emit('task-move', { type: 'create' });
      loadTasks();
      showToast('Task duplicated!', 'success');
    } catch (err) {
      showToast('Error duplicating task.', 'error');
    }
  };

  const handleClearDone = async () => {
    const doneTasks = tasks.filter(t => t.status === 'done');
    if (!doneTasks.length) { showToast('No done tasks to clear.', 'info'); return; }
    if (!window.confirm(`Delete all ${doneTasks.length} completed tasks?`)) return;
    try {
      await Promise.all(doneTasks.map(t => api.deleteTask(t.id)));
      if (socket) socket.emit('task-move', { type: 'bulk-delete' });
      loadTasks();
      showToast(`Cleared ${doneTasks.length} completed tasks!`, 'success');
    } catch (err) {
      showToast('Error clearing tasks.', 'error');
    }
  };

  const handleUpdateStatus = async (taskId, status) => {
    try {
      await api.updateTask(taskId, { status });
      if (socket) socket.emit('task-move', { type: 'move', taskId, status });
      loadTasks();
    } catch (err) {
      showToast('Could not update task.', 'error');
    }
  };

  /* ── Drag & Drop ────────────────────────────── */
  const handleDragStart = (e, taskId) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('taskId', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => { setDraggedTaskId(null); setDragOverCol(null); };

  const handleDrop = async (e, status) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('taskId');
    if (taskId) await handleUpdateStatus(taskId, status);
    setDraggedTaskId(null);
    setDragOverCol(null);
  };

  /* ── Filtering ──────────────────────────────── */
  const getPriorityBadge = (priority) => {
    const map = { critical: 'badge-danger', high: 'badge-pink', medium: 'badge-warning', low: 'badge-neutral' };
    return <span className={`badge ${map[priority] || 'badge-neutral'}`}>{priority}</span>;
  };

  const filterTask = (t) => {
    const q = searchQuery.toLowerCase();
    const matchSearch = !q ||
      t.title.toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q) ||
      (t.tags || []).some(tag => tag.toLowerCase().includes(q));
    const matchPriority = priorityFilter === 'all' || t.priority === priorityFilter;
    const matchAssignee = assigneeFilter === 'all' || String(t.assignee) === assigneeFilter;
    return matchSearch && matchPriority && matchAssignee;
  };

  const toggleCol = (key) => setCollapsedCols(c => ({ ...c, [key]: !c[key] }));

  const activeUsers = Object.values(roomUsers);

  /* ── Stats ──────────────────────────────────── */
  const total    = tasks.length;
  const doneCount = tasks.filter(t => t.status === 'done').length;
  const overdueCount = tasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'done').length;

  /* ── Render ─────────────────────────────────── */
  return (
    <div className="tasks-container">
      <LiveCursors users={roomUsers} />

      {/* Page Header */}
      <div className="page-header">
        <div style={{ flex: 1 }}>
          <div className="flex items-center gap-sm">
            <h2>Task Board</h2>
            {activeUsers.length > 0 && (
              <div className="flex items-center gap-sm" style={{ marginLeft: 'var(--space-md)' }}>
                {activeUsers.slice(0, 4).map(u => (
                  <div key={u.userId} className="sidebar-avatar"
                    style={{ width: 28, height: 28, fontSize: 10, background: u.color, border: '2px solid var(--bg-primary)' }}
                    title={`${u.name} (Active)`}>
                    {u.name?.charAt(0)}
                  </div>
                ))}
                <span style={{ fontSize: 'var(--font-xs)', color: 'var(--success)' }}>
                  • {activeUsers.length} online
                </span>
              </div>
            )}
          </div>
          <p className="page-header-subtitle">Drag & Drop Kanban • Real-time Collaboration</p>
        </div>

        <div className="flex gap-md items-center">
          {/* Search */}
          <div style={{ background: 'var(--bg-secondary)', padding: '6px 12px', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Search size={15} color="var(--text-tertiary)" />
            <input
              type="text"
              placeholder="Search tasks, tags..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', color: 'var(--text-primary)', width: '180px', fontSize: 'var(--font-sm)' }}
            />
          </div>

          {/* Filter toggle */}
          <button
            className={`btn btn-sm ${showFilters ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setShowFilters(s => !s)}
            title="Toggle Filters"
          >
            <Filter size={14} /> Filters
            {(priorityFilter !== 'all' || assigneeFilter !== 'all') && (
              <span style={{ background: 'var(--danger)', color: '#fff', borderRadius: '50%', width: 16, height: 16, fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: 4 }}>!</span>
            )}
          </button>

          <button className="btn btn-secondary btn-sm" onClick={handleClearDone} title="Clear Done Tasks">
            <CheckCircle2 size={14} /> Clean Done
          </button>

          <button className="btn btn-primary btn-sm" onClick={() => handleOpenModal()}>
            <Plus size={16} /> New Task
          </button>
        </div>
      </div>

      {/* Quick Stats Bar */}
      <div className="flex gap-md mb-xl" style={{ flexWrap: 'wrap' }}>
        {[
          { label: 'Total Tasks',  value: total,       color: '#6C5CE7' },
          { label: 'Completed',    value: doneCount,   color: '#00B894' },
          { label: 'Overdue',      value: overdueCount, color: overdueCount > 0 ? '#E17055' : 'var(--text-tertiary)' },
          { label: '% Done',       value: total ? `${Math.round(doneCount / total * 100)}%` : '0%', color: '#0984E3' },
        ].map(s => (
          <div key={s.label} className="chart-card" style={{ padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 120px' }}>
            <div style={{ fontSize: 'var(--font-xl)', fontWeight: 700, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filter Panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="chart-card"
            style={{ padding: 'var(--space-md) var(--space-xl)', marginBottom: 'var(--space-xl)', display: 'flex', gap: 'var(--space-xl)', alignItems: 'center', flexWrap: 'wrap' }}
          >
            <div className="flex items-center gap-sm">
              <label style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)', fontWeight: 600 }}>PRIORITY</label>
              <div className="glass-tabs">
                {['all', 'critical', 'high', 'medium', 'low'].map(p => (
                  <button key={p} className={`tab-btn ${priorityFilter === p ? 'active' : ''}`}
                    onClick={() => setPriorityFilter(p)}>
                    {p === 'all' ? 'All' : p.charAt(0).toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-sm">
              <label style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)', fontWeight: 600 }}>ASSIGNEE</label>
              <select className="form-input" style={{ width: 'auto', padding: '4px 10px' }}
                value={assigneeFilter} onChange={e => setAssigneeFilter(e.target.value)}>
                <option value="all">Everyone</option>
                {Object.entries(avatarMap).map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            </div>
            {(priorityFilter !== 'all' || assigneeFilter !== 'all') && (
              <button className="btn btn-ghost btn-xs" onClick={() => { setPriorityFilter('all'); setAssigneeFilter('all'); }}>
                ✕ Reset Filters
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Banner */}
      {error && (
        <div style={{
          background: 'var(--danger-bg)', border: '1px solid var(--danger)',
          borderRadius: 'var(--radius-md)', padding: 'var(--space-md) var(--space-xl)',
          marginBottom: 'var(--space-xl)', color: 'var(--danger)',
          display: 'flex', alignItems: 'center', gap: 'var(--space-md)'
        }}>
          ⚠️ {error}
          <button className="btn btn-sm btn-secondary" onClick={loadTasks} style={{ marginLeft: 'auto' }}>Retry</button>
        </div>
      )}

      {/* Kanban Board */}
      <div className="kanban-board" ref={boardRef}>
        {COLUMNS.map(col => {
          const colTasks = tasks.filter(t => t.status === col.key && filterTask(t));
          const isCollapsed = collapsedCols[col.key];
          const isDragOver = dragOverCol === col.key;

          return (
            <div
              key={col.key}
              className="kanban-column"
              style={{ opacity: isCollapsed ? 0.7 : 1 }}
              onDragOver={e => { e.preventDefault(); setDragOverCol(col.key); }}
              onDragLeave={() => setDragOverCol(null)}
              onDrop={e => handleDrop(e, col.key)}
            >
              {/* Column Header */}
              <div
                className="kanban-column-header"
                style={{
                  borderBottom: isDragOver ? `2px solid ${col.color}` : undefined,
                  transition: 'border-color 0.2s'
                }}
              >
                <div className="kanban-column-title">
                  <span style={{ color: col.color, marginRight: 'var(--space-sm)' }}>{col.icon}</span>
                  {col.title}
                  <span className="kanban-column-count">{loading ? '…' : colTasks.length}</span>
                </div>
                <div className="flex gap-xs items-center">
                  <button
                    className="btn-icon-sm"
                    title="Add task to this column"
                    onClick={() => {
                      setCurrentTask(null);
                      setIsModalOpen(true);
                      // Pre-select status via initialData would require passing it — use handleOpenModal with initialData
                    }}
                  >
                    <Plus size={12} />
                  </button>
                  <button
                    className="btn-icon-sm"
                    title={isCollapsed ? 'Expand column' : 'Collapse column'}
                    onClick={() => toggleCol(col.key)}
                  >
                    {isCollapsed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
                  </button>
                </div>
              </div>

              {/* Column Body */}
              <AnimatePresence>
                {!isCollapsed && (
                  <motion.div
                    className="kanban-column-body"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{
                      background: isDragOver ? `${col.color}08` : undefined,
                      transition: 'background 0.2s',
                      borderRadius: 'var(--radius-md)'
                    }}
                  >
                    {loading ? (
                      [1, 2].map(i => (
                        <div key={i} className="skeleton" style={{ height: 120, borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-md)' }} />
                      ))
                    ) : colTasks.length === 0 ? (
                      <div style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center',
                        justifyContent: 'center', padding: 'var(--space-2xl) var(--space-lg)',
                        color: 'var(--text-tertiary)', fontSize: 'var(--font-xs)', textAlign: 'center',
                        border: `2px dashed ${isDragOver ? col.color : 'var(--border-primary)'}`,
                        borderRadius: 'var(--radius-md)', minHeight: 100,
                        transition: 'border-color 0.2s'
                      }}>
                        <ClipboardList size={24} style={{ opacity: 0.3, marginBottom: 8 }} />
                        {isDragOver ? 'Drop here!' : 'No tasks'}
                      </div>
                    ) : (
                      colTasks.map((t, i) => {
                        const editor = activeUsers.find(u => u.editingTaskId === t.id);
                        const isOverdue = t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'done';

                        return (
                          <motion.div
                            key={t.id}
                            className={`kanban-card ${draggedTaskId === t.id ? 'dragging' : ''} ${editor ? 'being-edited' : ''}`}
                            style={{
                              backgroundColor: theme === 'light'
                                ? (t.priority === 'critical' ? 'rgba(225,112,85,0.08)'
                                  : t.priority === 'high'     ? 'rgba(232,67,147,0.08)'
                                  : t.priority === 'medium'   ? 'rgba(253,203,110,0.08)'
                                  :                             'rgba(99,110,114,0.04)')
                                : 'var(--bg-secondary)',
                              borderColor: editor ? editor.color : isOverdue ? 'var(--danger)' : undefined,
                              borderWidth: (editor || isOverdue) ? 1 : undefined,
                              borderStyle: (editor || isOverdue) ? 'solid' : undefined,
                              opacity: draggedTaskId === t.id ? 0.5 : 1,
                            }}
                            draggable
                            onDragStart={e => handleDragStart(e, t.id)}
                            onDragEnd={handleDragEnd}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.03 }}
                          >
                            {editor && (
                              <div className="editing-indicator" style={{ background: editor.color }}>
                                <span className="animate-pulse" style={{ marginRight: 4 }}>●</span>
                                {editor.name} editing…
                              </div>
                            )}

                            {isOverdue && (
                              <div style={{ fontSize: 10, color: 'var(--danger)', fontWeight: 600, marginBottom: 4 }}>
                                ⚠️ Overdue
                              </div>
                            )}

                            {/* Card top row */}
                            <div className="flex justify-between items-start mb-sm">
                              <div className="flex gap-sm items-center">
                                {getPriorityBadge(t.priority)}
                                <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>#{String(t.id).slice(-4)}</span>
                              </div>
                              <div className="flex gap-xs">
                                {t.status !== 'done' && (
                                  <button className="btn-icon-sm" title="Mark Done"
                                    onClick={() => handleUpdateStatus(t.id, 'done')}
                                    style={{ color: 'var(--success)' }}>
                                    <CheckCircle2 size={12} />
                                  </button>
                                )}
                                <button className="btn-icon-sm" title="Duplicate"
                                  onClick={() => handleDuplicateTask(t)}>
                                  <Copy size={12} />
                                </button>
                                <button className="btn-icon-sm" title="Edit"
                                  onClick={() => handleOpenModal(t)}>
                                  <Edit2 size={12} />
                                </button>
                                <button className="btn-icon-sm" title="Delete"
                                  onClick={() => handleDeleteClick(t)}
                                  style={{ color: 'var(--danger)' }}>
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>

                            <div
                              className="kanban-card-title"
                              style={{ cursor: 'pointer' }}
                              onClick={(e) => { e.stopPropagation(); setDetailTask(t); }}
                              title="Click to view details & comments"
                            >{t.title}</div>
                            {t.description && (
                              <div className="kanban-card-desc" style={{
                                display: '-webkit-box', WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical', overflow: 'hidden'
                              }}>
                                {t.description}
                              </div>
                            )}

                            {/* Tags */}
                            {t.tags?.length > 0 && (
                              <div className="kanban-card-tags" style={{ marginTop: 6 }}>
                                {t.tags.map(tag => (
                                  <span key={tag} className="kanban-card-tag">#{tag}</span>
                                ))}
                              </div>
                            )}

                            <div className="kanban-card-footer">
                              <div className="kanban-card-tags">
                                {t.dueDate && (
                                  <div className="flex items-center gap-xs" style={{ fontSize: 10, color: isOverdue ? 'var(--danger)' : 'var(--text-secondary)' }}>
                                    <Calendar size={10} /> {new Date(t.dueDate).toLocaleDateString()}
                                  </div>
                                )}
                                {t.comments?.length > 0 && (
                                  <div className="flex items-center gap-xs" style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                                    <MessageSquare size={10} /> {t.comments.length}
                                  </div>
                                )}
                              </div>
                              <div
                                className="kanban-card-avatar"
                                style={{ background: colorMap[t.assignee] || '#6C5CE7' }}
                                title={avatarMap[t.assignee] || 'Unknown'}
                              >
                                {avatarMap[t.assignee] || '?'}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <TaskModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        task={currentTask}
        onSuccess={handleTaskSuccess}
        getSharedText={getSharedText}
        setTyping={setTyping}
      />

      <TaskDetailPanel
        task={detailTask}
        onClose={() => setDetailTask(null)}
        onUpdated={() => { loadTasks(); setDetailTask(null); }}
      />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete Task"
        message={`Delete "${taskToDelete?.title}"? This cannot be undone.`}
        onConfirm={confirmDelete}
        onCancel={() => setIsDeleteModalOpen(false)}
        type="danger"
      />
    </div>
  );
};

export default Tasks;
