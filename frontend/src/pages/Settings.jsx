import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Mail, Shield, Bell, Lock, Globe, Save, Trash2, Camera, Sparkles, Eye, EyeOff, Copy, Check } from 'lucide-react';

const TABS = ['Profile', 'Security', 'Notifications', 'Workspace', 'Appearance'];

const Settings = () => {
  const [user, setUser] = useState(api.getUser());
  const [activeTab, setActiveTab] = useState('Profile');
  const [formData, setFormData] = useState({
    name: user?.name || '', email: user?.email || '',
    role: user?.role || 'Member', avatar: user?.avatar || '', bio: user?.bio || ''
  });
  const [pwForm, setPwForm]       = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPw, setShowPw]       = useState({ current: false, new: false, confirm: false });
  const [isSaving, setIsSaving]   = useState(false);
  const [isPwSaving, setIsPwSaving] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState({
    taskAssigned: true, taskCompleted: true, newMessage: true,
    projectUpdate: true, teamMention: false, systemUpdates: true,
  });
  const { theme, toggleTheme } = useTheme();
  const { showToast }          = useToast();

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const updated = await api.updateUser(user.id, formData);
      api.setUser(updated);
      setUser(updated);
      showToast('Profile updated successfully!', 'success');
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    } finally { setIsSaving(false); }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      return showToast('New passwords do not match', 'error');
    }
    if (pwForm.newPassword.length < 6) {
      return showToast('Password must be at least 6 characters', 'error');
    }
    setIsPwSaving(true);
    try {
      await api.changePassword(user.id, pwForm.currentPassword, pwForm.newPassword);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password changed successfully!', 'success');
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    } finally { setIsPwSaving(false); }
  };

  const copyInviteLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/register?workspace=taskflow-pro`);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const tabIcons = { Profile: <User size={15}/>, Security: <Lock size={15}/>, Notifications: <Bell size={15}/>, Workspace: <Globe size={15}/>, Appearance: <Sparkles size={15}/> };

  const PwInput = ({ field, label, placeholder }) => (
    <div className="form-group mb-lg">
      <label className="form-label">{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          className="form-input" type={showPw[field] ? 'text' : 'password'}
          placeholder={placeholder} value={pwForm[field === 'current' ? 'currentPassword' : field === 'new' ? 'newPassword' : 'confirmPassword']}
          onChange={e => setPwForm({ ...pwForm, [field === 'current' ? 'currentPassword' : field === 'new' ? 'newPassword' : 'confirmPassword']: e.target.value })}
          style={{ paddingRight: 44 }} required
        />
        <button type="button" onClick={() => setShowPw(p => ({ ...p, [field]: !p[field] }))}
          style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}>
          {showPw[field] ? <EyeOff size={16}/> : <Eye size={16}/>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="settings-container max-w-4xl mx-auto" style={{ padding: 'var(--space-2xl)' }}>
      <div className="page-header">
        <div>
          <h2>Settings</h2>
          <p className="page-header-subtitle">Manage your profile and workspace preferences</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-2xl)', alignItems: 'flex-start' }}>
        {/* Nav */}
        <div style={{ width: 220, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
          {TABS.map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', padding: 'var(--space-md) var(--space-lg)', borderRadius: 'var(--radius-md)', border: 'none', cursor: 'pointer', textAlign: 'left', fontWeight: tab === activeTab ? 700 : 400,
                background: tab === activeTab ? 'var(--accent-primary)' : 'transparent', color: tab === activeTab ? '#fff' : 'var(--text-secondary)', transition: 'all 0.2s', fontSize: 'var(--font-sm)' }}>
              {tabIcons[tab]} {tab}
            </button>
          ))}
          <div style={{ marginTop: 'auto', paddingTop: 'var(--space-xl)', borderTop: '1px solid var(--border-primary)' }}>
            <button className="btn btn-danger btn-block" style={{ justifyContent: 'flex-start' }}>
              <Trash2 size={15} style={{ marginRight: 8 }}/> Delete Account
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <AnimatePresence mode="wait">
            <motion.div key={activeTab} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }}>

              {/* ── PROFILE ─────────────────────────── */}
              {activeTab === 'Profile' && (
                <div className="chart-card">
                  <div className="chart-card-header mb-2xl"><span className="chart-card-title">Profile Information</span></div>
                  <form onSubmit={handleProfileSubmit}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xl)', marginBottom: 'var(--space-2xl)', padding: 'var(--space-xl)', background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 'var(--radius-lg)' }}>
                      <div style={{ position: 'relative' }}>
                        <div className="team-avatar" style={{ width: 72, height: 72, fontSize: '1.8rem', background: 'var(--accent-gradient)' }}>
                          {formData.avatar || formData.name[0]}
                        </div>
                        <button type="button" style={{ position: 'absolute', bottom: 0, right: 0, background: 'var(--bg-primary)', border: '1px solid var(--border-primary)', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                          <Camera size={12}/>
                        </button>
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 'var(--font-lg)', marginBottom: 4 }}>{formData.name}</div>
                        <div style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', marginBottom: 12 }}>{formData.email}</div>
                        <span className={`badge ${user?.role === 'Admin' ? 'badge-danger' : user?.role === 'Manager' ? 'badge-warning' : 'badge-info'}`}>{user?.role}</span>
                      </div>
                    </div>
                    <div className="grid-cols-2 mb-lg">
                      <div className="form-group">
                        <label className="form-label">Full Name</label>
                        <input className="form-input" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required/>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Email Address</label>
                        <input className="form-input" type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})}/>
                      </div>
                    </div>
                    <div className="grid-cols-2 mb-lg">
                      <div className="form-group">
                        <label className="form-label">Role</label>
                        <select className="form-input" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}>
                          {['Admin','Manager','Developer','Designer','Member'].map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Avatar Initials</label>
                        <input className="form-input" value={formData.avatar} onChange={e => setFormData({...formData, avatar: e.target.value})} maxLength={2} placeholder="e.g. AM"/>
                      </div>
                    </div>
                    <div className="form-group mb-2xl">
                      <label className="form-label">Professional Bio</label>
                      <textarea className="form-input" rows="3" placeholder="Tell us about yourself…" value={formData.bio} onChange={e => setFormData({...formData, bio: e.target.value})}/>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button type="submit" className="btn btn-primary" disabled={isSaving}>
                        {isSaving ? 'Saving…' : <><Save size={15} style={{marginRight:6}}/> Save Changes</>}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* ── SECURITY ────────────────────────── */}
              {activeTab === 'Security' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xl)' }}>
                  <div className="chart-card">
                    <div className="chart-card-header mb-xl"><span className="chart-card-title"><Lock size={16} style={{display:'inline',marginRight:8}}/>Change Password</span></div>
                    <form onSubmit={handlePasswordChange}>
                      <PwInput field="current" label="Current Password" placeholder="Enter your current password"/>
                      <PwInput field="new" label="New Password" placeholder="At least 6 characters"/>
                      <PwInput field="confirm" label="Confirm New Password" placeholder="Repeat new password"/>
                      <button type="submit" className="btn btn-primary" disabled={isPwSaving}>
                        {isPwSaving ? 'Changing…' : <><Shield size={15} style={{marginRight:6}}/> Change Password</>}
                      </button>
                    </form>
                  </div>
                  <div className="chart-card">
                    <div className="chart-card-header mb-lg"><span className="chart-card-title">Active Sessions</span></div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
                      {[{ device: 'Chrome on Windows', location: 'Mumbai, IN', active: true }, { device: 'Firefox on macOS', location: 'Pune, IN', active: false }].map((s, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'var(--space-md)', background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 'var(--radius-md)' }}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 'var(--font-sm)' }}>{s.device}</div>
                            <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>{s.location}</div>
                          </div>
                          <span className={`badge ${s.active ? 'badge-success' : 'badge-neutral'}`}>{s.active ? 'Current' : 'Revoke'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ── NOTIFICATIONS ────────────────────── */}
              {activeTab === 'Notifications' && (
                <div className="chart-card">
                  <div className="chart-card-header mb-xl"><span className="chart-card-title">Notification Preferences</span></div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
                    {[
                      { key: 'taskAssigned',  label: 'Task Assigned',     desc: 'When a manager assigns you a new task' },
                      { key: 'taskCompleted', label: 'Task Completed',    desc: 'When one of your tasks is marked done' },
                      { key: 'newMessage',    label: 'New Messages',      desc: 'When you receive a direct message' },
                      { key: 'projectUpdate', label: 'Project Updates',   desc: 'Status changes to your projects' },
                      { key: 'teamMention',   label: 'Team Mentions',     desc: 'When someone @mentions you' },
                      { key: 'systemUpdates', label: 'System Updates',    desc: 'Platform changes and new features' },
                    ].map(pref => (
                      <div key={pref.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'var(--space-md)', background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 'var(--radius-md)' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 'var(--font-sm)' }}>{pref.label}</div>
                          <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>{pref.desc}</div>
                        </div>
                        <label style={{ position: 'relative', display: 'inline-block', width: 44, height: 24, cursor: 'pointer' }}>
                          <input type="checkbox" checked={notifPrefs[pref.key]} onChange={() => setNotifPrefs(p => ({ ...p, [pref.key]: !p[pref.key] }))} style={{ opacity: 0, width: 0, height: 0 }}/>
                          <span style={{ position: 'absolute', inset: 0, borderRadius: 24, background: notifPrefs[pref.key] ? 'var(--accent-primary)' : 'var(--border-primary)', transition: 'background 0.2s' }}/>
                          <span style={{ position: 'absolute', top: 3, left: notifPrefs[pref.key] ? 23 : 3, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.3)' }}/>
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── WORKSPACE ────────────────────────── */}
              {activeTab === 'Workspace' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xl)' }}>
                  <div className="chart-card">
                    <div className="chart-card-header mb-xl"><span className="chart-card-title">Workspace Settings</span></div>
                    <div className="form-group mb-lg">
                      <label className="form-label">Workspace Name</label>
                      <input className="form-input" defaultValue="TaskFlow Pro HQ"/>
                    </div>
                    <div className="form-group mb-xl">
                      <label className="form-label">Workspace URL Slug</label>
                      <input className="form-input" defaultValue="taskflow-pro" prefix="app.taskflow.io/"/>
                    </div>
                    <button className="btn btn-primary"><Save size={15} style={{marginRight:6}}/> Save Workspace</button>
                  </div>
                  <div className="chart-card">
                    <div className="chart-card-header mb-lg"><span className="chart-card-title">Invite Team Members</span></div>
                    <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-lg)' }}>Share this link to invite new members to your workspace.</p>
                    <div style={{ display: 'flex', gap: 'var(--space-md)' }}>
                      <input className="form-input" style={{ flex: 1 }} readOnly value={`${window.location.origin}/register?workspace=taskflow-pro`}/>
                      <button onClick={copyInviteLink} className="btn btn-secondary" style={{ flexShrink: 0 }}>
                        {linkCopied ? <><Check size={14} style={{marginRight:4}}/> Copied!</> : <><Copy size={14} style={{marginRight:4}}/> Copy Link</>}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ── APPEARANCE ───────────────────────── */}
              {activeTab === 'Appearance' && (
                <div className="chart-card">
                  <div className="chart-card-header mb-xl"><span className="chart-card-title">Appearance Settings</span></div>
                  <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-xl)' }}>Customize how TaskFlow Pro looks on your device.</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
                    <div style={{ padding: 'var(--space-xl)', background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 'var(--radius-lg)' }}>
                      <div style={{ fontWeight: 700, marginBottom: 'var(--space-md)' }}>Color Theme</div>
                      <div style={{ display: 'flex', gap: 'var(--space-md)' }}>
                        {[['light','☀️','Light Mode'],['dark','🌙','Dark Mode']].map(([t, icon, label]) => (
                          <button key={t} onClick={() => theme !== t && toggleTheme()}
                            style={{ flex: 1, padding: 'var(--space-lg)', borderRadius: 'var(--radius-md)', border: `2px solid ${theme === t ? 'var(--accent-primary)' : 'var(--border-primary)'}`, background: theme === t ? 'rgba(108,92,231,0.1)' : 'transparent', cursor: 'pointer', fontWeight: theme === t ? 700 : 400, color: 'var(--text-primary)', transition: 'all 0.2s' }}>
                            <div style={{ fontSize: '1.5rem', marginBottom: 4 }}>{icon}</div>
                            <div style={{ fontSize: 'var(--font-sm)' }}>{label}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div style={{ padding: 'var(--space-xl)', background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 'var(--radius-lg)' }}>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>Accent Color</div>
                      <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)', marginBottom: 'var(--space-md)' }}>Choose your primary brand color</div>
                      <div style={{ display: 'flex', gap: 'var(--space-md)' }}>
                        {['#6C5CE7','#00B894','#0984E3','#E84393','#E17055','#FDCB6E'].map(c => (
                          <button key={c} onClick={() => document.documentElement.style.setProperty('--accent-primary', c)}
                            style={{ width: 32, height: 32, borderRadius: '50%', background: c, border: '3px solid transparent', cursor: 'pointer', transition: 'transform 0.15s' }}
                            onMouseOver={e => e.currentTarget.style.transform='scale(1.2)'} onMouseOut={e => e.currentTarget.style.transform='scale(1)'}/>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default Settings;
