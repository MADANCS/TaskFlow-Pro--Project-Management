import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Edit2, X, Save, Users, UserPlus, Search, Shield, Briefcase, Code, Paintbrush, Star } from 'lucide-react';
import { useNotifications } from '../hooks/useNotifications';

const ROLE_COLORS = { Admin: 'badge-danger', Manager: 'badge-warning', Developer: 'badge-info', Designer: 'badge-pink', Member: 'badge-neutral' };
const ROLE_ICONS  = { Admin: <Shield size={13}/>, Manager: <Star size={13}/>, Developer: <Code size={13}/>, Designer: <Paintbrush size={13}/>, Member: <Briefcase size={13}/> };

const Team = () => {
  const [users,           setUsers]           = useState([]);
  const [loading,         setLoading]         = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isInviteOpen,    setIsInviteOpen]    = useState(false);
  const [selectedUser,    setSelectedUser]    = useState(null);
  const [editForm,        setEditForm]        = useState({ name: '', role: '', bio: '' });
  const [inviteForm,      setInviteForm]      = useState({ name: '', email: '', role: 'Member' });
  const [searchQuery,     setSearchQuery]     = useState('');
  const [roleFilter,      setRoleFilter]      = useState('all');
  const [isSaving,        setIsSaving]        = useState(false);
  const [isInviting,      setIsInviting]      = useState(false);
  const { showToast }    = useToast();
  const { onlineUsers }  = useNotifications();

  const currentUser = api.getUser();
  const isAdmin     = currentUser?.role === 'Admin';
  const isManager   = currentUser?.role === 'Manager';

  const isOnline = (id) => onlineUsers.includes(String(id));

  const loadUsers = async () => {
    setLoading(true);
    try { setUsers(await api.getUsers()); }
    catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadUsers(); }, []);

  const handleOpenEdit = (user) => {
    setSelectedUser(user);
    setEditForm({ name: user.name, role: user.role || 'Member', bio: user.bio || '' });
    setIsEditModalOpen(true);
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await api.updateUser(selectedUser.id, editForm);
      setIsEditModalOpen(false);
      loadUsers();
      showToast('Member updated successfully!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally { setIsSaving(false); }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteForm.name || !inviteForm.email) return;
    setIsInviting(true);
    try {
      // Register the new user via the user service
      await api.register({ ...inviteForm, password: 'TaskFlow@2024' });
      setIsInviteOpen(false);
      setInviteForm({ name: '', email: '', role: 'Member' });
      loadUsers();
      showToast(`Invite sent to ${inviteForm.email}!`, 'success');
    } catch (err) {
      showToast('Failed to invite: ' + (err.message || 'Unknown error'), 'error');
    } finally { setIsInviting(false); }
  };

  const onlineCount = users.filter(u => isOnline(u.id || u._id)).length;
  const roles = ['all', ...new Set(users.map(u => u.role || 'Member'))];

  const filteredUsers = users.filter(u => {
    const matchesSearch = u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         u.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'all' || (u.role || 'Member') === roleFilter;
    return matchesSearch && matchesRole;
  });

  // Role distribution for mini chart
  const roleCounts = users.reduce((acc, u) => {
    const r = u.role || 'Member';
    acc[r] = (acc[r] || 0) + 1;
    return acc;
  }, {});

  if (loading) return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-xl)', padding: 'var(--space-2xl)' }}>
      {[1,2,3,4,5,6].map(i => <div key={i} className="skeleton" style={{ height: 260, borderRadius: 'var(--radius-xl)' }}/>)}
    </div>
  );

  return (
    <div style={{ padding: 'var(--space-2xl)' }}>
      {/* Header */}
      <div className="page-header mb-2xl">
        <div>
          <h2>Team Members</h2>
          <p className="page-header-subtitle">
            <span style={{ color: 'var(--success)', fontWeight: 600 }}>{onlineCount} online</span>
            {' · '}{users.length} total members
          </p>
        </div>
        <div className="flex gap-md items-center">
          {/* Search */}
          <div style={{ background: 'var(--bg-secondary)', padding: '6px 12px', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Search size={15} color="var(--text-tertiary)" />
            <input
              type="text"
              placeholder="Search members..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', color: 'var(--text-primary)', width: '160px', fontSize: 'var(--font-sm)' }}
            />
          </div>
          {/* Role filter */}
          <select
            className="form-input"
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            style={{ width: 'auto', padding: '6px 12px' }}
          >
            {roles.map(r => <option key={r} value={r}>{r === 'all' ? 'All Roles' : r}</option>)}
          </select>
          {(isAdmin || isManager) && (
            <button className="btn btn-primary btn-sm" onClick={() => setIsInviteOpen(true)}>
              <UserPlus size={15} style={{ marginRight: 6 }}/> Invite Member
            </button>
          )}
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid-cols-4 mb-2xl">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="chart-card p-lg text-center">
          <div className="text-2xl font-bold" style={{ color: 'var(--accent-primary)' }}>{users.length}</div>
          <div className="text-xs text-tertiary mt-xs">Total Members</div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="chart-card p-lg text-center">
          <div className="text-2xl font-bold" style={{ color: 'var(--success)' }}>{onlineCount}</div>
          <div className="text-xs text-tertiary mt-xs">Online Now</div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="chart-card p-lg text-center">
          <div className="text-2xl font-bold" style={{ color: 'var(--warning)' }}>{roleCounts['Admin'] || 0}</div>
          <div className="text-xs text-tertiary mt-xs">Admins</div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="chart-card p-lg text-center">
          <div className="text-2xl font-bold" style={{ color: 'var(--info)' }}>{roleCounts['Developer'] || 0}</div>
          <div className="text-xs text-tertiary mt-xs">Developers</div>
        </motion.div>
      </div>

      {/* Workload Bar Chart (Admin/Manager) */}
      {(isAdmin || isManager) && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="chart-card p-xl mb-2xl"
        >
          <div className="flex justify-between items-center mb-xl">
            <h3 className="font-bold flex items-center gap-sm">
              <Users size={18} className="text-accent-primary" /> Team Workload Distribution
            </h3>
            <span className="text-xs text-secondary">Simulated active tasks per member</span>
          </div>
          <div className="flex items-end gap-xl h-32 px-xl">
            {users.slice(0, 8).map((u, idx) => {
              const workload = ((u.name.charCodeAt(0) + idx) % 8) + 1;
              const barColor = `hsl(${idx * 45 + 200}, 70%, 60%)`;
              return (
                <div key={u.id || idx} className="flex-1 flex flex-col items-center gap-sm group">
                  <div className="relative w-full">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${workload * 12}px` }}
                      className="w-full rounded-t-md transition-opacity relative"
                      style={{ background: barColor, opacity: 0.7 }}
                    >
                      <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                        {workload} tasks
                      </span>
                    </motion.div>
                  </div>
                  <div className="text-[10px] text-tertiary truncate w-full text-center" style={{ maxWidth: 60 }}>
                    {u.name.split(' ')[0]}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Member Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 'var(--space-xl)' }}>
        {filteredUsers.length === 0 ? (
          <div className="empty-state" style={{ gridColumn: '1/-1' }}>
            <div className="empty-state-icon">👥</div>
            <div className="empty-state-title">No members found</div>
            <p>Try adjusting your search or filter.</p>
          </div>
        ) : filteredUsers.map((user, i) => {
          const online = isOnline(user.id || user._id);
          const isCurrentUser = (user.id || user._id) === currentUser?.id;
          return (
            <motion.div key={user.id || user._id} className="chart-card"
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              style={{ padding: 'var(--space-xl)', position: 'relative' }}>

              {/* Online indicator */}
              {online && (
                <div style={{ position: 'absolute', top: 'var(--space-md)', right: 'var(--space-md)', display: 'flex', alignItems: 'center', gap: 4, background: 'rgba(0,184,148,0.12)', border: '1px solid var(--success)', borderRadius: 999, padding: '2px 10px', fontSize: 11, color: 'var(--success)', fontWeight: 700 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }}/> Online
                </div>
              )}
              {isCurrentUser && (
                <div style={{ position: 'absolute', top: online ? 36 : 'var(--space-md)', right: 'var(--space-md)', fontSize: 10, color: 'var(--text-tertiary)', background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 999, padding: '1px 8px' }}>You</div>
              )}

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-lg)', marginBottom: 'var(--space-lg)' }}>
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <div style={{ width: 56, height: 56, borderRadius: '50%', background: `hsl(${i*55+190},65%,55%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#fff', fontSize: '1.2rem' }}>
                    {user.avatar || user.name[0]}
                  </div>
                  {online && <span style={{ position: 'absolute', bottom: 2, right: 2, width: 12, height: 12, borderRadius: '50%', background: 'var(--success)', border: '2px solid var(--bg-card)' }}/>}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 'var(--font-base)', marginBottom: 4 }}>{user.name}</div>
                  <span className={`badge ${ROLE_COLORS[user.role] || 'badge-neutral'} flex items-center gap-xs`} style={{ width: 'fit-content' }}>
                    {ROLE_ICONS[user.role]} {user.role || 'Member'}
                  </span>
                </div>
              </div>

              {user.bio && (
                <p style={{ fontSize: 'var(--font-xs)', color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                  {user.bio}
                </p>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)', marginBottom: 'var(--space-lg)' }}>
                <Mail size={12}/> {user.email}
              </div>

              <div style={{ display: 'flex', gap: 'var(--space-sm)', paddingTop: 'var(--space-lg)', borderTop: '1px solid var(--border-primary)' }}>
                <div style={{ flex: 1, background: 'var(--bg-glass)', borderRadius: 'var(--radius-md)', padding: '6px 10px', fontSize: 11, color: 'var(--text-secondary)', textAlign: 'center' }}>
                  {online ? '🟢 Active' : '⚫ Offline'}
                </div>
                {(isAdmin || isManager) && !isCurrentUser && (
                  <button className="btn btn-ghost btn-sm btn-icon" onClick={() => handleOpenEdit(user)} title="Edit member">
                    <Edit2 size={13}/>
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Edit Modal */}
      <AnimatePresence>
        {isEditModalOpen && (
          <div className="modal-overlay open" onClick={() => setIsEditModalOpen(false)}>
            <motion.div className="modal-content" onClick={e => e.stopPropagation()}
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}>
              <div className="modal-header">
                <h3 className="modal-title">Edit Team Member</h3>
                <button className="modal-close" onClick={() => setIsEditModalOpen(false)}><X size={20}/></button>
              </div>
              <form onSubmit={handleUpdateUser}>
                <div className="form-group mb-md">
                  <label className="form-label">Full Name</label>
                  <input className="form-input" value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})} required/>
                </div>
                <div className="form-group mb-md">
                  <label className="form-label">Role</label>
                  <select className="form-input" value={editForm.role} onChange={e => setEditForm({...editForm, role: e.target.value})}>
                    {['Admin','Manager','Developer','Designer','Member'].map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="form-group mb-xl">
                  <label className="form-label">Bio / Department</label>
                  <textarea className="form-input" rows={2} value={editForm.bio} onChange={e => setEditForm({...editForm, bio: e.target.value})} placeholder="e.g. Frontend Developer at Core Team"/>
                </div>
                <button type="submit" className="btn btn-primary btn-block" disabled={isSaving}>
                  {isSaving ? 'Updating…' : <><Save size={15} style={{marginRight:6}}/> Update Member</>}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Invite Modal */}
      <AnimatePresence>
        {isInviteOpen && (
          <div className="modal-overlay open" onClick={() => setIsInviteOpen(false)}>
            <motion.div className="modal-content" onClick={e => e.stopPropagation()}
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}>
              <div className="modal-header">
                <h3 className="modal-title"><UserPlus size={18} style={{display:'inline', marginRight:8}}/>Invite New Member</h3>
                <button className="modal-close" onClick={() => setIsInviteOpen(false)}><X size={20}/></button>
              </div>
              <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-lg)' }}>
                A new account will be created. The member can change their password on first login.
              </p>
              <form onSubmit={handleInvite}>
                <div className="form-group mb-md">
                  <label className="form-label">Full Name</label>
                  <input className="form-input" value={inviteForm.name} onChange={e => setInviteForm({...inviteForm, name: e.target.value})} placeholder="e.g. John Doe" required/>
                </div>
                <div className="form-group mb-md">
                  <label className="form-label">Email Address</label>
                  <input type="email" className="form-input" value={inviteForm.email} onChange={e => setInviteForm({...inviteForm, email: e.target.value})} placeholder="john@company.com" required/>
                </div>
                <div className="form-group mb-xl">
                  <label className="form-label">Role</label>
                  <select className="form-input" value={inviteForm.role} onChange={e => setInviteForm({...inviteForm, role: e.target.value})}>
                    {['Member','Developer','Designer','Manager','Admin'].map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-md)' }}>
                  <button type="button" className="btn btn-ghost flex-1" onClick={() => setIsInviteOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary flex-1" disabled={isInviting}>
                    {isInviting ? 'Creating…' : <><UserPlus size={15} style={{marginRight:6}}/> Create & Invite</>}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Team;
