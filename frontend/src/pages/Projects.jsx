import React, { useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { useCollaboration } from '../hooks/useCollaboration';
import LiveCursors from '../components/LiveCursors';
import ConfirmModal from '../components/ConfirmModal';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, Edit2, Trash2, X, Tag, Copy, Calendar, Users, TrendingUp
} from 'lucide-react';
import {
  useProjects,
  useCreateProject,
  useUpdateProject,
  useDeleteProject
} from '../hooks/useQueries';

const projectIcons = ['🚀', '📱', '📊', '📖', '🔒', '⚙️', '🎨', '💡', '🌟', '🎯'];
const memberAvatars = ['AM', 'SC', 'JW', 'ED', 'MK'];
const memberColors  = ['#6C5CE7', '#00B894', '#E17055', '#0984E3', '#E84393'];
const PRESET_COLORS = ['#6C5CE7', '#00B894', '#E17055', '#0984E3', '#E84393', '#FDCB6E', '#A29BFE', '#55EFC4'];

const EMPTY_FORM = {
  name: '', description: '', priority: 'medium',
  status: 'planning', deadline: '', color: '#6C5CE7', tags: []
};

const Projects = () => {
  const [filter,            setFilter]            = useState('all');
  const [searchQuery,       setSearchQuery]       = useState('');
  const [isModalOpen,       setIsModalOpen]       = useState(false);
  const [currentProject,   setCurrentProject]    = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [projectToDelete,   setProjectToDelete]   = useState(null);
  const [tagInput,          setTagInput]          = useState('');
  const { theme } = useTheme();
  const { showToast } = useToast();
  const { user } = useAuth();

  // Real-time Collaboration — now also destructure setTyping
  const { users, getSharedText, setTyping } = useCollaboration('projects', 'global-projects', user);

  // Form State
  const [formData, setFormData] = useState(EMPTY_FORM);

  // Queries & Mutations
  const { data: projects = [], isLoading: loading } = useProjects(filter !== 'all' ? { status: filter } : {});
  const createMutation = useCreateProject();
  const updateMutation = useUpdateProject();
  const deleteMutation = useDeleteProject();

  const handleOpenModal = (project = null) => {
    if (project) {
      setCurrentProject(project);
      setFormData({
        name: project.name,
        description: project.description || '',
        priority: project.priority,
        status: project.status || 'planning',
        deadline: project.deadline || '',
        color: project.color,
        tags: project.tags || []
      });
    } else {
      setCurrentProject(null);
      setFormData(EMPTY_FORM);
    }
    setTagInput('');
    setIsModalOpen(true);
  };

  const handleDuplicateProject = (project) => {
    setCurrentProject(null);
    setFormData({
      name: `${project.name} (Copy)`,
      description: project.description || '',
      priority: project.priority,
      status: 'planning',
      deadline: '',
      color: project.color,
      tags: project.tags || []
    });
    setTagInput('');
    setIsModalOpen(true);
    showToast('Duplicating project — review and save!', 'info');
  };

  const handleAddTag = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && tagInput.trim()) {
      e.preventDefault();
      const newTag = tagInput.trim().toLowerCase().replace(/,/g, '');
      if (!formData.tags.includes(newTag)) {
        setFormData(f => ({ ...f, tags: [...f.tags, newTag] }));
      }
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag) => {
    setFormData(f => ({ ...f, tags: f.tags.filter(t => t !== tag) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const mutation = currentProject ? updateMutation : createMutation;

    // Grab latest collaborative description from Yjs doc
    const finalData = { ...formData };
    if (getSharedText) {
      const sharedDesc = getSharedText(`project-desc-${currentProject?.id || 'new'}`).toString();
      if (sharedDesc) finalData.description = sharedDesc;
    }

    mutation.mutate(
      currentProject ? { id: currentProject.id, data: finalData } : finalData,
      {
        onSuccess: () => {
          setIsModalOpen(false);
          showToast(`Project "${finalData.name}" ${currentProject ? 'updated' : 'created'} successfully!`, 'success');
          if (!currentProject && getSharedText) {
            const textObj = getSharedText('project-desc-new');
            if (textObj.length) textObj.delete(0, textObj.length);
          }
        },
        onError: (err) => {
          showToast('Error: ' + (err.response?.data?.error || err.message), 'error');
        }
      }
    );
  };

  const handleDeleteClick = (project) => {
    setProjectToDelete(project);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (!projectToDelete) return;
    deleteMutation.mutate(projectToDelete.id, {
      onSuccess: () => {
        showToast(`Project "${projectToDelete.name}" deleted.`, 'success');
        setIsDeleteModalOpen(false);
        setProjectToDelete(null);
      },
      onError: (err) => showToast('Error deleting: ' + err.message, 'error')
    });
  };

  const getStatusBadge = (status) => {
    const map = { active: 'badge-success', completed: 'badge-info', planning: 'badge-warning', archived: 'badge-neutral' };
    return <span className={`badge ${map[status] || 'badge-neutral'}`}>{status}</span>;
  };

  const getPriorityBadge = (priority) => {
    const map = { critical: 'badge-danger', high: 'badge-pink', medium: 'badge-warning', low: 'badge-neutral' };
    return <span className={`badge ${map[priority] || 'badge-neutral'}`}>{priority}</span>;
  };

  const filteredProjects = projects.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.tags || []).some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Summary stats
  const stats = {
    total: projects.length,
    active: projects.filter(p => p.status === 'active').length,
    completed: projects.filter(p => p.status === 'completed').length,
    avgProgress: projects.length
      ? Math.round(projects.reduce((s, p) => s + (p.progress || 0), 0) / projects.length)
      : 0
  };

  return (
    <div className="projects-container">
      <LiveCursors users={users} />

      {/* Header */}
      <div className="page-header">
        <div>
          <h2>Projects</h2>
          <p className="page-header-subtitle">Manage and track all your projects</p>
        </div>
        <div className="flex gap-md items-center">
          <div style={{ background: 'var(--bg-secondary)', padding: '6px 14px', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Search size={15} color="var(--text-tertiary)" />
            <input
              type="text"
              placeholder="Search projects, tags..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', color: 'var(--text-primary)', width: '210px', fontSize: 'var(--font-sm)' }}
            />
          </div>
          <div className="glass-tabs">
            {['all', 'active', 'planning', 'completed', 'archived'].map(f => (
              <button key={f} className={`tab-btn ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => handleOpenModal()}>
            <Plus size={16} className="mr-xs" /> New Project
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid-cols-4" style={{ marginBottom: 'var(--space-2xl)' }}>
        {[
          { label: 'Total', value: stats.total, icon: <TrendingUp size={16}/>, color: '#6C5CE7' },
          { label: 'Active', value: stats.active, icon: '⚡', color: '#00B894' },
          { label: 'Completed', value: stats.completed, icon: '✅', color: '#0984E3' },
          { label: 'Avg Progress', value: `${stats.avgProgress}%`, icon: <Users size={16}/>, color: '#E84393' },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="chart-card p-lg" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
            <div className="stat-card-icon" style={{ background: `${s.color}18`, color: s.color, width: 38, height: 38, fontSize: 16 }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: 'var(--font-xl)', fontWeight: 700 }}>{s.value}</div>
              <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>{s.label}</div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="grid-cols-3">
          {[1, 2, 3].map(i => <div key={i} className="skeleton skeleton-card" style={{ height: '260px' }}/>)}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📁</div>
          <div className="empty-state-title">{searchQuery ? 'No matching projects' : 'No projects found'}</div>
          <p>{searchQuery ? 'Try a different search term.' : 'Click "New Project" to get started.'}</p>
        </div>
      ) : (
        <div className="grid-cols-3">
          {filteredProjects.map((p, i) => (
            <motion.div
              key={p.id}
              className="project-card"
              style={{
                backgroundColor: theme === 'light' ? `${p.color}15` : 'var(--bg-card)',
                borderColor: theme === 'light' ? `${p.color}30` : 'var(--border-primary)'
              }}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <div className="project-card-accent" style={{ background: p.color }}/>

              <div className="project-card-header">
                <div className="flex items-center gap-sm">
                  <div className="project-card-icon" style={{ background: `${p.color}20`, color: p.color }}>
                    {projectIcons[i % projectIcons.length]}
                  </div>
                  <div className="flex gap-xs flex-wrap">
                    {getStatusBadge(p.status)}
                    {getPriorityBadge(p.priority)}
                  </div>
                </div>
                <div className="flex gap-xs">
                  <button className="btn-icon-sm" title="Duplicate" onClick={() => handleDuplicateProject(p)}>
                    <Copy size={12} />
                  </button>
                  <button className="btn-icon-sm" title="Edit" onClick={() => handleOpenModal(p)}>
                    <Edit2 size={12} />
                  </button>
                  <button className="btn-icon-sm hover-danger" title="Delete" onClick={() => handleDeleteClick(p)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              <h3 className="project-card-name">{p.name}</h3>
              <p className="project-card-desc">{p.description || <span style={{ opacity: 0.4, fontStyle: 'italic' }}>No description</span>}</p>

              {/* Deadline */}
              {p.deadline && (
                <div className="flex items-center gap-xs" style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 'var(--space-sm)' }}>
                  <Calendar size={11}/> Due {new Date(p.deadline).toLocaleDateString()}
                </div>
              )}

              {/* Members */}
              <div className="project-card-members">
                {p.members.slice(0, 4).map((m, j) => (
                  <div key={j} className="project-card-member"
                    style={{ background: memberColors[parseInt(m) - 1] || '#6C5CE7' }}
                    title={`Member ${m}`}>
                    {memberAvatars[parseInt(m) - 1] || '?'}
                  </div>
                ))}
                {p.members.length > 4 && (
                  <div className="project-card-member surplus">+{p.members.length - 4}</div>
                )}
              </div>

              {/* Progress */}
              <div className="project-card-footer">
                <div className="flex-1 mr-lg">
                  <div className="progress-bar">
                    <motion.div className="progress-bar-fill" style={{ background: p.color }}
                      initial={{ width: 0 }} animate={{ width: `${p.progress || 0}%` }} transition={{ duration: 1 }}/>
                  </div>
                </div>
                <span className="project-card-progress-text">{p.progress || 0}%</span>
              </div>

              {/* Tags */}
              {p.tags?.length > 0 && (
                <div className="project-tags" style={{ marginTop: 'var(--space-sm)' }}>
                  {p.tags.map(t => <span key={t} className="kanban-card-tag">#{t}</span>)}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="modal-overlay open" onClick={() => setIsModalOpen(false)}>
            <motion.div
              className="modal-content"
              onClick={e => e.stopPropagation()}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              style={{ maxWidth: 540 }}
            >
              <div className="modal-header">
                <h3 className="modal-title">{currentProject ? 'Edit Project' : 'New Project'}</h3>
                <button className="modal-close" onClick={() => setIsModalOpen(false)}><X size={20} /></button>
              </div>
              <form onSubmit={handleSubmit}>
                {/* Name */}
                <div className="form-group mb-md">
                  <label className="form-label">Project Name *</label>
                  <input
                    className="form-input"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Mobile App Redesign"
                    required
                  />
                </div>

                {/* Description (plain textarea — Yjs still syncs underneath) */}
                <div className="form-group mb-md">
                  <label className="form-label">Description</label>
                  <textarea
                    className="form-input"
                    rows={3}
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    placeholder="What is this project about?"
                  />
                </div>

                {/* Status + Priority */}
                <div className="flex gap-md mb-md">
                  <div className="form-group flex-1">
                    <label className="form-label">Status</label>
                    <select className="form-input" value={formData.status}
                      onChange={e => setFormData({ ...formData, status: e.target.value })}>
                      <option value="planning">Planning</option>
                      <option value="active">Active</option>
                      <option value="completed">Completed</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                  <div className="form-group flex-1">
                    <label className="form-label">Priority</label>
                    <select className="form-input" value={formData.priority}
                      onChange={e => setFormData({ ...formData, priority: e.target.value })}>
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>
                </div>

                {/* Deadline */}
                <div className="form-group mb-md">
                  <label className="form-label">Deadline</label>
                  <input type="date" className="form-input" value={formData.deadline}
                    onChange={e => setFormData({ ...formData, deadline: e.target.value })} />
                </div>

                {/* Tags */}
                <div className="form-group mb-md">
                  <label className="form-label">Tags</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '8px', background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 'var(--radius-md)', minHeight: '44px' }}>
                    {formData.tags.map(tag => (
                      <span key={tag} style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--accent-primary)', color: '#fff', borderRadius: 99, padding: '2px 10px', fontSize: 12 }}>
                        #{tag}
                        <button type="button" onClick={() => handleRemoveTag(tag)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={tagInput}
                      onChange={e => setTagInput(e.target.value)}
                      onKeyDown={handleAddTag}
                      placeholder={formData.tags.length === 0 ? "Type a tag & press Enter..." : "Add more..."}
                      style={{ border: 'none', background: 'transparent', outline: 'none', color: 'var(--text-primary)', minWidth: 120, fontSize: 'var(--font-sm)', flex: 1 }}
                    />
                  </div>
                  <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>Press Enter or comma to add tags</p>
                </div>

                {/* Color */}
                <div className="form-group mb-xl">
                  <label className="form-label">Color Theme</label>
                  <div className="flex gap-sm items-center">
                    <input type="color" className="form-input color-picker"
                      value={formData.color} onChange={e => setFormData({ ...formData, color: e.target.value })} />
                    <div className="flex-1 flex gap-xs items-center flex-wrap">
                      {PRESET_COLORS.map(c => (
                        <div key={c}
                          className={`color-swatch ${formData.color === c ? 'active' : ''}`}
                          style={{ background: c, width: 24, height: 24, borderRadius: '50%', cursor: 'pointer', border: formData.color === c ? '2px solid white' : '2px solid transparent', boxShadow: formData.color === c ? `0 0 0 2px ${c}` : 'none' }}
                          onClick={() => setFormData({ ...formData, color: c })}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <button type="submit" className="btn btn-primary btn-block"
                  disabled={createMutation.isPending || updateMutation.isPending}>
                  {(createMutation.isPending || updateMutation.isPending) ? 'Saving…' : (currentProject ? '✔ Update Project' : '🚀 Create Project')}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete Project"
        message={`Are you sure you want to delete "${projectToDelete?.name}"? This action cannot be undone and will delete all associated tasks.`}
        onConfirm={confirmDelete}
        onCancel={() => setIsDeleteModalOpen(false)}
        type="danger"
      />
    </div>
  );
};

export default Projects;
