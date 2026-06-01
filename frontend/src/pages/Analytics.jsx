import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis, Radar
} from 'recharts';
import {
  Activity, TrendingUp, Users, CheckCircle2, AlertCircle,
  RefreshCw, Wifi, Crown, Target, Zap, Clock
} from 'lucide-react';

const MEMBER_NAMES = { '1': 'Alex M.', '2': 'Sarah C.', '3': 'James W.', '4': 'Emily D.', '5': 'Michael K.' };
const COLORS = ['#6C5CE7', '#00B894', '#E17055', '#0984E3', '#E84393', '#FDCB6E'];

const Analytics = () => {
  const [tasks,    setTasks]    = useState([]);
  const [apiData,  setApiData]  = useState({});
  const [loading,  setLoading]  = useState(true);
  const [secAgo,   setSecAgo]   = useState(0);
  const secRef = useRef(null);
  const { subscription } = useAuth();

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const [taskRes, dashRes, perfRes, finRes] = await Promise.allSettled([
      api.getTasks(),
      api.getDashboard(),
      api.getPerformance(),
      api.getFinancials(),
    ]);
    if (taskRes.status  === 'fulfilled') setTasks(Array.isArray(taskRes.value)  ? taskRes.value  : []);
    setApiData({
      dashboard: dashRes.status === 'fulfilled' ? dashRes.value : null,
      perf:      perfRes.status === 'fulfilled' ? perfRes.value : null,
      fin:       finRes.status  === 'fulfilled' ? finRes.value  : null,
    });
    setSecAgo(0);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    secRef.current = setInterval(() => setSecAgo(s => s + 1), 1000);
    return () => clearInterval(secRef.current);
  }, []);

  /* ── Derived charts from real tasks ─────────────────── */
  const assigneeData = useMemo(() => {
    const map = {};
    tasks.forEach(t => {
      const key = t.assignee || 'unknown';
      if (!map[key]) map[key] = { name: MEMBER_NAMES[key] || `User ${key}`, total: 0, done: 0, overdue: 0 };
      map[key].total++;
      if (t.status === 'done') map[key].done++;
      if (t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'done') map[key].overdue++;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [tasks]);

  const priorityData = useMemo(() => [
    { name: 'Critical', count: tasks.filter(t => t.priority === 'critical').length, color: '#E17055' },
    { name: 'High',     count: tasks.filter(t => t.priority === 'high').length,     color: '#E84393' },
    { name: 'Medium',   count: tasks.filter(t => t.priority === 'medium').length,   color: '#FDCB6E' },
    { name: 'Low',      count: tasks.filter(t => t.priority === 'low').length,      color: '#00B894' },
  ], [tasks]);

  const statusData = useMemo(() => [
    { name: 'To Do',       value: tasks.filter(t => t.status === 'todo').length,        color: '#E17055' },
    { name: 'In Progress', value: tasks.filter(t => t.status === 'in-progress').length, color: '#FDCB6E' },
    { name: 'Review',      value: tasks.filter(t => t.status === 'review').length,      color: '#0984E3' },
    { name: 'Done',        value: tasks.filter(t => t.status === 'done').length,        color: '#00B894' },
  ], [tasks]);

  const done      = tasks.filter(t => t.status === 'done').length;
  const overdue   = tasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'done').length;
  const inProg    = tasks.filter(t => t.status === 'in-progress').length;
  const pct       = tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0;

  const topStats = [
    { icon: <Target size={20} />,       label: 'Total Tasks',      value: tasks.length,                             color: '#6C5CE7', bg: 'rgba(108,92,231,0.1)' },
    { icon: <CheckCircle2 size={20} />, label: 'Completion Rate',  value: `${pct}%`,                               color: '#00B894', bg: 'rgba(0,184,148,0.1)' },
    { icon: <Clock size={20} />,        label: 'In Progress',      value: inProg,                                   color: '#0984E3', bg: 'rgba(9,132,227,0.1)' },
    { icon: <AlertCircle size={20} />,  label: 'Overdue',          value: overdue,                                  color: overdue > 0 ? '#E17055' : '#00B894', bg: overdue > 0 ? 'rgba(225,112,85,0.1)' : 'rgba(0,184,148,0.1)' },
  ];

  const lastUpdatedLabel = secAgo < 60 ? `${secAgo}s ago` : `${Math.floor(secAgo / 60)}m ago`;

  if (loading) return (
    <div className="grid-cols-4" style={{ gap: 'var(--space-xl)', padding: 'var(--space-2xl)' }}>
      {[1,2,3,4].map(i => <div key={i} className="skeleton skeleton-card" style={{ height: '120px' }} />)}
    </div>
  );

  return (
    <div className="analytics-container p-2xl">

      {/* Header */}
      <div className="page-header mb-2xl">
        <div>
          <h2>Business Intelligence</h2>
          <p className="page-header-subtitle">Real-time insights from your task data and microservices</p>
        </div>
        <div className="flex gap-sm items-center">
          <div className="flex items-center gap-xs" style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>
            <Wifi size={13} style={{ color: 'var(--success)' }} />
            <span>Updated {lastUpdatedLabel}</span>
          </div>
          {subscription?.plan && (
            <div className={`badge ${subscription.plan === 'Free' ? 'badge-neutral' : 'badge-primary'} flex items-center gap-xs`}>
              <Crown size={12} /> {subscription.plan}
            </div>
          )}
          <button className="btn btn-secondary btn-sm" onClick={() => load()}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid-cols-4 mb-3xl">
        {topStats.map((s, i) => (
          <motion.div key={s.label} className="chart-card flex flex-col items-center justify-center p-xl text-center"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
            <div className="stat-card-icon mb-md" style={{ background: s.bg, color: s.color, width: 48, height: 48 }}>{s.icon}</div>
            <div className="text-secondary text-xs uppercase tracking-widest font-bold mb-xs">{s.label}</div>
            <div className="text-2xl font-bold">{s.value}</div>
          </motion.div>
        ))}
      </div>

      {/* Row 1: Assignee Workload + Priority */}
      <div className="grid-cols-2 mb-3xl" style={{ gap: 'var(--space-xl)' }}>
        <div className="chart-card">
          <div className="chart-card-header">
            <div className="flex items-center gap-sm">
              <Users size={18} className="text-accent" />
              <span className="chart-card-title">Assignee Workload</span>
            </div>
          </div>
          <div style={{ height: 280, marginTop: 'var(--space-xl)' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={assigneeData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-primary)" horizontal={false} />
                <XAxis type="number" stroke="var(--text-tertiary)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis dataKey="name" type="category" stroke="var(--text-tertiary)" fontSize={12} tickLine={false} axisLine={false} width={72} />
                <Tooltip contentStyle={{ background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 8 }} />
                <Bar dataKey="total"  fill="#6C5CE7" radius={[0,4,4,0]} name="Total" />
                <Bar dataKey="done"   fill="#00B894" radius={[0,4,4,0]} name="Done"  />
                <Bar dataKey="overdue" fill="#E17055" radius={[0,4,4,0]} name="Overdue" />
                <Legend />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div className="flex items-center gap-sm">
              <Zap size={18} className="text-warning" />
              <span className="chart-card-title">Priority Breakdown</span>
            </div>
            <span className="badge badge-danger">{priorityData[0].count} critical</span>
          </div>
          <div style={{ height: 280, marginTop: 'var(--space-xl)' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-primary)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--text-tertiary)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-tertiary)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 8 }} />
                <Bar dataKey="count" radius={[4,4,0,0]} name="Tasks">
                  {priorityData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Status Donut + Revenue trend */}
      <div className="grid-cols-3 mb-3xl" style={{ gap: 'var(--space-xl)' }}>
        <div className="chart-card">
          <div className="chart-card-header">
            <span className="chart-card-title">Tasks by Status</span>
            <span className="badge badge-neutral">{tasks.length} total</span>
          </div>
          <div style={{ height: 260, marginTop: 'var(--space-lg)' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" innerRadius={60} outerRadius={88} paddingAngle={5} dataKey="value">
                  {statusData.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 8 }} />
                <Legend verticalAlign="bottom" height={32} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card" style={{ gridColumn: 'span 2' }}>
          <div className="chart-card-header">
            <div className="flex items-center gap-sm">
              <TrendingUp size={18} className="text-success" />
              <span className="chart-card-title">Revenue Growth (MRR)</span>
            </div>
          </div>
          <div style={{ height: 260, marginTop: 'var(--space-xl)' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={apiData.fin?.revenueGrowth || [
                { month: 'Jan', revenue: 0 }, { month: 'Feb', revenue: 0 },
                { month: 'Mar', revenue: 0 }, { month: 'Apr', revenue: 0 },
                { month: 'May', revenue: 0 }, { month: 'Jun', revenue: 0 },
              ]}>
                <defs>
                  <linearGradient id="colorRevAn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#00B894" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00B894" stopOpacity={0}   />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-primary)" vertical={false} />
                <XAxis dataKey="month" stroke="var(--text-tertiary)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-tertiary)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={v => `₹${v/1000}k`} />
                <Tooltip contentStyle={{ background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 8 }} />
                <Area type="monotone" dataKey="revenue" stroke="#00B894" fill="url(#colorRevAn)" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Service Health */}
      <div className="chart-card">
        <div className="chart-card-header mb-xl">
          <div className="flex items-center gap-sm">
            <Activity size={18} className="text-info" />
            <span className="chart-card-title">Service Health</span>
          </div>
          <span className={`badge ${apiData.perf?.serviceHealth?.every(s => s.status === 'healthy') ? 'badge-success' : 'badge-warning'}`}>
            {apiData.perf?.serviceHealth?.filter(s => s.status === 'healthy').length || '—'} / {apiData.perf?.serviceHealth?.length || '—'} healthy
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 'var(--space-md)' }}>
          {(apiData.perf?.serviceHealth || [
            { name: 'API Gateway',       status: 'healthy' },
            { name: 'User Service',      status: 'healthy' },
            { name: 'Task Service',      status: 'healthy' },
            { name: 'Project Service',   status: 'healthy' },
            { name: 'Analytics Service', status: 'healthy' },
            { name: 'Notification Svc',  status: 'healthy' },
          ]).map(s => (
            <div key={s.name} style={{ background: 'var(--bg-glass)', border: '1px solid var(--border-primary)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)', display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
              <div className={`status-dot ${s.status === 'healthy' ? 'online' : 'offline'}`} style={{ width: 8, height: 8, flexShrink: 0, borderRadius: '50%', background: s.status === 'healthy' ? 'var(--success)' : 'var(--danger)' }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 'var(--font-sm)' }}>{s.name}</div>
                <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>{s.status || 'unknown'}</div>
              </div>
              <span className={`badge ${s.status === 'healthy' ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: 9 }}>
                {s.status === 'healthy' ? '✓' : '✗'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Analytics;
