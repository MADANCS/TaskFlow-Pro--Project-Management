import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { api } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, RadarChart, PolarGrid, PolarAngleAxis, Radar
} from 'recharts';
import {
  RefreshCw, TrendingUp, TrendingDown, Users, CheckSquare,
  FolderKanban, Activity, BarChart3, Radio, Wifi, Crown,
  AlertTriangle, Clock, Target, Zap, Calendar
} from 'lucide-react';

const AUTO_REFRESH_MS = 30_000;

const avatarMap  = { '1': 'AM', '2': 'SC', '3': 'JW', '4': 'ED', '5': 'MK' };
const colorMap   = { '1': '#6C5CE7', '2': '#00B894', '3': '#E17055', '4': '#0984E3', '5': '#E84393' };

const Dashboard = () => {
  const [data,         setData]         = useState(null);
  const [projects,     setProjects]     = useState([]);
  const [tasks,        setTasks]        = useState([]);
  const [activity,     setActivity]     = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [liveFlash,    setLiveFlash]    = useState(false);
  const [lastUpdated,  setLastUpdated]  = useState(null);
  const [secAgo,       setSecAgo]       = useState(0);
  const { theme } = useTheme();
  const { subscription } = useAuth();
  const timerRef = useRef(null);
  const secRef   = useRef(null);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [dashboardData, projectData, taskData] = await Promise.allSettled([
        api.getDashboard(),
        api.getProjects(),
        api.getTasks(),
      ]);

      if (dashboardData.status === 'fulfilled') setData(dashboardData.value);
      if (projectData.status  === 'fulfilled') setProjects(Array.isArray(projectData.value) ? projectData.value.slice(0, 6) : []);
      if (taskData.status     === 'fulfilled') setTasks(Array.isArray(taskData.value) ? taskData.value : []);

      // Try to load activity feed from notifications
      try {
        const notifData = await api.getNotifications();
        const acts = Array.isArray(notifData)
          ? notifData.slice(0, 6).map(n => ({
              icon: n.type === 'task_created' ? '📋' : n.type === 'task_completed' ? '✅' : n.type === 'task_assigned' ? '👤' : '🔔',
              user: n.actor || 'Team Member',
              action: n.message || n.verb || 'performed an action',
              target: n.target || '',
              time: n.createdAt ? new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'just now'
            }))
          : [];
        setActivity(acts);
      } catch {
        setActivity([]);
      }

      setLastUpdated(new Date());
      setSecAgo(0);
      setLiveFlash(true);
      setTimeout(() => setLiveFlash(false), 2000);
    } catch (err) {
      console.error('Dashboard load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    timerRef.current = setInterval(() => loadData(true), AUTO_REFRESH_MS);
    return () => clearInterval(timerRef.current);
  }, [loadData]);

  useEffect(() => {
    secRef.current = setInterval(() => setSecAgo(s => s + 1), 1000);
    return () => clearInterval(secRef.current);
  }, []);

  useEffect(() => {
    const handler = (e) => {
      const msg = e.detail;
      if (['task_created','task_updated','task_moved','project_updated','project_created','board_refresh'].includes(msg?.type)) {
        loadData(true);
      }
    };
    window.addEventListener('message_ws', handler);
    return () => window.removeEventListener('message_ws', handler);
  }, [loadData]);

  /* ── Derived task stats ─────────────────────────────── */
  const taskStats = useMemo(() => {
    const total     = tasks.length;
    const done      = tasks.filter(t => t.status === 'done').length;
    const inProg    = tasks.filter(t => t.status === 'in-progress').length;
    const review    = tasks.filter(t => t.status === 'review').length;
    const todo      = tasks.filter(t => t.status === 'todo').length;
    const critical  = tasks.filter(t => t.priority === 'critical').length;
    const high      = tasks.filter(t => t.priority === 'high').length;
    const medium    = tasks.filter(t => t.priority === 'medium').length;
    const low       = tasks.filter(t => t.priority === 'low').length;
    const now       = new Date();
    const overdue   = tasks.filter(t => t.dueDate && new Date(t.dueDate) < now && t.status !== 'done');
    const pct       = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, inProg, review, todo, critical, high, medium, low, overdue, pct };
  }, [tasks]);

  const pieData = [
    { name: 'To Do',       value: taskStats.todo,   color: '#E17055' },
    { name: 'In Progress', value: taskStats.inProg,  color: '#FDCB6E' },
    { name: 'Review',      value: taskStats.review,  color: '#0984E3' },
    { name: 'Done',        value: taskStats.done,    color: '#00B894' },
  ];

  const priorityData = [
    { subject: 'Critical', count: taskStats.critical, fullMark: Math.max(taskStats.critical + 2, 5) },
    { subject: 'High',     count: taskStats.high,     fullMark: Math.max(taskStats.high + 2, 5) },
    { subject: 'Medium',   count: taskStats.medium,   fullMark: Math.max(taskStats.medium + 2, 5) },
    { subject: 'Low',      count: taskStats.low,      fullMark: Math.max(taskStats.low + 2, 5) },
  ];

  const lastUpdatedLabel = secAgo < 60 ? `${secAgo}s ago` : `${Math.floor(secAgo / 60)}m ago`;

  if (loading && !data && tasks.length === 0) {
    return (
      <div className="grid-cols-4" style={{ gap: 'var(--space-xl)', padding: 'var(--space-2xl)' }}>
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="skeleton skeleton-card" style={{ height: '120px' }} />
        ))}
      </div>
    );
  }

  const statCards = [
    {
      icon: <Target size={20} />, label: 'Total Tasks', value: taskStats.total,
      sub: `${taskStats.done} completed`, color: '#6C5CE7', bg: 'rgba(108,92,231,0.1)'
    },
    {
      icon: <CheckSquare size={20} />, label: 'Completion Rate', value: `${taskStats.pct}%`,
      sub: `${taskStats.inProg} in progress`, color: '#00B894', bg: 'rgba(0,184,148,0.1)'
    },
    {
      icon: <FolderKanban size={20} />, label: 'Total Projects', value: data?.totalProjects ?? projects.length,
      sub: 'across all teams', color: '#0984E3', bg: 'rgba(9,132,227,0.1)'
    },
    {
      icon: <AlertTriangle size={20} />, label: 'Overdue Tasks', value: taskStats.overdue.length,
      sub: taskStats.overdue.length > 0 ? 'needs attention!' : 'all on time ✓',
      color: taskStats.overdue.length > 0 ? '#E17055' : '#00B894',
      bg: taskStats.overdue.length > 0 ? 'rgba(225,112,85,0.1)' : 'rgba(0,184,148,0.1)'
    },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>

      {/* Header */}
      <div className="page-header">
        <div>
          <div className="flex items-baseline gap-md">
            <h2 className="text-2xl font-bold">Dashboard</h2>
            {subscription?.plan && (
              <span className={`badge ${subscription.plan === 'Free' ? 'badge-neutral' : 'badge-primary'} flex items-center gap-xs`}
                style={{ fontSize: '10px', padding: '2px 8px' }}>
                <Crown size={10} /> {subscription.plan} Plan
              </span>
            )}
          </div>
          <p className="page-header-subtitle">Welcome back! Here's what's happening today.</p>
        </div>
        <div className="flex gap-md items-center">
          <AnimatePresence>
            {liveFlash && (
              <motion.div className="live-flash-badge"
                initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}>
                <Radio size={12} className="animate-pulse" /> Live Update!
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex items-center gap-xs" style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>
            <Wifi size={13} style={{ color: 'var(--success)' }} />
            <span>Updated {lastUpdatedLabel}</span>
          </div>
          <button className={`btn btn-secondary btn-sm ${loading ? 'opacity-50' : ''}`}
            onClick={() => loadData()} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span className="ml-xs">Refresh</span>
          </button>
        </div>
      </div>

      {/* Overdue alert banner */}
      <AnimatePresence>
        {taskStats.overdue.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            style={{
              background: 'rgba(225,112,85,0.12)', border: '1px solid rgba(225,112,85,0.35)',
              borderRadius: 'var(--radius-md)', padding: 'var(--space-md) var(--space-xl)',
              marginBottom: 'var(--space-xl)', display: 'flex', alignItems: 'center', gap: 'var(--space-md)'
            }}
          >
            <AlertTriangle size={18} style={{ color: '#E17055', flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <span style={{ fontWeight: 700, color: '#E17055', fontSize: 'var(--font-sm)' }}>
                {taskStats.overdue.length} overdue task{taskStats.overdue.length > 1 ? 's' : ''}
              </span>
              <span style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', marginLeft: 8 }}>
                {taskStats.overdue.slice(0, 2).map(t => t.title).join(', ')}
                {taskStats.overdue.length > 2 ? ` +${taskStats.overdue.length - 2} more` : ''}
              </span>
            </div>
            <a href="/tasks" style={{ fontSize: 'var(--font-xs)', color: '#E17055', textDecoration: 'underline', whiteSpace: 'nowrap' }}>
              View all →
            </a>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stat Cards */}
      <div className="grid-cols-4">
        {statCards.map((card, i) => (
          <motion.div key={card.label} className="stat-card"
            style={{ '--stat-color': card.color }}
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.1 }}>
            <div className="stat-card-icon" style={{ background: card.bg, color: card.color }}>{card.icon}</div>
            <div className="stat-card-value">{card.value}</div>
            <div className="stat-card-label">{card.label}</div>
            <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)', marginTop: 4 }}>{card.sub}</div>
          </motion.div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div style={{ marginTop: 'var(--space-2xl)' }}>
        <div className="grid-cols-2" style={{ marginBottom: 'var(--space-2xl)' }}>

          {/* Tasks by Status Donut */}
          <div className="chart-card">
            <div className="chart-card-header">
              <span className="chart-card-title">Tasks by Status</span>
              <span className="badge badge-neutral">{taskStats.total} total</span>
            </div>
            <div style={{ height: '280px', width: '100%', marginTop: 'var(--space-lg)' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={65} outerRadius={90} paddingAngle={5} dataKey="value">
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: '8px', backdropFilter: 'blur(10px)' }} />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Priority Breakdown Radar */}
          <div className="chart-card">
            <div className="chart-card-header">
              <span className="chart-card-title">Priority Distribution</span>
              <span className="badge badge-danger">{taskStats.critical} critical</span>
            </div>
            <div style={{ height: '280px', width: '100%', marginTop: 'var(--space-lg)' }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={priorityData}>
                  <PolarGrid stroke="var(--border-primary)" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                  <Radar name="Tasks" dataKey="count" stroke="#6C5CE7" fill="#6C5CE7" fillOpacity={0.25} strokeWidth={2} />
                  <Tooltip contentStyle={{ background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: '8px' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Charts Row 2 */}
        <div className="grid-cols-2">

          {/* Project Overview */}
          <div className="chart-card">
            <div className="chart-card-header">
              <span className="chart-card-title">Project Overview</span>
              <span className="badge badge-neutral">{projects.length} projects</span>
            </div>
            <div style={{ marginTop: 'var(--space-md)' }}>
              {projects.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 'var(--space-2xl)', color: 'var(--text-tertiary)', opacity: 0.6 }}>
                  <FolderKanban size={32} style={{ marginBottom: 8 }} />
                  <p style={{ fontSize: 'var(--font-sm)' }}>No projects yet</p>
                </div>
              ) : projects.map(p => (
                <div key={p.id || p._id} className="flex items-center gap-lg"
                  style={{ padding: 'var(--space-md) 0', borderBottom: '1px solid var(--border-primary)' }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: p.color || '#6C5CE7', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 'var(--font-sm)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.name}
                    </div>
                    <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>
                      {p.members?.length || 0} members · {p.status || 'active'}
                    </div>
                  </div>
                  <div style={{ width: 90 }}>
                    <div className="progress-bar">
                      <div className="progress-bar-fill" style={{ width: `${p.progress || 0}%` }} />
                    </div>
                  </div>
                  <span style={{ fontSize: 'var(--font-xs)', color: 'var(--text-secondary)', width: 32, textAlign: 'right' }}>
                    {p.progress || 0}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="chart-card">
            <div className="chart-card-header">
              <span className="chart-card-title">Recent Activity</span>
              <span className="text-sm text-secondary">Today</span>
            </div>
            <div className="activity-feed" style={{ marginTop: 'var(--space-md)' }}>
              {activity.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 'var(--space-xl)', color: 'var(--text-tertiary)' }}>
                  <Activity size={32} style={{ marginBottom: 'var(--space-sm)', opacity: 0.5 }} />
                  <p>No recent activity</p>
                </div>
              ) : activity.map((a, i) => (
                <div key={i} className="activity-item">
                  <div className="activity-item-icon">{a.icon}</div>
                  <div className="activity-item-content">
                    <div className="activity-item-text">
                      <strong>{a.user}</strong> <span>{a.action}</span>
                      {a.target && <> <em>{a.target}</em></>}
                    </div>
                    <div className="activity-item-time">{a.time}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Overdue Tasks Detail */}
        {taskStats.overdue.length > 0 && (
          <motion.div className="chart-card" style={{ marginTop: 'var(--space-2xl)' }}
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="chart-card-header">
              <div className="flex items-center gap-sm">
                <AlertTriangle size={18} style={{ color: 'var(--danger)' }} />
                <span className="chart-card-title">Overdue Tasks</span>
              </div>
              <span className="badge badge-danger">{taskStats.overdue.length}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 'var(--space-md)', marginTop: 'var(--space-lg)' }}>
              {taskStats.overdue.slice(0, 6).map(t => {
                const daysPast = Math.floor((new Date() - new Date(t.dueDate)) / 86400000);
                return (
                  <div key={t.id || t._id}
                    style={{ background: 'var(--bg-glass)', border: '1px solid rgba(225,112,85,0.3)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)' }}>
                    <div className="flex justify-between items-start mb-xs">
                      <span style={{ fontWeight: 600, fontSize: 'var(--font-sm)', flex: 1, marginRight: 8 }}>{t.title}</span>
                      <span className="badge badge-danger" style={{ fontSize: '9px', flexShrink: 0 }}>{t.priority}</span>
                    </div>
                    <div className="flex items-center gap-xs" style={{ fontSize: 'var(--font-xs)', color: 'var(--danger)' }}>
                      <Calendar size={11} />
                      <span>{daysPast}d overdue · Due {new Date(t.dueDate).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-xs" style={{ marginTop: 4 }}>
                      <div style={{ width: 18, height: 18, borderRadius: '50%', background: colorMap[t.assignee] || '#6C5CE7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '8px', color: '#fff', fontWeight: 700 }}>
                        {avatarMap[t.assignee] || '?'}
                      </div>
                      <span style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>
                        {t.status.replace('-', ' ')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};

export default Dashboard;
