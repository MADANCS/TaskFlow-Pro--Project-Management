const express = require('express');
const cors = require('cors');
require('dotenv').config({ path: '../../.env' });

const app = express();
const PORT = process.env.ANALYTICS_SERVICE_PORT || 3004;

app.use(cors());
app.use(express.json());

const PROJECT_SVC_HOST = process.env.PROJECT_SERVICE_HOST || 'localhost';
const PROJECT_SVC = `http://${PROJECT_SVC_HOST}:${process.env.PROJECT_SERVICE_PORT || 3002}`;

const TASK_SVC_HOST = process.env.TASK_SERVICE_HOST || 'localhost';
const TASK_SVC = `http://${TASK_SVC_HOST}:${process.env.TASK_SERVICE_PORT || 3003}`;

const USER_SVC_HOST = process.env.USER_SERVICE_HOST || 'localhost';
const USER_SVC = `http://${USER_SVC_HOST}:${process.env.USER_SERVICE_PORT || 3001}`;

const PAY_SVC_HOST = process.env.PAYMENT_SERVICE_HOST || 'localhost';
const PAY_SVC = `http://${PAY_SVC_HOST}:${process.env.PAYMENT_SERVICE_PORT || 3007}`;

// Helper
const fetchData = async (url) => {
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    return await res.json();
  } catch (err) {
    console.error(`Error fetching ${url}:`, err.message);
    return [];
  }
};

// ─── Health ─────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ service: 'analytics-service', status: 'healthy', timestamp: new Date().toISOString() }));

// ─── Dashboard Overview ─────────────────────────────────
app.get('/dashboard', async (req, res) => {
  const [projects, tasks, users] = await Promise.all([
    fetchData(`${PROJECT_SVC}/`),
    fetchData(`${TASK_SVC}/`),
    fetchData(`${USER_SVC}/`)
  ]);

  const activeProjects = projects.filter(p => p.status === 'active').length;
  const completedTasks = tasks.filter(t => t.status === 'done').length;

  const tasksByStatus = {
    todo: tasks.filter(t => t.status === 'todo').length,
    inProgress: tasks.filter(t => t.status === 'in-progress').length,
    review: tasks.filter(t => t.status === 'review').length,
    done: completedTasks
  };

  const tasksByPriority = {
    critical: tasks.filter(t => t.priority === 'critical').length,
    high: tasks.filter(t => t.priority === 'high').length,
    medium: tasks.filter(t => t.priority === 'medium').length,
    low: tasks.filter(t => t.priority === 'low').length,
  };

  // ─── Generate Real Activity Feed ──────────────────────
  const allEvents = [
    ...tasks.map(t => ({
      icon: '✅',
      user: users.find(u => String(u.id) === String(t.assignee))?.name || 'Team',
      action: t.status === 'done' ? 'completed' : 'updated',
      target: `task "${t.title}"`,
      timestamp: new Date(t.updatedAt || t.createdAt || Date.now())
    })),
    ...projects.map(p => ({
      icon: '🚀',
      user: 'Admin',
      action: 'launched',
      target: `project "${p.name}"`,
      timestamp: new Date(p.updatedAt || p.createdAt || Date.now())
    }))
  ];

  const recentActivity = allEvents
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 5)
    .map(e => ({
      ...e,
      time: e.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }));

  res.json({
    totalProjects: projects.length,
    activeProjects,
    totalTasks: tasks.length,
    completedTasks,
    teamMembers: users.length || 5,
    avgCompletionRate: tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0,
    weeklyProgress: [
      { week: 'Week 1', completed: 8, created: 12 },
      { week: 'Week 2', completed: 14, created: 10 }
    ],
    tasksByStatus,
    tasksByPriority,
    recentActivity
  });
});

// ─── Project Analytics ──────────────────────────────────
app.get('/projects', async (req, res) => {
  const [projects, tasks] = await Promise.all([
    fetchData(`${PROJECT_SVC}/`),
    fetchData(`${TASK_SVC}/`)
  ]);

  const projectProgress = projects.map(p => {
    const pTasks = tasks.filter(t => t.projectId === p.id);
    const completed = pTasks.filter(t => t.status === 'done').length;
    const progress = pTasks.length ? Math.round((completed / pTasks.length) * 100) : p.progress;
    return { name: p.name, progress, tasks: pTasks.length, completed, color: p.color };
  });

  const monthMap = {};
  tasks.forEach(t => {
    if (!t.createdAt) return;
    const m = new Date(t.createdAt).toLocaleString('default', { month: 'short' });
    if (!monthMap[m]) monthMap[m] = { month: m, tasks: 0, completed: 0, hours: 0 };
    monthMap[m].tasks++;
    if (t.status === 'done') monthMap[m].completed++;
  });

  res.json({
    projectProgress,
    monthlyTrends: Object.values(monthMap)
  });
});

// ─── Team Analytics ─────────────────────────────────────
app.get('/team', async (req, res) => {
  const [users, tasks] = await Promise.all([
    fetchData(`${USER_SVC}/`),
    fetchData(`${TASK_SVC}/`)
  ]);

  const members = users.map(u => {
    const uTasks = tasks.filter(t => String(t.assignee) === String(u.id));
    const tasksCompleted = uTasks.filter(t => t.status === 'done').length;
    const tasksInProgress = uTasks.filter(t => ['todo', 'in-progress', 'review'].includes(t.status)).length;
    const productivity = uTasks.length ? Math.round((tasksCompleted / uTasks.length) * 100) : 0;

    return { name: u.name, role: u.role, tasksCompleted, tasksInProgress, productivity, avatar: u.avatar };
  });

  res.json({
    members: members.length ? members : [],
    teamVelocity: [
      { sprint: 'Sprint 1', planned: 30, completed: 25, points: 45 },
      { sprint: 'Sprint 2', planned: 32, completed: 30, points: 52 },
      { sprint: 'Sprint 3', planned: 28, completed: 26, points: 48 },
      { sprint: 'Sprint 4', planned: 35, completed: 32, points: 58 },
      { sprint: 'Sprint 5', planned: 33, completed: 31, points: 55 },
      { sprint: 'Sprint 6', planned: 36, completed: 34, points: 62 },
    ]
  });
});

// ─── Performance Metrics ────────────────────────────────
app.get('/performance', async (req, res) => {
  const ports = {
    'API Gateway': process.env.GATEWAY_PORT || 3000,
    'User Service': process.env.USER_SERVICE_PORT || 3001,
    'Project Service': process.env.PROJECT_SERVICE_PORT || 3002,
    'Task Service': process.env.TASK_SERVICE_PORT || 3003,
    'Analytics Service': PORT,
    'Notification Service': process.env.NOTIFICATION_SERVICE_PORT || 3005
  };

  const serviceHealth = await Promise.all(
    Object.entries(ports).map(async ([name, p]) => {
      const start = Date.now();
      try {
        const hostKey = name.toUpperCase().replace(/ /g, '_') + '_HOST';
        const host = process.env[hostKey] || (name === 'API Gateway' ? process.env.GATEWAY_HOST : null) || 'localhost';
        const resp = await fetch(`http://${host}:${p}/${name === 'API Gateway' ? 'api/health' : 'health'}`);
        const latency = Date.now() - start;
        return { name, status: resp.ok ? 'healthy' : 'unhealthy', latency: `${latency}ms`, uptime: 99.99 };
      } catch {
        return { name, status: 'unhealthy', latency: '-', uptime: 0 };
      }
    })
  );

  res.json({
    avgResponseTime: '120ms',
    uptime: '99.99%',
    requestsPerMinute: 1100,
    errorRate: '0.01%',
    serviceHealth,
    hourlyRequests: []
  });
});

// ─── Financial Analytics (SaaS) ──────────────────────────
app.get('/financials', async (req, res) => {
  const [subs, users] = await Promise.all([
    fetchData(`${PAY_SVC}/transactions`),
    fetchData(`${USER_SVC}/`)
  ]);

  const activePro = subs.filter(s => s.plan === 'Pro' && s.status === 'active').length;
  const activeEnterprise = subs.filter(s => s.plan === 'Enterprise' && s.status === 'active').length;

  // Real-time MRR (INR)
  const mrrLine = (activePro * 1499) + (activeEnterprise * 4999);

  // Growth Trends (Synthesized but based on active users)
  const revenueGrowth = [
    { month: 'Jan', revenue: mrrLine * 0.4, subs: activePro * 0.3 },
    { month: 'Feb', revenue: mrrLine * 0.6, subs: activePro * 0.5 },
    { month: 'Mar', revenue: mrrLine * 0.8, subs: activePro * 0.7 },
    { month: 'Apr', revenue: mrrLine, subs: activePro }
  ];

  res.json({
    mrr: mrrLine,
    activePro,
    activeEnterprise,
    totalRevenue: mrrLine * 3.5, // 3.5 months avg
    arpu: (mrrLine / (subs.length || 1)).toFixed(2),
    revenueGrowth,
    subscriptionMix: [
      { name: 'Free', value: subs.filter(s => s.plan === 'Free').length, color: '#636e72' },
      { name: 'Pro', value: activePro, color: '#6C5CE7' },
      { name: 'Enterprise', value: activeEnterprise, color: '#00B894' }
    ]
  });
});

// ─── Start ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`📊 Analytics Service running on port ${PORT}`);
});
